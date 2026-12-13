-- Migration 4: Wallets, Nonce Challenges, and Pump.fun Assisted Launches

create table public.wallets (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.users(id) on delete cascade,
  chain text not null default 'SOLANA' check (chain in ('SOLANA')),
  address text not null,
  label text,
  is_primary boolean not null default false,
  is_public boolean not null default false,
  verification_status text not null default 'UNVERIFIED'
    check (verification_status in ('UNVERIFIED', 'WALLET_SIGNED')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wallets_solana_address_format check (
    address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
  ),
  unique (user_id, chain, address)
);

create index wallets_user_idx on public.wallets (user_id);
create unique index wallets_verified_unique_addr_idx
  on public.wallets (chain, address)
  where verification_status = 'WALLET_SIGNED';

create trigger wallets_set_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

create or replace function private.guard_wallet_verification_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.verification_status := 'UNVERIFIED';
    new.verified_at := null;
    return new;
  end if;

  if new.address is distinct from old.address then
    new.verification_status := 'UNVERIFIED';
    new.verified_at := null;
  else
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
  end if;
  return new;
end;
$$;

create trigger wallets_guard_verification
  before insert or update on public.wallets
  for each row execute function private.guard_wallet_verification_fields();

create table public.wallet_verifications (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.users(id) on delete cascade,
  wallet_address text not null,
  nonce text not null unique,
  message text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint wallet_verifications_address_format check (
    wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
  )
);

create index wallet_verifications_user_idx on public.wallet_verifications (user_id, created_at desc);

create table public.token_launches (
  id uuid primary key default private.uuid_generate_v7(),
  project_id uuid not null references public.projects(id) on delete cascade,
  collaboration_id uuid references public.collaborations(id) on delete set null,
  submitted_by uuid not null references public.users(id) on delete cascade,
  creator_user_id uuid references public.users(id) on delete set null,
  token_name text not null,
  token_symbol text not null,
  mint_address text,
  network text not null default 'solana-mainnet' check (network in ('solana-mainnet', 'solana-devnet')),
  pump_fun_url text,
  creator_wallet text,
  launch_date timestamptz,
  token_metadata jsonb not null default '{}'::jsonb,
  launch_status text not null default 'PLANNING'
    check (launch_status in (
      'PLANNING',
      'PREPARING',
      'APPROVED_BY_COLLABORATORS',
      'LAUNCHED',
      'GRADUATED',
      'CANCELLED'
    )),
  verification_tier text not null default 'USER_SUBMITTED'
    check (verification_tier in (
      'USER_SUBMITTED',
      'WALLET_SIGNED',
      'ONCHAIN_VERIFIED',
      'EXTERNAL_INTEGRATION'
    )),
  verification_evidence jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  agreement_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint token_launches_name_len check (char_length(token_name) between 1 and 60),
  constraint token_launches_symbol_len check (char_length(token_symbol) between 1 and 16),
  constraint token_launches_mint_format check (
    mint_address is null or mint_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
  ),
  constraint token_launches_creator_wallet_format check (
    creator_wallet is null or creator_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
  )
);

create unique index token_launches_mint_unique_idx
  on public.token_launches (mint_address)
  where mint_address is not null and deleted_at is null;
create unique index token_launches_collab_unique_idx
  on public.token_launches (collaboration_id)
  where collaboration_id is not null and deleted_at is null;
create index token_launches_project_idx on public.token_launches (project_id);
create index token_launches_creator_idx on public.token_launches (creator_user_id);
create index token_launches_public_idx
  on public.token_launches (is_public, agreement_confirmed, launch_status, created_at desc)
  where deleted_at is null;

create trigger token_launches_set_updated_at
  before update on public.token_launches
  for each row execute function public.set_updated_at();

create or replace function private.guard_token_launch_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_collab record;
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') or v_uid is null then
    return new;
  end if;

  if private.is_admin() then
    return new;
  end if;

  -- Enforce honest verification tier: users cannot self-claim onchain/external verification
  if new.verification_tier in ('ONCHAIN_VERIFIED', 'EXTERNAL_INTEGRATION') then
    if tg_op = 'UPDATE' then
      new.verification_tier := old.verification_tier;
    else
      new.verification_tier := 'USER_SUBMITTED';
    end if;
  end if;

  if new.verification_tier = 'WALLET_SIGNED' then
    if new.creator_wallet is null or not exists (
      select 1 from public.wallets w
      where w.user_id = coalesce(new.creator_user_id, v_uid)
        and w.address = new.creator_wallet
        and w.verification_status = 'WALLET_SIGNED'
    ) then
      new.verification_tier := 'USER_SUBMITTED';
    end if;
  end if;

  -- agreement_confirmed requires an ACCEPTED/ACTIVE/COMPLETED collaboration (or solo project owner launch without collab only when marked solo)
  if new.collaboration_id is not null then
    select id, status, is_public into v_collab
    from public.collaborations
    where id = new.collaboration_id and project_id = new.project_id;

    if v_collab.id is null then
      raise exception 'Linked collaboration not found for this project';
    end if;

    new.agreement_confirmed := v_collab.status in ('ACCEPTED', 'ACTIVE', 'COMPLETED');
    if not new.agreement_confirmed and new.launch_status in ('APPROVED_BY_COLLABORATORS', 'LAUNCHED', 'GRADUATED') then
      raise exception 'Collaborators must mutually approve the agreement before launch approval';
    end if;
    if not new.agreement_confirmed then
      new.is_public := false;
    end if;
  end if;

  return new;
end;
$$;

create trigger token_launches_guard_integrity
  before insert or update on public.token_launches
  for each row execute function private.guard_token_launch_integrity();

-- Enable RLS
alter table public.wallets enable row level security;
alter table public.wallet_verifications enable row level security;
alter table public.token_launches enable row level security;

-- RLS Policies: wallets
create policy wallets_select_public_or_owner
  on public.wallets for select
  to anon, authenticated
  using (
    (is_public = true and verification_status = 'WALLET_SIGNED')
    or (select auth.uid()) = user_id
    or (select private.is_moderator_or_admin())
  );

create policy wallets_insert_owner
  on public.wallets for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy wallets_update_owner
  on public.wallets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy wallets_delete_owner
  on public.wallets for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: wallet_verifications (strictly private to owner)
create policy wallet_verifications_select_owner
  on public.wallet_verifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy wallet_verifications_insert_owner
  on public.wallet_verifications for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

-- RLS Policies: token_launches
create policy token_launches_select_visible
  on public.token_launches for select
  to anon, authenticated
  using (
    (
      deleted_at is null
      and is_public = true
      and agreement_confirmed = true
      and launch_status in ('APPROVED_BY_COLLABORATORS', 'LAUNCHED', 'GRADUATED')
    )
    or (select auth.uid()) = submitted_by
    or (select auth.uid()) = creator_user_id
    or exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = (select auth.uid())
    )
    or (collaboration_id is not null and (select private.is_collaboration_participant(collaboration_id)))
    or (select private.is_moderator_or_admin())
  );

create policy token_launches_insert_authorized
  on public.token_launches for insert
  to authenticated
  with check (
    (select auth.uid()) = submitted_by
    and (select private.is_active_user())
    and (
      exists (
        select 1 from public.projects p
        where p.id = project_id and p.owner_id = (select auth.uid())
      )
      or (collaboration_id is not null and (select private.is_collaboration_participant(collaboration_id)))
    )
  );

create policy token_launches_update_authorized
  on public.token_launches for update
  to authenticated
  using (
    (select auth.uid()) = submitted_by
    or (select auth.uid()) = creator_user_id
    or exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = (select auth.uid())
    )
    or (select private.is_moderator_or_admin())
  )
  with check (
    (select auth.uid()) = submitted_by
    or (select auth.uid()) = creator_user_id
    or exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = (select auth.uid())
    )
    or (select private.is_moderator_or_admin())
  );
