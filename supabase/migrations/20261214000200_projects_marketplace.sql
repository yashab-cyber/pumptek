-- Migration 2: Project Marketplace, Categories, Milestones, Bookmarks, Follows, and Votes

create table public.project_categories (
  id uuid primary key default private.uuid_generate_v7(),
  slug text not null unique,
  name text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.project_categories (slug, name, description, sort_order) values
  ('artificial-intelligence', 'Artificial Intelligence', 'AI agents, inference tools, models, and applied ML products.', 1),
  ('developer-tools', 'Developer Tools', 'CLIs, SDKs, frameworks, IDE tooling, and developer productivity apps.', 2),
  ('android-applications', 'Android Applications', 'Mobile apps, Kotlin/Android clients, and on-device tools.', 3),
  ('web-applications', 'Web Applications', 'SaaS products, web platforms, dashboards, and consumer web apps.', 4),
  ('cybersecurity', 'Cybersecurity', 'Security scanners, auditing suites, privacy tools, and defensive infra.', 5),
  ('infrastructure', 'Infrastructure', 'Cloud systems, networking, storage, runtimes, and distributed systems.', 6),
  ('open-source', 'Open Source', 'Community-maintained libraries, protocols, and public-good software.', 7),
  ('apis', 'APIs', 'Developer APIs, data feeds, webhooks, and integration platforms.', 8),
  ('automation', 'Automation', 'Workflow engines, bots, data pipelines, and operational tooling.', 9),
  ('blockchain', 'Blockchain', 'Web3 protocols, Solana developer utilities, indexers, and wallets.', 10),
  ('robotics', 'Robotics', 'Hardware control, embedded firmware, sensors, and autonomous systems.', 11),
  ('other-technology', 'Other Technology', 'Experimental engineering, creative tech, and cross-disciplinary builds.', 12)
on conflict (slug) do nothing;

create table public.projects (
  id uuid primary key default private.uuid_generate_v7(),
  owner_id uuid not null references public.users(id) on delete cascade,
  category_id uuid not null references public.project_categories(id) on delete restrict,
  slug text not null unique,
  name text not null,
  tagline text not null,
  description text not null,
  logo_url text,
  banner_url text,
  tech_stack text[] not null default '{}',
  github_url text,
  github_verified boolean not null default false,
  demo_url text,
  docs_url text,
  website_url text,
  dev_status text not null default 'PROTOTYPE'
    check (dev_status in ('IDEA', 'PROTOTYPE', 'DEVELOPMENT', 'BETA', 'LIVE', 'MAINTENANCE', 'ARCHIVED')),
  visibility text not null default 'PUBLIC'
    check (visibility in ('DRAFT', 'PUBLIC', 'UNLISTED', 'ARCHIVED')),
  moderation_status text not null default 'APPROVED'
    check (moderation_status in ('APPROVED', 'FLAGGED', 'REMOVED')),
  collaboration_availability text not null default 'SEEKING_PUMP_CREATOR'
    check (collaboration_availability in (
      'OPEN_TO_PARTNERSHIPS',
      'SEEKING_PUMP_CREATOR',
      'SEEKING_DEVELOPERS',
      'SEEKING_COMMUNITY',
      'NOT_AVAILABLE'
    )),
  preferred_partnership_type text,
  is_featured boolean not null default false,
  votes_count integer not null default 0,
  followers_count integer not null default 0,
  bookmarks_count integer not null default 0,
  comments_count integer not null default 0,
  collaborations_count integer not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint projects_name_len check (char_length(name) between 2 and 90),
  constraint projects_tagline_len check (char_length(tagline) between 10 and 180),
  constraint projects_description_len check (char_length(description) between 30 and 15000)
);

create index projects_owner_id_idx on public.projects (owner_id);
create index projects_category_id_idx on public.projects (category_id);
create index projects_public_feed_idx
  on public.projects (visibility, moderation_status, created_at desc)
  where deleted_at is null;
create index projects_featured_idx
  on public.projects (is_featured, votes_count desc)
  where deleted_at is null and visibility = 'PUBLIC' and moderation_status = 'APPROVED';
create index projects_availability_idx
  on public.projects (collaboration_availability, dev_status)
  where deleted_at is null and visibility = 'PUBLIC';
create index projects_tech_stack_gin on public.projects using gin (tech_stack);
create index projects_search_gin on public.projects using gin (search_vector);

create or replace function private.update_project_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.tagline, '') || ' ' || array_to_string(new.tech_stack, ' ')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '')), 'C');
  return new;
end;
$$;

