-- Migration 15: Follower +1 XP Reputation Rule & Referral System (+5 XP per successful referral)

-- 1. Referral code generator & public.users referral columns
create or replace function private.generate_referral_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  loop
    v_code := 'pt-' || substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8);
    exit when not exists (
      select 1
      from public.users u
      where (u.referral_code is not null and lower(u.referral_code) = v_code)
         or (u.username is not null and lower(u.username) = v_code)
    );
  end loop;
  return v_code;
end;
$$;

revoke all on function private.generate_referral_code() from public, anon;
grant execute on function private.generate_referral_code() to authenticated;

alter table public.users
  add column if not exists referral_code text,
  add column if not exists referred_by_user_id uuid references public.users(id) on delete set null;

do $$
declare
  v_user record;
begin
  for v_user in
    select id from public.users where referral_code is null
  loop
    update public.users
    set referral_code = private.generate_referral_code()
    where id = v_user.id and referral_code is null;
  end loop;
end;
$$;

alter table public.users
  alter column referral_code set default private.generate_referral_code(),
  alter column referral_code set not null;

create unique index if not exists users_referral_code_lower_idx
  on public.users (lower(referral_code));

create index if not exists users_referred_by_idx
  on public.users (referred_by_user_id)
  where referred_by_user_id is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.users'::regclass
      and conname = 'users_referral_code_format'
  ) then
    alter table public.users
      add constraint users_referral_code_format
      check (referral_code ~ '^[a-zA-Z0-9_-]{4,32}$');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.users'::regclass
      and conname = 'users_not_self_referred'
  ) then
    alter table public.users
      add constraint users_not_self_referred
      check (referred_by_user_id is null or referred_by_user_id <> id);
  end if;
end;
$$;

-- Protect referral_code and referred_by_user_id from client tampering
create or replace function private.guard_user_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role text := current_user;
  v_is_admin boolean := false;
begin
  if v_caller_role in ('postgres', 'supabase_admin', 'service_role') or (select auth.uid()) is null then
    if tg_op = 'INSERT' and (new.referral_code is null or trim(new.referral_code) = '') then
      new.referral_code := private.generate_referral_code();
    end if;
    return new;
  end if;

  v_is_admin := private.is_admin();
  if v_is_admin then
    if tg_op = 'INSERT' and (new.referral_code is null or trim(new.referral_code) = '') then
      new.referral_code := private.generate_referral_code();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.primary_role in ('ADMIN', 'MODERATOR') then
      new.primary_role := 'COMMUNITY';
    end if;
    new.is_verified := false;
    new.is_suspended := false;
    new.suspended_until := null;
    new.github_verified_at := null;
    new.referral_code := private.generate_referral_code();
    new.referred_by_user_id := null;
    return new;
  end if;

  if new.primary_role in ('ADMIN', 'MODERATOR') and new.primary_role is distinct from old.primary_role then
    raise exception 'Cannot self-assign privileged role';
  end if;
  if old.primary_role in ('ADMIN', 'MODERATOR') and new.primary_role is distinct from old.primary_role then
    new.primary_role := old.primary_role;
  end if;

  new.is_verified := old.is_verified;
  new.is_suspended := old.is_suspended;
  new.suspended_until := old.suspended_until;
  new.github_verified_at := old.github_verified_at;
  new.referral_code := old.referral_code;
  new.referred_by_user_id := old.referred_by_user_id;
  return new;
end;
$$;

-- 2. Referrals tracking table & strict RLS (system/RPC writes only)
create table if not exists public.referrals (
  id uuid primary key default private.uuid_generate_v7(),
  referrer_id uuid not null references public.users(id) on delete cascade,
  referred_user_id uuid not null references public.users(id) on delete cascade,
  referral_code_used text not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'COMPLETED', 'CANCELLED')),
  reward_points integer not null default 5 check (reward_points >= 0),
  reward_xp integer not null default 5 check (reward_xp >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint referrals_not_self check (referrer_id <> referred_user_id),
  constraint referrals_unique_referred_user unique (referred_user_id)
);

