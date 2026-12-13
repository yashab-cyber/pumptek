-- Migration 1: Foundation Identity, Roles, and Developer/Creator Profiles
-- Strictly enforces RLS, least-privilege triggers, and non-exposed private helpers.

create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- RFC 9562 time-ordered UUIDv7 generator for B-tree index locality
create or replace function private.uuid_generate_v7()
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_time timestamptz := clock_timestamp();
  v_unix_ms bigint;
  v_bytes bytea;
begin
  v_unix_ms := floor(extract(epoch from v_time) * 1000)::bigint;
  v_bytes := extensions.gen_random_bytes(16);
  v_bytes := set_byte(v_bytes, 0, ((v_unix_ms >> 40) & 255)::int);
  v_bytes := set_byte(v_bytes, 1, ((v_unix_ms >> 32) & 255)::int);
  v_bytes := set_byte(v_bytes, 2, ((v_unix_ms >> 24) & 255)::int);
  v_bytes := set_byte(v_bytes, 3, ((v_unix_ms >> 16) & 255)::int);
  v_bytes := set_byte(v_bytes, 4, ((v_unix_ms >> 8) & 255)::int);
  v_bytes := set_byte(v_bytes, 5, (v_unix_ms & 255)::int);
  v_bytes := set_byte(v_bytes, 6, ((get_byte(v_bytes, 6) & 15) | 112));
  v_bytes := set_byte(v_bytes, 8, ((get_byte(v_bytes, 8) & 63) | 128));
  return encode(v_bytes, 'hex')::uuid;
end;
$$;

revoke all on function private.uuid_generate_v7() from public, anon;
grant execute on function private.uuid_generate_v7() to authenticated;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Core public user profile anchored 1:1 to auth.users
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  primary_role text not null default 'COMMUNITY'
    check (primary_role in ('COMMUNITY', 'DEVELOPER', 'CREATOR', 'MODERATOR', 'ADMIN')),
  is_developer boolean not null default false,
  is_creator boolean not null default false,
  website_url text,
  github_username text,
  github_url text,
  github_verified_at timestamptz,
  is_verified boolean not null default false,
  is_suspended boolean not null default false,
  suspended_until timestamptz,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint users_username_format check (
    username is null or username ~ '^[a-zA-Z0-9_-]{3,32}$'
  ),
  constraint users_bio_length check (bio is null or char_length(bio) <= 500),
  constraint users_display_name_length check (display_name is null or char_length(display_name) <= 80)
);

create unique index users_username_lower_idx
  on public.users (lower(username))
  where username is not null;
create index users_primary_role_idx on public.users (primary_role) where deleted_at is null;
create index users_created_at_idx on public.users (created_at desc);

create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- Explicit role assignments table for multi-role governance & auditability
create table public.user_roles (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('COMMUNITY', 'DEVELOPER', 'CREATOR', 'MODERATOR', 'ADMIN')),
  granted_by uuid references public.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  unique (user_id, role)
);

create index user_roles_user_id_idx on public.user_roles (user_id);
create index user_roles_granted_by_idx on public.user_roles (granted_by);

-- Helper functions in non-exposed private schema for fast RLS checks
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = (select auth.uid())
      and u.deleted_at is null
      and u.is_suspended = false
      and (
        u.primary_role = 'ADMIN'
        or exists (
          select 1 from public.user_roles ur
          where ur.user_id = u.id and ur.role = 'ADMIN'
        )
      )
  );
$$;

create or replace function private.is_moderator_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = (select auth.uid())
      and u.deleted_at is null
      and u.is_suspended = false
      and (
        u.primary_role in ('ADMIN', 'MODERATOR')
        or exists (
          select 1 from public.user_roles ur
          where ur.user_id = u.id and ur.role in ('ADMIN', 'MODERATOR')
        )
      )
  );
$$;

create or replace function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = (select auth.uid())
      and u.deleted_at is null
      and (u.is_suspended = false or (u.suspended_until is not null and u.suspended_until <= now()))
  );
$$;

revoke all on function private.is_admin() from public, anon;
revoke all on function private.is_moderator_or_admin() from public, anon;
revoke all on function private.is_active_user() from public, anon;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_moderator_or_admin() to authenticated;
grant execute on function private.is_active_user() to authenticated;

-- Guard trigger preventing self-escalation or forging verified/suspended flags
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
  -- Postgres superuser / Supabase service_role bypasses self-escalation guards
  if v_caller_role in ('postgres', 'supabase_admin', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  v_is_admin := private.is_admin();
  if v_is_admin then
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
    return new;
  end if;

  -- On UPDATE by regular authenticated user, preserve privileged fields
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
  return new;
end;
$$;

create trigger users_guard_privileged_columns
  before insert or update on public.users
  for each row execute function private.guard_user_privileged_columns();

-- Technology Developer sub-profile
create table public.developer_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  headline text,
  skills text[] not null default '{}',
  tech_stack text[] not null default '{}',
  experience_level text not null default 'INTERMEDIATE'
    check (experience_level in ('BEGINNER', 'INTERMEDIATE', 'SENIOR', 'PRINCIPAL')),
  availability_status text not null default 'OPEN'
    check (availability_status in ('OPEN', 'LIMITED', 'BUSY', 'NOT_AVAILABLE')),
  preferred_categories text[] not null default '{}',
  portfolio_url text,
  github_url text,
  open_to_collaborate boolean not null default true,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index developer_profiles_availability_idx
  on public.developer_profiles (availability_status, open_to_collaborate);
create index developer_profiles_skills_gin on public.developer_profiles using gin (skills);
create index developer_profiles_stack_gin on public.developer_profiles using gin (tech_stack);
create index developer_profiles_search_gin on public.developer_profiles using gin (search_vector);

create or replace function private.update_developer_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_user record;
begin
  select username, display_name, bio into v_user from public.users where id = new.user_id;
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(v_user.display_name, '') || ' ' || coalesce(v_user.username, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.headline, '') || ' ' || array_to_string(new.skills, ' ') || ' ' || array_to_string(new.tech_stack, ' ')), 'B') ||
    setweight(to_tsvector('english', coalesce(v_user.bio, '')), 'C');
  return new;
