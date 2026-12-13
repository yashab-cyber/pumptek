-- Migration 6: Reputation Ledger, Achievements, Leaderboards, Reports, Moderation, Audit Logs & Storage

-- Reputation Ledger (append-only; system/trigger writes only)
create table public.reputation_events (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.users(id) on delete cascade,
  event_type text not null,
  rule_version text not null default 'v1',
  idempotency_key text not null unique,
  points integer not null,
  xp integer not null,
  source_type text not null,
  source_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  reversed_by_event_id uuid references public.reputation_events(id) on delete set null,
  created_at timestamptz not null default now()
);

create index reputation_events_user_idx on public.reputation_events (user_id, created_at desc);
create index reputation_events_type_idx on public.reputation_events (event_type, created_at desc);

create table public.reputation_scores (
  user_id uuid primary key references public.users(id) on delete cascade,
  total_reputation integer not null default 0,
  total_xp integer not null default 0,
  level integer not null default 1,
  weekly_points integer not null default 0,
  monthly_points integer not null default 0,
  updated_at timestamptz not null default now()
);

create index reputation_scores_total_idx on public.reputation_scores (total_reputation desc, total_xp desc);
create index reputation_scores_monthly_idx on public.reputation_scores (monthly_points desc);
create index reputation_scores_weekly_idx on public.reputation_scores (weekly_points desc);