create index if not exists referrals_referrer_status_idx
  on public.referrals (referrer_id, status, created_at desc);

create trigger referrals_set_updated_at
  before update on public.referrals
  for each row execute function public.set_updated_at();

alter table public.referrals enable row level security;

create policy referrals_select_participants_or_staff
  on public.referrals for select
  to authenticated
  using (
    (select auth.uid()) = referrer_id
    or (select auth.uid()) = referred_user_id
    or (select private.is_moderator_or_admin())
  );

-- 3. Seed community follower & referral achievements
insert into public.achievements (slug, name, description, badge_icon, category) values
  ('network-builder', 'Community Builder', 'Gained followers on PumpTek and earned XP from community growth.', 'Users', 'COMMUNITY'),
  ('referral-connector', 'Ecosystem Connector', 'Successfully invited a verified builder or creator to join PumpTek.', 'UserPlus', 'COMMUNITY')
on conflict (slug) do nothing;

-- 4. Follower Reputation Trigger: +1 REP / +1 XP once per unique active unblocked follower
create or replace function private.rep_on_user_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_follower_active boolean;
  v_following_active boolean;
begin
  if new.follower_id = new.following_id then
    return new;
  end if;

  select exists (
    select 1 from public.users
    where id = new.follower_id and deleted_at is null and is_suspended = false
  ) into v_follower_active;

  select exists (
    select 1 from public.users
    where id = new.following_id and deleted_at is null and is_suspended = false
  ) into v_following_active;

  if not v_follower_active or not v_following_active then
    return new;
  end if;

  if private.is_blocked_between(new.follower_id, new.following_id) then
    return new;
  end if;

  perform private.record_reputation_event(
    new.following_id,
    'FOLLOWER_GAINED',
    'follower_gained:' || new.following_id::text || ':' || new.follower_id::text,
    1,
    1,
    'FOLLOW',
    new.follower_id,
    jsonb_build_object('follower_id', new.follower_id)
  );

  perform private.award_achievement_if_missing(
    new.following_id,
    'network-builder',
    jsonb_build_object('first_follower_id', new.follower_id)
  );

  return new;
end;
$$;

revoke all on function private.rep_on_user_follow() from public, anon, authenticated;

-- Named alphabetically before follows_after_insert_notify so notifications reflect newly awarded XP
create trigger follows_a_reputation_award
  after insert on public.follows
  for each row execute function private.rep_on_user_follow();

create or replace function private.handle_user_follow_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_follower record;
  v_href text;
  v_xp_just_awarded boolean := false;
begin
  if new.follower_id = new.following_id then
    return new;
  end if;

  if exists (
    select 1
    from public.notifications n
    where n.user_id = new.following_id
      and n.type = 'NEW_FOLLOWER'
      and n.metadata ->> 'event' = 'user_follow'
      and n.metadata ->> 'follower_id' = new.follower_id::text
      and n.created_at >= now() - interval '24 hours'
  ) then
    return new;
  end if;

  select exists (
    select 1
    from public.reputation_events re
    where re.idempotency_key = 'follower_gained:' || new.following_id::text || ':' || new.follower_id::text
      and re.created_at >= now() - interval '10 seconds'
  ) into v_xp_just_awarded;

  select username, coalesce(display_name, username, 'Member') as display_label
    into v_follower
  from public.users
  where id = new.follower_id;

  v_href := case
    when v_follower.username is not null then format('/u/%s', v_follower.username)
    else '/developers'
  end;

  perform private.notify_user(
    new.following_id,
    new.follower_id,
    'NEW_FOLLOWER',
    format('%s started following you', coalesce(v_follower.display_label, 'Member')),
    case
      when v_follower.username is not null and v_xp_just_awarded then format('@%s is now following your PumpTek profile (+1 XP earned).', v_follower.username)
      when v_follower.username is not null then format('@%s is now following your PumpTek profile.', v_follower.username)
      when v_xp_just_awarded then 'Someone started following your PumpTek profile (+1 XP earned).'
      else 'Someone started following your PumpTek profile.'
    end,
    v_href,
    jsonb_build_object(
      'event', 'user_follow',
      'follower_id', new.follower_id,
      'xp_awarded', case when v_xp_just_awarded then 1 else 0 end
    ),
    true
  );

  return new;
