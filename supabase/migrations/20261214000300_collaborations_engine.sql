-- Migration 3: Collaboration Engine, Immutable Agreement Versions, Approvals, Milestones & Timeline

create table public.collaborations (
  id uuid primary key default private.uuid_generate_v7(),
  project_id uuid not null references public.projects(id) on delete cascade,
  initiator_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  status text not null default 'PENDING'
    check (status in (
      'DRAFT',
      'PENDING',
      'UNDER_REVIEW',
      'NEGOTIATING',
      'ACCEPTED',
      'ACTIVE',
      'COMPLETED',
      'REJECTED',
      'CANCELLED',
      'DISPUTED'
    )),
  is_public boolean not null default false,
  approved_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collaborations_title_len check (char_length(title) between 3 and 140)
);

create index collaborations_project_idx on public.collaborations (project_id, status);
create index collaborations_initiator_idx on public.collaborations (initiator_id);
create index collaborations_public_idx on public.collaborations (is_public, status, updated_at desc);

create trigger collaborations_set_updated_at
  before update on public.collaborations
  for each row execute function public.set_updated_at();

create table public.collaboration_participants (
  collaboration_id uuid not null references public.collaborations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('DEVELOPER', 'CREATOR', 'CONTRIBUTOR')),
  is_required_approver boolean not null default true,
  public_publication_consent boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (collaboration_id, user_id)
);

create index collaboration_participants_user_idx on public.collaboration_participants (user_id);