end;
$$;

create trigger developer_profiles_search_vector
  before insert or update on public.developer_profiles
  for each row execute function private.update_developer_search_vector();

create trigger developer_profiles_set_updated_at
  before update on public.developer_profiles
  for each row execute function public.set_updated_at();

-- Pump.fun Creator sub-profile
create table public.creator_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  headline text,
  launch_experience_summary text,
  community_links jsonb not null default '{}'::jsonb,
  preferred_categories text[] not null default '{}',
  availability_status text not null default 'OPEN'
    check (availability_status in ('OPEN', 'LIMITED', 'BUSY', 'NOT_AVAILABLE')),
  open_to_collaborate boolean not null default true,
  public_launches_count integer not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index creator_profiles_availability_idx
  on public.creator_profiles (availability_status, open_to_collaborate);
create index creator_profiles_search_gin on public.creator_profiles using gin (search_vector);

create or replace function private.update_creator_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_user record;
begin
  select username, display_name, bio into v_user from public.users where id = new.user_id;
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(v_user.display_name, '') || ' ' || coalesce(v_user.username, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.headline, '') || ' ' || coalesce(new.launch_experience_summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(v_user.bio, '')), 'C');
  return new;
end;
$$;

create trigger creator_profiles_search_vector
  before insert or update on public.creator_profiles
  for each row execute function private.update_creator_search_vector();

create trigger creator_profiles_set_updated_at
  before update on public.creator_profiles
  for each row execute function public.set_updated_at();

-- Auto-provision public.users row when a user signs up via Supabase Auth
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
begin
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  v_avatar_url := nullif(trim(coalesce(new.raw_user_meta_data->>'avatar_url', '')), '');
  v_raw_username := nullif(trim(coalesce(new.raw_user_meta_data->>'user_name', new.raw_user_meta_data->>'preferred_username', '')), '');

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

  insert into public.users (
    id,
    username,
    display_name,
    avatar_url,
    github_username,
    github_url,
    github_verified_at
  )
  values (
    new.id,
    v_clean_username,
    coalesce(v_display_name, v_clean_username, split_part(coalesce(new.email, 'member'), '@', 1)),
    v_avatar_url,
    v_github_username,
    case when v_github_username is not null then 'https://github.com/' || v_github_username else null end,
    case when v_github_username is not null then now() else null end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable RLS across all identity/profile tables
alter table public.users enable row level security;
alter table public.user_roles enable row level security;
alter table public.developer_profiles enable row level security;
alter table public.creator_profiles enable row level security;

-- RLS Policies: public.users
create policy users_select_public_or_self
  on public.users for select
  to anon, authenticated
  using (
    (deleted_at is null and is_suspended = false)
    or (select auth.uid()) = id
    or (select private.is_moderator_or_admin())
  );

create policy users_insert_self
  on public.users for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy users_update_self_or_admin
  on public.users for update
  to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()))
  with check ((select auth.uid()) = id or (select private.is_admin()));

-- RLS Policies: public.user_roles
create policy user_roles_select_own_or_staff
  on public.user_roles for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_moderator_or_admin()));

create policy user_roles_insert_admin
  on public.user_roles for insert
  to authenticated
  with check ((select private.is_admin()));

create policy user_roles_delete_admin
  on public.user_roles for delete
  to authenticated
  using ((select private.is_admin()));

-- RLS Policies: public.developer_profiles
create policy developer_profiles_select_public
  on public.developer_profiles for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = user_id
        and ((u.deleted_at is null and u.is_suspended = false) or u.id = (select auth.uid()) or (select private.is_moderator_or_admin()))
    )
  );

create policy developer_profiles_insert_self
  on public.developer_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy developer_profiles_update_self_or_admin
  on public.developer_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()))
  with check ((select auth.uid()) = user_id or (select private.is_admin()));

create policy developer_profiles_delete_self_or_admin
  on public.developer_profiles for delete
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

-- RLS Policies: public.creator_profiles
create policy creator_profiles_select_public
  on public.creator_profiles for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = user_id
        and ((u.deleted_at is null and u.is_suspended = false) or u.id = (select auth.uid()) or (select private.is_moderator_or_admin()))
    )
  );

create policy creator_profiles_insert_self
  on public.creator_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy creator_profiles_update_self_or_admin
  on public.creator_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()))
  with check ((select auth.uid()) = user_id or (select private.is_admin()));

create policy creator_profiles_delete_self_or_admin
  on public.creator_profiles for delete
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));