end;
$$;

revoke all on function private.handle_user_follow_notify() from public, anon, authenticated;

-- Idempotently backfill +1 XP for existing active, unblocked followers
do $$
declare
  v_follow record;
begin
  for v_follow in
    select f.follower_id, f.following_id
    from public.follows f
    join public.users u_er on u_er.id = f.follower_id and u_er.deleted_at is null and u_er.is_suspended = false
    join public.users u_ing on u_ing.id = f.following_id and u_ing.deleted_at is null and u_ing.is_suspended = false
    where f.follower_id <> f.following_id
      and not private.is_blocked_between(f.follower_id, f.following_id)
  loop
    perform private.record_reputation_event(
      v_follow.following_id,
      'FOLLOWER_GAINED',
      'follower_gained:' || v_follow.following_id::text || ':' || v_follow.follower_id::text,
      1,
      1,
      'FOLLOW',
      v_follow.follower_id,
      jsonb_build_object('follower_id', v_follow.follower_id, 'backfilled', true)
    );
    perform private.award_achievement_if_missing(
      v_follow.following_id,
      'network-builder',
      jsonb_build_object('first_follower_id', v_follow.follower_id)
    );
  end loop;
end;
$$;

-- 5. Referral Lookup, Completion Triggers & Atomic Claim RPC (+5 REP / +5 XP)
create or replace function private.find_active_referrer_id(
  p_code text,
  p_exclude_user_id uuid
)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_clean text := lower(trim(coalesce(p_code, '')));
  v_referrer_id uuid;
begin
  if v_clean = '' or v_clean !~ '^[a-z0-9_-]{3,32}$' then
    return null;
  end if;

  select u.id
    into v_referrer_id
  from public.users u
  where (p_exclude_user_id is null or u.id <> p_exclude_user_id)
    and u.deleted_at is null
    and u.is_suspended = false
    and (
      lower(u.referral_code) = v_clean
      or (u.username is not null and lower(u.username) = v_clean)
    )
  order by case when lower(u.referral_code) = v_clean then 0 else 1 end
  limit 1;

  return v_referrer_id;
end;
$$;

revoke all on function private.find_active_referrer_id(text, uuid) from public, anon, authenticated;