create trigger projects_search_vector
  before insert or update on public.projects
  for each row execute function private.update_project_search_vector();

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create or replace function private.guard_project_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role text := current_user;
begin
  if v_caller_role in ('postgres', 'supabase_admin', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;

  if private.is_moderator_or_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.github_verified := false;
    new.is_featured := false;
    new.moderation_status := 'APPROVED';
    new.votes_count := 0;
    new.followers_count := 0;
    new.bookmarks_count := 0;
    new.comments_count := 0;
    new.collaborations_count := 0;
    return new;
  end if;

  -- Preserve privileged moderation & counter columns on owner updates
  new.github_verified := old.github_verified;
  new.is_featured := old.is_featured;
  new.moderation_status := old.moderation_status;
  new.votes_count := old.votes_count;
  new.followers_count := old.followers_count;
  new.bookmarks_count := old.bookmarks_count;
  new.comments_count := old.comments_count;
  new.collaborations_count := old.collaborations_count;
  return new;
end;
$$;

create trigger projects_guard_privileged_columns
  before insert or update on public.projects
  for each row execute function private.guard_project_privileged_columns();

create table public.project_technologies (
  project_id uuid not null references public.projects(id) on delete cascade,
  technology text not null,
  primary key (project_id, technology)
);

create index project_technologies_tech_idx on public.project_technologies (lower(technology));

create or replace function private.sync_project_technologies()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.project_technologies where project_id = new.id;
  if array_length(new.tech_stack, 1) > 0 then
    insert into public.project_technologies (project_id, technology)
    select new.id, trim(t)
    from unnest(new.tech_stack) as t
    where trim(t) <> ''
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger projects_sync_technologies
  after insert or update of tech_stack on public.projects
  for each row execute function private.sync_project_technologies();

create table public.project_milestones (
  id uuid primary key default private.uuid_generate_v7(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  target_date date,
  status text not null default 'PLANNED'
    check (status in ('PLANNED', 'IN_PROGRESS', 'COMPLETED')),
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index project_milestones_project_idx on public.project_milestones (project_id, sort_order);

create trigger project_milestones_set_updated_at
  before update on public.project_milestones
  for each row execute function public.set_updated_at();

create table public.project_bookmarks (
  user_id uuid not null references public.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index project_bookmarks_project_idx on public.project_bookmarks (project_id);

create table public.project_follows (
  user_id uuid not null references public.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index project_follows_project_idx on public.project_follows (project_id);

create table public.project_votes (
  user_id uuid not null references public.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index project_votes_project_idx on public.project_votes (project_id);

-- Maintain project interaction counters atomically
create or replace function private.maintain_project_counter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta integer := case when tg_op = 'INSERT' then 1 else -1 end;
  v_project_id uuid := coalesce(new.project_id, old.project_id);
begin
  if tg_table_name = 'project_votes' then
    update public.projects set votes_count = greatest(0, votes_count + v_delta) where id = v_project_id;
  elsif tg_table_name = 'project_follows' then
    update public.projects set followers_count = greatest(0, followers_count + v_delta) where id = v_project_id;
  elsif tg_table_name = 'project_bookmarks' then
    update public.projects set bookmarks_count = greatest(0, bookmarks_count + v_delta) where id = v_project_id;
  end if;
  return null;
end;
$$;

create trigger project_votes_counter
  after insert or delete on public.project_votes
  for each row execute function private.maintain_project_counter();

create trigger project_follows_counter
  after insert or delete on public.project_follows
  for each row execute function private.maintain_project_counter();

create trigger project_bookmarks_counter
  after insert or delete on public.project_bookmarks
  for each row execute function private.maintain_project_counter();

-- Enable RLS
alter table public.project_categories enable row level security;
alter table public.projects enable row level security;
alter table public.project_technologies enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_bookmarks enable row level security;
alter table public.project_follows enable row level security;
alter table public.project_votes enable row level security;

-- RLS Policies: project_categories
create policy project_categories_select_all
  on public.project_categories for select
  to anon, authenticated
  using (is_active = true or (select private.is_admin()));

create policy project_categories_admin_write
  on public.project_categories for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- RLS Policies: projects
create policy projects_select_visible
  on public.projects for select
  to anon, authenticated
  using (
    (deleted_at is null and visibility = 'PUBLIC' and moderation_status = 'APPROVED')
    or (deleted_at is null and visibility = 'UNLISTED' and moderation_status = 'APPROVED')
    or (select auth.uid()) = owner_id
    or (select private.is_moderator_or_admin())
  );

create policy projects_insert_owner
  on public.projects for insert
  to authenticated
  with check ((select auth.uid()) = owner_id and (select private.is_active_user()));

create policy projects_update_owner_or_staff
  on public.projects for update
  to authenticated
  using (
    ((select auth.uid()) = owner_id and (select private.is_active_user()))
    or (select private.is_moderator_or_admin())
  )
  with check (
    ((select auth.uid()) = owner_id and (select private.is_active_user()))
    or (select private.is_moderator_or_admin())
  );

create policy projects_delete_owner_or_admin
  on public.projects for delete
  to authenticated
  using ((select auth.uid()) = owner_id or (select private.is_admin()));

-- RLS Policies: project_technologies
create policy project_technologies_select_visible
  on public.project_technologies for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and ((p.deleted_at is null and p.visibility in ('PUBLIC', 'UNLISTED') and p.moderation_status = 'APPROVED')
          or p.owner_id = (select auth.uid())
          or (select private.is_moderator_or_admin()))
    )
  );

-- RLS Policies: project_milestones
create policy project_milestones_select_visible
  on public.project_milestones for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and ((p.deleted_at is null and p.visibility in ('PUBLIC', 'UNLISTED') and p.moderation_status = 'APPROVED')
          or p.owner_id = (select auth.uid())
          or (select private.is_moderator_or_admin()))
    )
  );

create policy project_milestones_write_owner
  on public.project_milestones for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and (p.owner_id = (select auth.uid()) or (select private.is_admin()))
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and (p.owner_id = (select auth.uid()) or (select private.is_admin()))
    )
  );

-- RLS Policies: project_bookmarks (private per-user)
create policy project_bookmarks_own
  on public.project_bookmarks for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

-- RLS Policies: project_follows
create policy project_follows_select_all
  on public.project_follows for select
  to anon, authenticated
  using (true);

create policy project_follows_own_write
  on public.project_follows for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy project_follows_own_delete
  on public.project_follows for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: project_votes
create policy project_votes_select_all
  on public.project_votes for select
  to anon, authenticated
  using (true);

create policy project_votes_own_write
  on public.project_votes for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy project_votes_own_delete
  on public.project_votes for delete
  to authenticated
  using ((select auth.uid()) = user_id);