create or replace function private.init_reputation_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.reputation_scores (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger users_init_reputation_score
  after insert on public.users
  for each row execute function private.init_reputation_score();

-- Backfill any existing public.users rows
insert into public.reputation_scores (user_id)
select id from public.users
on conflict (user_id) do nothing;

create table public.achievements (
  id uuid primary key default private.uuid_generate_v7(),
  slug text not null unique,
  name text not null,
  description text not null,
  badge_icon text not null,
  category text not null,
  rule_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

insert into public.achievements (slug, name, description, badge_icon, category) values
  ('first-project', 'Shipped Builder', 'Published your first verified technology project on PumpTek.', 'Code2', 'BUILDER'),
  ('collab-shipped', 'Trusted Partner', 'Completed a mutually approved PumpTek collaboration.', 'Handshake', 'COLLABORATION'),
  ('milestone-executor', 'Milestone Finisher', 'Completed a tracked collaboration milestone.', 'CheckCircle2', 'COLLABORATION'),
  ('community-voice', 'Community Contributor', 'Started constructive discussions in the PumpTek community.', 'MessageSquare', 'COMMUNITY'),
  ('verified-github', 'GitHub Verified', 'Connected and verified a GitHub developer account.', 'Github', 'TRUST')
on conflict (slug) do nothing;

create table public.user_achievements (
  user_id uuid not null references public.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  evidence jsonb not null default '{}'::jsonb,
  primary key (user_id, achievement_id)
);
create index user_achievements_achievement_idx on public.user_achievements (achievement_id);

create table public.leaderboard_snapshots (
  id uuid primary key default private.uuid_generate_v7(),
  period text not null check (period in ('WEEKLY', 'MONTHLY', 'ALL_TIME')),
  category text not null,
  snapshot_date date not null,
  rankings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (period, category, snapshot_date)
);

-- Reports, Moderation, Audit Logs, Announcements & Feature Flags
create table public.reports (
  id uuid primary key default private.uuid_generate_v7(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('PROJECT', 'USER', 'DISCUSSION', 'COMMENT', 'COLLABORATION', 'LAUNCH', 'MESSAGE')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'OPEN' check (status in ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED')),
  resolved_by uuid references public.users(id) on delete set null,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id);

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

create table public.moderation_actions (
  id uuid primary key default private.uuid_generate_v7(),
  actor_id uuid not null references public.users(id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  action text not null,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index moderation_actions_target_idx on public.moderation_actions (target_type, target_id, created_at desc);

create table public.audit_logs (
  id uuid primary key default private.uuid_generate_v7(),
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_state jsonb,
  after_state jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);

create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.feature_flags (key, enabled, description) values
  ('solana_wallet_verification', true, 'Enable nonce-based Solana wallet ownership verification.'),
  ('github_repo_verification', true, 'Enable GitHub repository ownership checks when credentials are configured.'),
  ('assisted_launch_directory', true, 'Enable creator-approved Pump.fun launch directory listings.'),
  ('ai_matchmaker', false, 'Future Milestone 8: intelligent partner matchmaking suggestions.'),
  ('public_api_v1', false, 'Future Milestone 8: versioned public developer API.')
on conflict (key) do nothing;

create table public.platform_announcements (
  id uuid primary key default private.uuid_generate_v7(),
  author_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  body text not null,
  severity text not null default 'INFO' check (severity in ('INFO', 'WARNING', 'RELEASE')),
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

-- Internal reputation helper with idempotency, daily rate caps, and achievement awarding
create or replace function private.award_achievement_if_missing(
  p_user_id uuid,
  p_slug text,
  p_evidence jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ach_id uuid;
begin
  select id into v_ach_id from public.achievements where slug = p_slug;
  if v_ach_id is null then
    return;
  end if;
  insert into public.user_achievements (user_id, achievement_id, evidence)
  values (p_user_id, v_ach_id, coalesce(p_evidence, '{}'::jsonb))
  on conflict (user_id, achievement_id) do nothing;
end;
$$;

create or replace function private.record_reputation_event(
  p_user_id uuid,
  p_event_type text,
  p_idempotency_key text,
  p_points integer,
  p_xp integer,
  p_source_type text,
  p_source_id uuid,
  p_metadata jsonb default '{}'::jsonb,
  p_daily_cap integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today_count integer;
  v_inserted_id uuid;
begin
  if p_user_id is null then
    return;
  end if;

  if p_daily_cap is not null then
    select count(*)
      into v_today_count
    from public.reputation_events
    where user_id = p_user_id
      and event_type = p_event_type
      and created_at >= date_trunc('day', now());
    if v_today_count >= p_daily_cap then
      return;
    end if;
  end if;

  insert into public.reputation_events (
    user_id, event_type, rule_version, idempotency_key, points, xp, source_type, source_id, metadata
  )
  values (
    p_user_id, p_event_type, 'v1', p_idempotency_key, p_points, p_xp, p_source_type, p_source_id, coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return;
  end if;

  insert into public.reputation_scores (user_id, total_reputation, total_xp, level, weekly_points, monthly_points)
  values (
    p_user_id,
    greatest(0, p_points),
    greatest(0, p_xp),
    floor(sqrt(greatest(0, p_xp) / 25.0))::integer + 1,
    greatest(0, p_points),
    greatest(0, p_points)
  )
  on conflict (user_id) do update
  set total_reputation = greatest(0, public.reputation_scores.total_reputation + p_points),
      total_xp = greatest(0, public.reputation_scores.total_xp + p_xp),
      level = floor(sqrt(greatest(0, public.reputation_scores.total_xp + p_xp) / 25.0))::integer + 1,
      weekly_points = greatest(0, public.reputation_scores.weekly_points + p_points),
      monthly_points = greatest(0, public.reputation_scores.monthly_points + p_points),
      updated_at = now();
end;
$$;

-- Trigger 1: Project publication awards +25 reputation once per project
create or replace function private.rep_on_project_publish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.visibility = 'PUBLIC' and new.deleted_at is null and new.moderation_status = 'APPROVED' then
    perform private.record_reputation_event(
      new.owner_id,
      'PROJECT_PUBLISHED',
      'project_published:' || new.id::text,
      25,
      25,
      'PROJECT',
      new.id,
      jsonb_build_object('project_name', new.name)
    );
    perform private.award_achievement_if_missing(
      new.owner_id,
      'first-project',
      jsonb_build_object('project_id', new.id)
    );
  end if;
  return new;
end;
$$;

create trigger projects_reputation_award
  after insert or update of visibility, deleted_at, moderation_status on public.projects
  for each row execute function private.rep_on_project_publish();

-- Trigger 2: Completed collaboration awards +50 reputation per required participant
create or replace function private.rep_on_collaboration_complete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_part record;
begin
  if new.status = 'COMPLETED' and old.status is distinct from 'COMPLETED' then
    for v_part in
      select user_id from public.collaboration_participants
      where collaboration_id = new.id and is_required_approver = true
    loop
      perform private.record_reputation_event(
        v_part.user_id,
        'COLLABORATION_COMPLETED',
        'collab_completed:' || new.id::text || ':' || v_part.user_id::text,
        50,
        50,
        'COLLABORATION',
        new.id,
        jsonb_build_object('title', new.title)
      );
      perform private.award_achievement_if_missing(
        v_part.user_id,
        'collab-shipped',
        jsonb_build_object('collaboration_id', new.id)
      );
    end loop;
  end if;
  return new;
end;
$$;

create trigger collaborations_reputation_award
  after update of status on public.collaborations
  for each row execute function private.rep_on_collaboration_complete();

-- Trigger 3: Completed collaboration milestone awards +15 reputation to milestone owner
create or replace function private.rep_on_collab_milestone_complete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'COMPLETED' and old.status is distinct from 'COMPLETED' and new.owner_user_id is not null then
    perform private.record_reputation_event(
      new.owner_user_id,
      'MILESTONE_COMPLETED',
      'collab_milestone:' || new.id::text,
      15,
      15,
      'COLLABORATION_MILESTONE',
      new.id,
      jsonb_build_object('title', new.title)
    );
    perform private.award_achievement_if_missing(
      new.owner_user_id,
      'milestone-executor',
      jsonb_build_object('milestone_id', new.id)
    );
  end if;
  return new;
end;
$$;

create trigger collab_milestones_reputation_award
  after update of status on public.collaboration_milestones
  for each row execute function private.rep_on_collab_milestone_complete();

-- Trigger 4: Community discussion & comment reputation (strictly capped daily)
create or replace function private.rep_on_discussion_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is null and new.moderation_status = 'APPROVED' then
    perform private.record_reputation_event(
      new.author_id,
      'DISCUSSION_PUBLISHED',
      'discussion:' || new.id::text,
      5,
      5,
      'DISCUSSION',
      new.id,
      jsonb_build_object('category', new.category),
      3
    );
    perform private.award_achievement_if_missing(
      new.author_id,
      'community-voice',
      jsonb_build_object('discussion_id', new.id)
    );
  end if;
  return new;
end;
$$;

create trigger discussions_reputation_award
  after insert on public.discussions
  for each row execute function private.rep_on_discussion_insert();

create or replace function private.rep_on_comment_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is null and new.moderation_status = 'APPROVED' then
    perform private.record_reputation_event(
      new.author_id,
      'COMMENT_PUBLISHED',
      'comment:' || new.id::text,
      2,
      2,
      'COMMENT',
      new.id,
      '{}'::jsonb,
      5
    );
  end if;
  return new;
end;
$$;

create trigger comments_reputation_award
  after insert on public.comments
  for each row execute function private.rep_on_comment_insert();

-- Admin-only RPC: rollback reputation event with audit trail
create or replace function public.admin_rollback_reputation_event(
  p_event_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_orig record;
  v_rollback_id uuid;
begin
  if v_admin_id is null or not private.is_admin() then
    raise exception 'Forbidden: administrator access required';
  end if;

  select * into v_orig from public.reputation_events where id = p_event_id for update;
  if v_orig.id is null then
    raise exception 'Reputation event not found';
  end if;
  if v_orig.reversed_by_event_id is not null then
    raise exception 'Reputation event already rolled back';
  end if;

  insert into public.reputation_events (
    user_id, event_type, rule_version, idempotency_key, points, xp, source_type, source_id, metadata
  )
  values (
    v_orig.user_id,
    'REPUTATION_ROLLBACK',
    'v1',
    'rollback:' || v_orig.id::text,
    -v_orig.points,
    -v_orig.xp,
    'REPUTATION_EVENT',
    v_orig.id,
    jsonb_build_object('reason', trim(p_reason), 'admin_id', v_admin_id)
  )
  returning id into v_rollback_id;

  update public.reputation_events
  set reversed_by_event_id = v_rollback_id
  where id = v_orig.id;

  update public.reputation_scores
  set total_reputation = greatest(0, total_reputation - v_orig.points),
      total_xp = greatest(0, total_xp - v_orig.xp),
      level = floor(sqrt(greatest(0, total_xp - v_orig.xp) / 25.0))::integer + 1,
      weekly_points = greatest(0, weekly_points - v_orig.points),
      monthly_points = greatest(0, monthly_points - v_orig.points),
      updated_at = now()
  where user_id = v_orig.user_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  values (
    v_admin_id,
    'reputation_rollback',
    'reputation_event',
    v_orig.id::text,
    jsonb_build_object('points', v_orig.points, 'xp', v_orig.xp),
    jsonb_build_object('rollback_event_id', v_rollback_id, 'reason', trim(p_reason))
  );

  return v_rollback_id;
end;
$$;

revoke all on function public.admin_rollback_reputation_event(uuid, text) from public, anon;
grant execute on function public.admin_rollback_reputation_event(uuid, text) to authenticated;

-- Enable RLS across all reputation, moderation & governance tables
alter table public.reputation_events enable row level security;
alter table public.reputation_scores enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.leaderboard_snapshots enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.feature_flags enable row level security;
alter table public.platform_announcements enable row level security;

-- RLS Policies: Reputation & Achievements (public read, zero direct user write)
create policy reputation_events_select_own_or_staff
  on public.reputation_events for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_moderator_or_admin()));

create policy reputation_scores_select_all
  on public.reputation_scores for select
  to anon, authenticated
  using (true);

create policy achievements_select_all
  on public.achievements for select
  to anon, authenticated
  using (true);

create policy user_achievements_select_all
  on public.user_achievements for select
  to anon, authenticated
  using (true);

create policy leaderboard_snapshots_select_all
  on public.leaderboard_snapshots for select
  to anon, authenticated
  using (true);

-- RLS Policies: Reports
create policy reports_select_own_or_staff
  on public.reports for select
  to authenticated
  using ((select auth.uid()) = reporter_id or (select private.is_moderator_or_admin()));

create policy reports_insert_auth
  on public.reports for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id and (select private.is_active_user()));

create policy reports_update_staff
  on public.reports for update
  to authenticated
  using ((select private.is_moderator_or_admin()))
  with check ((select private.is_moderator_or_admin()));

-- RLS Policies: Moderation Actions & Audit Logs (staff only)
create policy moderation_actions_select_staff
  on public.moderation_actions for select
  to authenticated
  using ((select private.is_moderator_or_admin()));

create policy moderation_actions_insert_staff
  on public.moderation_actions for insert
  to authenticated
  with check ((select auth.uid()) = actor_id and (select private.is_moderator_or_admin()));

create policy audit_logs_select_admin
  on public.audit_logs for select
  to authenticated
  using ((select private.is_admin()));

create policy audit_logs_insert_staff
  on public.audit_logs for insert
  to authenticated
  with check ((select auth.uid()) = actor_id and (select private.is_moderator_or_admin()));

-- RLS Policies: Feature Flags & Announcements
create policy feature_flags_select_all
  on public.feature_flags for select
  to anon, authenticated
  using (true);

create policy feature_flags_admin_write
  on public.feature_flags for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy platform_announcements_select_active
  on public.platform_announcements for select
  to anon, authenticated
  using (
    (is_active = true and starts_at <= now() and (ends_at is null or ends_at > now()))
    or (select private.is_moderator_or_admin())
  );

create policy platform_announcements_write_admin
  on public.platform_announcements for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Supabase Storage Buckets & RLS Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('project-media', 'project-media', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy pumptek_media_select_public
  on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('avatars', 'project-media'));

create policy pumptek_media_insert_own_folder
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('avatars', 'project-media')
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy pumptek_media_update_own_folder
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('avatars', 'project-media')
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id in ('avatars', 'project-media')
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy pumptek_media_delete_own_folder
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('avatars', 'project-media')
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