create or replace function private.complete_referral_reward(
  p_referred_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref record;
  v_auth_confirmed boolean := false;
  v_referred_active boolean := false;
  v_referrer_active boolean := false;
  v_referred_name text;
begin
  if p_referred_user_id is null then
    return false;
  end if;

  select exists (
    select 1 from auth.users au
    where au.id = p_referred_user_id
      and (au.email_confirmed_at is not null or au.phone_confirmed_at is not null)
  ) into v_auth_confirmed;

  if not v_auth_confirmed then
    return false;
  end if;

  select exists (
    select 1 from public.users u
    where u.id = p_referred_user_id and u.deleted_at is null and u.is_suspended = false
  ) into v_referred_active;

  if not v_referred_active then
    return false;
  end if;

  select *
    into v_ref
  from public.referrals r
  where r.referred_user_id = p_referred_user_id
  for update;

  if v_ref.id is null or v_ref.status <> 'PENDING' then
    return false;
  end if;

  select exists (
    select 1 from public.users u
    where u.id = v_ref.referrer_id and u.deleted_at is null and u.is_suspended = false
  ) into v_referrer_active;

  if not v_referrer_active or v_ref.referrer_id = p_referred_user_id then
    return false;
  end if;

  if private.is_blocked_between(v_ref.referrer_id, p_referred_user_id) then
    return false;
  end if;

  update public.referrals
  set status = 'COMPLETED',
      completed_at = now(),
      updated_at = now()
  where id = v_ref.id;

  perform private.record_reputation_event(
    v_ref.referrer_id,
    'REFERRAL_COMPLETED',
    'referral_completed:' || p_referred_user_id::text,
    v_ref.reward_points,
    v_ref.reward_xp,
    'REFERRAL',
    v_ref.id,
    jsonb_build_object(
      'referred_user_id', p_referred_user_id,
      'referral_code', v_ref.referral_code_used
    )
  );

  perform private.award_achievement_if_missing(
    v_ref.referrer_id,
    'referral-connector',
    jsonb_build_object(
      'referral_id', v_ref.id,
      'referred_user_id', p_referred_user_id
    )
  );

  v_referred_name := private.get_actor_display_name(p_referred_user_id);

  perform private.notify_user(
    v_ref.referrer_id,
    p_referred_user_id,
    'SYSTEM',
    format('Referral joined! +%s XP earned', v_ref.reward_xp),
    format('%s joined PumpTek using your referral link.', v_referred_name),
    '/dashboard?tab=referrals',
    jsonb_build_object(
      'event', 'referral_completed',
      'referral_id', v_ref.id,
      'referred_user_id', p_referred_user_id,
      'xp_awarded', v_ref.reward_xp
    ),
    true
  );

  return true;
end;
$$;

revoke all on function private.complete_referral_reward(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raw_username text;
  v_clean_username text;
  v_display_name text;
  v_avatar_url text;
  v_github_username text;
  v_pending_ref text;
  v_referrer_id uuid;
  v_referral_code text;
begin
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  v_avatar_url := nullif(trim(coalesce(new.raw_user_meta_data->>'avatar_url', '')), '');
  v_raw_username := nullif(trim(coalesce(new.raw_user_meta_data->>'user_name', new.raw_user_meta_data->>'preferred_username', '')), '');
  v_pending_ref := nullif(trim(coalesce(new.raw_user_meta_data->>'pending_referral_code', '')), '');

  if v_raw_username is not null then
    v_clean_username := regexp_replace(v_raw_username, '[^a-zA-Z0-9_-]', '', 'g');
    if char_length(v_clean_username) < 3 or char_length(v_clean_username) > 32 then
      v_clean_username := null;
    elsif exists (select 1 from public.users where lower(username) = lower(v_clean_username)) then
      v_clean_username := null;
    end if;
  end if;

  if coalesce(new.raw_app_meta_data->>'provider', '') = 'github' then
    v_github_username := v_raw_username;
  end if;

  v_referral_code := private.generate_referral_code();
  v_referrer_id := private.find_active_referrer_id(v_pending_ref, new.id);

  insert into public.users (
    id,
    username,
    display_name,
    avatar_url,
    github_username,
    github_url,
    github_verified_at,
    referral_code,
    referred_by_user_id
  )
  values (
    new.id,
    v_clean_username,
    coalesce(v_display_name, v_clean_username, split_part(coalesce(new.email, 'member'), '@', 1)),
    v_avatar_url,
    v_github_username,
    case when v_github_username is not null then 'https://github.com/' || v_github_username else null end,
    case when v_github_username is not null then now() else null end,
    v_referral_code,
    v_referrer_id
  )
  on conflict (id) do nothing;

  if v_referrer_id is not null and not private.is_blocked_between(v_referrer_id, new.id) then
    insert into public.referrals (
      referrer_id,
      referred_user_id,
      referral_code_used,
      status,
      reward_points,
      reward_xp
    )
    values (
      v_referrer_id,
      new.id,
      lower(v_pending_ref),
      'PENDING',
      5,
      5
    )
    on conflict (referred_user_id) do nothing;

    if new.email_confirmed_at is not null or new.phone_confirmed_at is not null then
      perform private.complete_referral_reward(new.id);
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace function private.handle_auth_user_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.email_confirmed_at is null and new.email_confirmed_at is not null)
     or (old.phone_confirmed_at is null and new.phone_confirmed_at is not null) then
    perform private.complete_referral_reward(new.id);
  end if;
  return new;
end;
$$;

revoke all on function private.handle_auth_user_confirmed() from public, anon, authenticated;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at, phone_confirmed_at on auth.users
  for each row execute function private.handle_auth_user_confirmed();

create or replace function public.claim_referral(p_referral_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_user record;
  v_existing_ref record;
  v_clean text := lower(trim(coalesce(p_referral_code, '')));
  v_referrer_id uuid;
  v_auth_confirmed boolean := false;
  v_completed boolean := false;
begin
  if v_uid is null or not private.is_active_user() then
    return jsonb_build_object('claimed', false, 'reason', 'UNAUTHORIZED');
  end if;

  select id, created_at, onboarding_completed, referred_by_user_id, referral_code, username, deleted_at, is_suspended
    into v_user
  from public.users
  where id = v_uid
  for update;

  if v_user.id is null or v_user.deleted_at is not null or v_user.is_suspended = true then
    return jsonb_build_object('claimed', false, 'reason', 'ACCOUNT_UNAVAILABLE');
  end if;

  select *
    into v_existing_ref
  from public.referrals
  where referred_user_id = v_uid
  for update;

  if v_existing_ref.id is not null then
    if v_existing_ref.status = 'PENDING' then
      v_completed := private.complete_referral_reward(v_uid);
      if v_completed then
        return jsonb_build_object('claimed', true, 'status', 'COMPLETED', 'referrer_id', v_existing_ref.referrer_id);
      end if;
    end if;
    return jsonb_build_object('claimed', false, 'reason', 'ALREADY_REFERRED', 'status', v_existing_ref.status);
  end if;

  if v_user.referred_by_user_id is not null then
    return jsonb_build_object('claimed', false, 'reason', 'ALREADY_REFERRED');
  end if;

  if v_user.onboarding_completed = true or v_user.created_at < now() - interval '24 hours' then
    return jsonb_build_object('claimed', false, 'reason', 'NOT_ELIGIBLE_EXISTING_ACCOUNT');
  end if;

  select exists (
    select 1 from auth.users au
    where au.id = v_uid
      and (au.email_confirmed_at is not null or au.phone_confirmed_at is not null)
  ) into v_auth_confirmed;

  if not v_auth_confirmed then
    return jsonb_build_object('claimed', false, 'reason', 'EMAIL_NOT_CONFIRMED');
  end if;

  if v_clean = '' or v_clean !~ '^[a-z0-9_-]{3,32}$' then
    return jsonb_build_object('claimed', false, 'reason', 'INVALID_REFERRAL_CODE');
  end if;

  if lower(v_user.referral_code) = v_clean or (v_user.username is not null and lower(v_user.username) = v_clean) then
    return jsonb_build_object('claimed', false, 'reason', 'SELF_REFERRAL_BLOCKED');
  end if;

  v_referrer_id := private.find_active_referrer_id(v_clean, v_uid);
  if v_referrer_id is null then
    return jsonb_build_object('claimed', false, 'reason', 'REFERRER_NOT_FOUND');
  end if;

  if private.is_blocked_between(v_referrer_id, v_uid) then
    return jsonb_build_object('claimed', false, 'reason', 'REFERRAL_UNAVAILABLE');
  end if;

  update public.users
  set referred_by_user_id = v_referrer_id
  where id = v_uid and referred_by_user_id is null;

  insert into public.referrals (
    referrer_id,
    referred_user_id,
    referral_code_used,
    status,
    reward_points,
    reward_xp
  )
  values (
    v_referrer_id,
    v_uid,
    v_clean,
    'PENDING',
    5,
    5
  )
  on conflict (referred_user_id) do nothing;

  v_completed := private.complete_referral_reward(v_uid);

  return jsonb_build_object(
    'claimed', v_completed,
    'status', case when v_completed then 'COMPLETED' else 'PENDING' end,
    'referrer_id', v_referrer_id
  );
end;
$$;

revoke all on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;