create table public.collaboration_proposals (
  id uuid primary key default private.uuid_generate_v7(),
  collaboration_id uuid not null references public.collaborations(id) on delete cascade,
  proposer_id uuid not null references public.users(id) on delete cascade,
  recipient_id uuid not null references public.users(id) on delete cascade,
  objective text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

create index collaboration_proposals_collab_idx on public.collaboration_proposals (collaboration_id);
create index collaboration_proposals_recipient_idx on public.collaboration_proposals (recipient_id);

-- Immutable agreement snapshots
create table public.agreement_versions (
  id uuid primary key default private.uuid_generate_v7(),
  collaboration_id uuid not null references public.collaborations(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  author_id uuid not null references public.users(id) on delete cascade,
  proposal_description text not null,
  partnership_objective text not null,
  proposed_responsibilities text not null,
  launch_strategy text,
  expected_contributions text,
  proposed_token_allocation text,
  revenue_sharing_terms text,
  development_responsibilities text,
  community_responsibilities text,
  timeline text,
  conditions text,
  additional_agreements text,
  terms_verified_label text not null default 'UNVERIFIED_OFF_PLATFORM'
    check (terms_verified_label in ('UNVERIFIED_OFF_PLATFORM', 'MUTUALLY_APPROVED')),
  created_at timestamptz not null default now(),
  unique (collaboration_id, version_number)
);

create index agreement_versions_collab_idx on public.agreement_versions (collaboration_id, version_number desc);

alter table public.collaborations
  add constraint collaborations_approved_version_fk
  foreign key (approved_version_id) references public.agreement_versions(id) on delete set null;

create or replace function private.prevent_agreement_version_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Allow system/status transition solely to promote terms_verified_label from UNVERIFIED_OFF_PLATFORM -> MUTUALLY_APPROVED
  if tg_op = 'UPDATE'
     and current_user in ('postgres', 'supabase_admin', 'service_role')
     and old.terms_verified_label = 'UNVERIFIED_OFF_PLATFORM'
     and new.terms_verified_label = 'MUTUALLY_APPROVED'
     and new.proposal_description is not distinct from old.proposal_description
     and new.partnership_objective is not distinct from old.partnership_objective
     and new.proposed_responsibilities is not distinct from old.proposed_responsibilities
     and new.launch_strategy is not distinct from old.launch_strategy
     and new.expected_contributions is not distinct from old.expected_contributions
     and new.proposed_token_allocation is not distinct from old.proposed_token_allocation
     and new.revenue_sharing_terms is not distinct from old.revenue_sharing_terms
     and new.development_responsibilities is not distinct from old.development_responsibilities
     and new.community_responsibilities is not distinct from old.community_responsibilities
     and new.timeline is not distinct from old.timeline
     and new.conditions is not distinct from old.conditions
     and new.additional_agreements is not distinct from old.additional_agreements then
    return new;
  end if;
  raise exception 'agreement_versions records are immutable; submit a new version instead';
end;
$$;

create trigger agreement_versions_immutable
  before update or delete on public.agreement_versions
  for each row execute function private.prevent_agreement_version_mutation();

create table public.agreement_approvals (
  agreement_version_id uuid not null references public.agreement_versions(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  approved_at timestamptz not null default now(),
  note text,
  primary key (agreement_version_id, user_id)
);

create index agreement_approvals_user_idx on public.agreement_approvals (user_id);

create table public.collaboration_milestones (
  id uuid primary key default private.uuid_generate_v7(),
  collaboration_id uuid not null references public.collaborations(id) on delete cascade,
  title text not null,
  description text,
  owner_user_id uuid references public.users(id) on delete set null,
  due_date date,
  status text not null default 'PLANNED'
    check (status in ('PLANNED', 'IN_PROGRESS', 'COMPLETED')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index collaboration_milestones_collab_idx on public.collaboration_milestones (collaboration_id, created_at);

create trigger collaboration_milestones_set_updated_at
  before update on public.collaboration_milestones
  for each row execute function public.set_updated_at();

create table public.collaboration_activities (
  id uuid primary key default private.uuid_generate_v7(),
  collaboration_id uuid not null references public.collaborations(id) on delete cascade,
  actor_id uuid not null references public.users(id) on delete cascade,
  action_type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index collaboration_activities_collab_idx on public.collaboration_activities (collaboration_id, created_at desc);

-- Maintain projects.collaborations_count when collaborations are created/deleted
create or replace function private.maintain_project_collaborations_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.projects set collaborations_count = collaborations_count + 1 where id = new.project_id;
  elsif tg_op = 'DELETE' then
    update public.projects set collaborations_count = greatest(0, collaborations_count - 1) where id = old.project_id;
  end if;
  return null;
end;
$$;

create trigger collaborations_project_count
  after insert or delete on public.collaborations
  for each row execute function private.maintain_project_collaborations_count();

-- Helper predicates in private schema (preventing recursive RLS lookups)
create or replace function private.is_collaboration_participant(p_collaboration_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.collaboration_participants cp
    where cp.collaboration_id = p_collaboration_id
      and cp.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_collaboration_public(p_collaboration_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.collaborations c
    where c.id = p_collaboration_id
      and c.is_public = true
      and c.status in ('ACCEPTED', 'ACTIVE', 'COMPLETED')
  );
$$;

revoke all on function private.is_collaboration_participant(uuid) from public, anon;
revoke all on function private.is_collaboration_public(uuid) from public;
grant execute on function private.is_collaboration_participant(uuid) to authenticated;
grant execute on function private.is_collaboration_public(uuid) to anon, authenticated;

-- Atomic server RPC: create collaboration proposal + v1 agreement snapshot
create or replace function public.create_collaboration_proposal(
  p_project_id uuid,
  p_recipient_id uuid,
  p_initiator_role text,
  p_recipient_role text,
  p_title text,
  p_proposal_description text,
  p_partnership_objective text,
  p_proposed_responsibilities text,
  p_launch_strategy text default null,
  p_expected_contributions text default null,
  p_proposed_token_allocation text default null,
  p_revenue_sharing_terms text default null,
  p_development_responsibilities text default null,
  p_community_responsibilities text default null,
  p_timeline text default null,
  p_conditions text default null,
  p_additional_agreements text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_project record;
  v_collab_id uuid;
  v_version_id uuid;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication required';
  end if;

  if p_recipient_id = v_uid then
    raise exception 'Cannot initiate collaboration with yourself';
  end if;

  if p_initiator_role not in ('DEVELOPER', 'CREATOR', 'CONTRIBUTOR')
     or p_recipient_role not in ('DEVELOPER', 'CREATOR', 'CONTRIBUTOR') then
    raise exception 'Invalid collaboration participant role';
  end if;

  select id, owner_id, visibility, deleted_at, moderation_status
    into v_project
  from public.projects
  where id = p_project_id;

  if v_project.id is null or v_project.deleted_at is not null or v_project.moderation_status = 'REMOVED' then
    raise exception 'Project not found';
  end if;

  -- Either the project owner invites a partner, or a partner proposes to the project owner
  if v_uid <> v_project.owner_id and p_recipient_id <> v_project.owner_id then
    raise exception 'Collaboration must include the project owner';
  end if;

  insert into public.collaborations (project_id, initiator_id, title, status, is_public)
  values (p_project_id, v_uid, trim(p_title), 'PENDING', false)
  returning id into v_collab_id;

  insert into public.collaboration_participants (collaboration_id, user_id, role, is_required_approver)
  values
    (v_collab_id, v_uid, p_initiator_role, true),
    (v_collab_id, p_recipient_id, p_recipient_role, true);

  insert into public.collaboration_proposals (collaboration_id, proposer_id, recipient_id, objective, summary)
  values (v_collab_id, v_uid, p_recipient_id, trim(p_partnership_objective), trim(p_proposal_description));

  insert into public.agreement_versions (
    collaboration_id,
    version_number,
    author_id,
    proposal_description,
    partnership_objective,
    proposed_responsibilities,
    launch_strategy,
    expected_contributions,
    proposed_token_allocation,
    revenue_sharing_terms,
    development_responsibilities,
    community_responsibilities,
    timeline,
    conditions,
    additional_agreements
  )
  values (
    v_collab_id,
    1,
    v_uid,
    trim(p_proposal_description),
    trim(p_partnership_objective),
    trim(p_proposed_responsibilities),
    nullif(trim(p_launch_strategy), ''),
    nullif(trim(p_expected_contributions), ''),
    nullif(trim(p_proposed_token_allocation), ''),
    nullif(trim(p_revenue_sharing_terms), ''),
    nullif(trim(p_development_responsibilities), ''),
    nullif(trim(p_community_responsibilities), ''),
    nullif(trim(p_timeline), ''),
    nullif(trim(p_conditions), ''),
    nullif(trim(p_additional_agreements), '')
  )
  returning id into v_version_id;

  -- Proposer implicitly signs v1 they just submitted
  insert into public.agreement_approvals (agreement_version_id, user_id, note)
  values (v_version_id, v_uid, 'Initial proposal author sign-off');

  insert into public.collaboration_activities (collaboration_id, actor_id, action_type, summary, metadata)
  values (
    v_collab_id,
    v_uid,
    'PROPOSAL_SUBMITTED',
    'Submitted collaboration proposal v1',
    jsonb_build_object('version_number', 1, 'version_id', v_version_id)
  );

  return v_collab_id;
end;
$$;

-- Atomic server RPC: submit a new immutable agreement revision (moves collaboration to NEGOTIATING)
create or replace function public.submit_agreement_revision(
  p_collaboration_id uuid,
  p_proposal_description text,
  p_partnership_objective text,
  p_proposed_responsibilities text,
  p_launch_strategy text default null,
  p_expected_contributions text default null,
  p_proposed_token_allocation text default null,
  p_revenue_sharing_terms text default null,
  p_development_responsibilities text default null,
  p_community_responsibilities text default null,
  p_timeline text default null,
  p_conditions text default null,
  p_additional_agreements text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_collab record;
  v_next_ver integer;
  v_version_id uuid;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication required';
  end if;

  if not private.is_collaboration_participant(p_collaboration_id) then
    raise exception 'Forbidden: not a collaboration participant';
  end if;

  select * into v_collab from public.collaborations where id = p_collaboration_id for update;
  if v_collab.id is null then
    raise exception 'Collaboration not found';
  end if;

  if v_collab.status not in ('DRAFT', 'PENDING', 'UNDER_REVIEW', 'NEGOTIATING') then
    raise exception 'Cannot revise agreement once status is %', v_collab.status;
  end if;

  select coalesce(max(version_number), 0) + 1
    into v_next_ver
  from public.agreement_versions
  where collaboration_id = p_collaboration_id;

  insert into public.agreement_versions (
    collaboration_id,
    version_number,
    author_id,
    proposal_description,
    partnership_objective,
    proposed_responsibilities,
    launch_strategy,
    expected_contributions,
    proposed_token_allocation,
    revenue_sharing_terms,
    development_responsibilities,
    community_responsibilities,
    timeline,
    conditions,
    additional_agreements
  )
  values (
    p_collaboration_id,
    v_next_ver,
    v_uid,
    trim(p_proposal_description),
    trim(p_partnership_objective),
    trim(p_proposed_responsibilities),
    nullif(trim(p_launch_strategy), ''),
    nullif(trim(p_expected_contributions), ''),
    nullif(trim(p_proposed_token_allocation), ''),
    nullif(trim(p_revenue_sharing_terms), ''),
    nullif(trim(p_development_responsibilities), ''),
    nullif(trim(p_community_responsibilities), ''),
    nullif(trim(p_timeline), ''),
    nullif(trim(p_conditions), ''),
    nullif(trim(p_additional_agreements), '')
  )
  returning id into v_version_id;

  -- Revision author approves their proposed version; other required participants must approve explicitly
  insert into public.agreement_approvals (agreement_version_id, user_id, note)
  values (v_version_id, v_uid, 'Revision author sign-off');

  update public.collaborations
  set status = 'NEGOTIATING',
      approved_version_id = null
  where id = p_collaboration_id;

  insert into public.collaboration_activities (collaboration_id, actor_id, action_type, summary, metadata)
  values (
    p_collaboration_id,
    v_uid,
    'REVISION_PROPOSED',
    format('Proposed agreement revision v%s', v_next_ver),
    jsonb_build_object('version_number', v_next_ver, 'version_id', v_version_id)
  );

  return v_version_id;
end;
$$;

-- Atomic server RPC: approve latest agreement version; transitions to ACCEPTED when all required approvers sign off
create or replace function public.approve_agreement_version(
  p_collaboration_id uuid,
  p_version_id uuid,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_collab record;
  v_latest_id uuid;
  v_latest_num integer;
  v_missing_approvals integer;
  v_new_status text;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication required';
  end if;

  if not private.is_collaboration_participant(p_collaboration_id) then
    raise exception 'Forbidden: not a collaboration participant';
  end if;

  select * into v_collab from public.collaborations where id = p_collaboration_id for update;
  if v_collab.id is null then
    raise exception 'Collaboration not found';
  end if;

  if v_collab.status not in ('PENDING', 'UNDER_REVIEW', 'NEGOTIATING') then
    raise exception 'Collaboration status % cannot accept agreement approvals', v_collab.status;
  end if;

  select id, version_number
    into v_latest_id, v_latest_num
  from public.agreement_versions
  where collaboration_id = p_collaboration_id
  order by version_number desc
  limit 1;

  if v_latest_id is null or v_latest_id <> p_version_id then
    raise exception 'Only the latest agreement version can be approved';
  end if;

  insert into public.agreement_approvals (agreement_version_id, user_id, note)
  values (p_version_id, v_uid, nullif(trim(p_note), ''))
  on conflict (agreement_version_id, user_id) do nothing;

  select count(*)
    into v_missing_approvals
  from public.collaboration_participants cp
  where cp.collaboration_id = p_collaboration_id
    and cp.is_required_approver = true
    and not exists (
      select 1 from public.agreement_approvals aa
      where aa.agreement_version_id = p_version_id
        and aa.user_id = cp.user_id
    );

  if v_missing_approvals = 0 then
    v_new_status := 'ACCEPTED';
    update public.agreement_versions
      set terms_verified_label = 'MUTUALLY_APPROVED'
      where id = p_version_id;
    update public.collaborations
      set status = 'ACCEPTED',
          approved_version_id = p_version_id
      where id = p_collaboration_id;
  else
    v_new_status := 'UNDER_REVIEW';
    if v_collab.status = 'PENDING' then
      update public.collaborations set status = 'UNDER_REVIEW' where id = p_collaboration_id;
    else
      v_new_status := v_collab.status;
    end if;
  end if;

  insert into public.collaboration_activities (collaboration_id, actor_id, action_type, summary, metadata)
  values (
    p_collaboration_id,
    v_uid,
    case when v_missing_approvals = 0 then 'AGREEMENT_MUTUALLY_APPROVED' else 'AGREEMENT_PARTIAL_APPROVAL' end,
    case when v_missing_approvals = 0
      then format('All required participants approved agreement v%s', v_latest_num)
      else format('Recorded participant approval on agreement v%s', v_latest_num)
    end,
    jsonb_build_object('version_number', v_latest_num, 'version_id', p_version_id, 'status', v_new_status)
  );

  return v_new_status;
end;
$$;

-- Mutual public consent control: collaboration becomes public ONLY when ALL required approvers consent
create or replace function public.set_collaboration_publication_consent(
  p_collaboration_id uuid,
  p_consent boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_collab record;
  v_all_consented boolean;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication required';
  end if;

  if not private.is_collaboration_participant(p_collaboration_id) then
    raise exception 'Forbidden';
  end if;

  select * into v_collab from public.collaborations where id = p_collaboration_id for update;
  if v_collab.status not in ('ACCEPTED', 'ACTIVE', 'COMPLETED') then
    raise exception 'Collaboration must be mutually approved before configuring public visibility';
  end if;

  update public.collaboration_participants
  set public_publication_consent = p_consent
  where collaboration_id = p_collaboration_id and user_id = v_uid;

  select not exists (
    select 1 from public.collaboration_participants
    where collaboration_id = p_collaboration_id
      and is_required_approver = true
      and public_publication_consent = false
  ) into v_all_consented;

  update public.collaborations
  set is_public = v_all_consented
  where id = p_collaboration_id;

  insert into public.collaboration_activities (collaboration_id, actor_id, action_type, summary, metadata)
  values (
    p_collaboration_id,
    v_uid,
    'VISIBILITY_UPDATED',
    case when v_all_consented then 'Mutual publication enabled' else 'Collaboration kept private' end,
    jsonb_build_object('user_consent', p_consent, 'is_public', v_all_consented)
  );

  return v_all_consented;
end;
$$;

-- Validated collaboration state machine transition RPC
create or replace function public.transition_collaboration_status(
  p_collaboration_id uuid,
  p_next_status text,
  p_reason text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_collab record;
  v_is_admin boolean := private.is_moderator_or_admin();
  v_valid boolean := false;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication required';
  end if;

  if not private.is_collaboration_participant(p_collaboration_id) and not v_is_admin then
    raise exception 'Forbidden';
  end if;

  select * into v_collab from public.collaborations where id = p_collaboration_id for update;
  if v_collab.id is null then
    raise exception 'Collaboration not found';
  end if;

  v_valid := case
    when v_collab.status = 'PENDING' and p_next_status in ('UNDER_REVIEW', 'REJECTED', 'CANCELLED') then true
    when v_collab.status in ('UNDER_REVIEW', 'NEGOTIATING') and p_next_status in ('REJECTED', 'CANCELLED') then true
    when v_collab.status = 'ACCEPTED' and p_next_status in ('ACTIVE', 'CANCELLED', 'DISPUTED') then true
    when v_collab.status = 'ACTIVE' and p_next_status in ('COMPLETED', 'CANCELLED', 'DISPUTED') then true
    when v_collab.status = 'DISPUTED' and v_is_admin and p_next_status in ('ACTIVE', 'CANCELLED', 'COMPLETED') then true
    else false
  end;

  if not v_valid then
    raise exception 'Invalid status transition from % to %', v_collab.status, p_next_status;
  end if;

  update public.collaborations
  set status = p_next_status,
      is_public = case when p_next_status in ('REJECTED', 'CANCELLED', 'DISPUTED') then false else is_public end
  where id = p_collaboration_id;

  insert into public.collaboration_activities (collaboration_id, actor_id, action_type, summary, metadata)
  values (
    p_collaboration_id,
    v_uid,
    'STATUS_CHANGED',
    format('Status updated from %s to %s', v_collab.status, p_next_status),
    jsonb_build_object('from', v_collab.status, 'to', p_next_status, 'reason', nullif(trim(p_reason), ''))
  );

  return p_next_status;
end;
$$;

revoke all on function public.create_collaboration_proposal(uuid, uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.submit_agreement_revision(uuid, text, text, text, text, text, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.approve_agreement_version(uuid, uuid, text) from public, anon;
revoke all on function public.set_collaboration_publication_consent(uuid, boolean) from public, anon;
revoke all on function public.transition_collaboration_status(uuid, text, text) from public, anon;

grant execute on function public.create_collaboration_proposal(uuid, uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.submit_agreement_revision(uuid, text, text, text, text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.approve_agreement_version(uuid, uuid, text) to authenticated;
grant execute on function public.set_collaboration_publication_consent(uuid, boolean) to authenticated;
grant execute on function public.transition_collaboration_status(uuid, text, text) to authenticated;

-- Enable RLS on all collaboration tables
alter table public.collaborations enable row level security;
alter table public.collaboration_participants enable row level security;
alter table public.collaboration_proposals enable row level security;
alter table public.agreement_versions enable row level security;
alter table public.agreement_approvals enable row level security;
alter table public.collaboration_milestones enable row level security;
alter table public.collaboration_activities enable row level security;

-- RLS Policies: collaborations
create policy collaborations_select_participant_or_public
  on public.collaborations for select
  to anon, authenticated
  using (
    (is_public = true and status in ('ACCEPTED', 'ACTIVE', 'COMPLETED'))
    or (select private.is_collaboration_participant(id))
    or (select private.is_moderator_or_admin())
  );

-- RLS Policies: collaboration_participants
create policy collaboration_participants_select
  on public.collaboration_participants for select
  to anon, authenticated
  using (
    (select private.is_collaboration_public(collaboration_id))
    or (select private.is_collaboration_participant(collaboration_id))
    or (select private.is_moderator_or_admin())
  );

-- RLS Policies: collaboration_proposals
create policy collaboration_proposals_select
  on public.collaboration_proposals for select
  to authenticated
  using (
    (select private.is_collaboration_participant(collaboration_id))
    or (select private.is_moderator_or_admin())
  );

-- RLS Policies: agreement_versions (private to participants & staff)
create policy agreement_versions_select
  on public.agreement_versions for select
  to authenticated
  using (
    (select private.is_collaboration_participant(collaboration_id))
    or (select private.is_moderator_or_admin())
  );

-- RLS Policies: agreement_approvals
create policy agreement_approvals_select
  on public.agreement_approvals for select
  to authenticated
  using (
    exists (
      select 1 from public.agreement_versions av
      where av.id = agreement_version_id
        and ((select private.is_collaboration_participant(av.collaboration_id)) or (select private.is_moderator_or_admin()))
    )
  );

-- RLS Policies: collaboration_milestones
create policy collaboration_milestones_select
  on public.collaboration_milestones for select
  to anon, authenticated
  using (
    (select private.is_collaboration_public(collaboration_id))
    or (select private.is_collaboration_participant(collaboration_id))
    or (select private.is_moderator_or_admin())
  );

create policy collaboration_milestones_write_participant
  on public.collaboration_milestones for all
  to authenticated
  using ((select private.is_collaboration_participant(collaboration_id)) and (select private.is_active_user()))
  with check ((select private.is_collaboration_participant(collaboration_id)) and (select private.is_active_user()));

-- RLS Policies: collaboration_activities
create policy collaboration_activities_select
  on public.collaboration_activities for select
  to authenticated
  using (
    (select private.is_collaboration_participant(collaboration_id))
    or (select private.is_moderator_or_admin())
  );

create policy collaboration_activities_insert_participant
  on public.collaboration_activities for insert
  to authenticated
  with check (
    (select auth.uid()) = actor_id
    and (select private.is_collaboration_participant(collaboration_id))
    and (select private.is_active_user())
  );
