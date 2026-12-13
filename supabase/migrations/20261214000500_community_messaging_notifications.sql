-- Migration 5: Community Discussions, Polls, Comments, Reactions, Follows, Blocking, Messaging & Realtime Notifications

create table public.discussions (
  id uuid primary key default private.uuid_generate_v7(),
  author_id uuid not null references public.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  launch_id uuid references public.token_launches(id) on delete set null,
  category text not null default 'GENERAL'
    check (category in ('GENERAL', 'PROJECT', 'DEVELOPER', 'PUMP_FUN', 'ANNOUNCEMENT', 'QUESTION', 'POLL')),
  title text not null,
  body text not null,
  poll_options jsonb,
  is_pinned boolean not null default false,
  is_locked boolean not null default false,
  moderation_status text not null default 'APPROVED'
    check (moderation_status in ('APPROVED', 'FLAGGED', 'REMOVED')),
  comments_count integer not null default 0,
  reactions_count integer not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint discussions_title_len check (char_length(title) between 4 and 180),
  constraint discussions_body_len check (char_length(body) between 10 and 15000)
);

create index discussions_author_idx on public.discussions (author_id);
create index discussions_project_idx on public.discussions (project_id) where project_id is not null;
create index discussions_feed_idx
  on public.discussions (category, is_pinned desc, created_at desc)
  where deleted_at is null and moderation_status = 'APPROVED';
create index discussions_search_gin on public.discussions using gin (search_vector);

create or replace function private.update_discussion_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.body, '')), 'B');
  return new;
end;
$$;

create trigger discussions_search_vector
  before insert or update on public.discussions
  for each row execute function private.update_discussion_search_vector();

create trigger discussions_set_updated_at
  before update on public.discussions
  for each row execute function public.set_updated_at();

create or replace function private.guard_discussion_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') or (select auth.uid()) is null then
    return new;
  end if;
  if private.is_moderator_or_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.category = 'ANNOUNCEMENT' then
      raise exception 'Only moderators or administrators may post announcements';
    end if;
    new.is_pinned := false;
    new.is_locked := false;
    new.moderation_status := 'APPROVED';
    new.comments_count := 0;
    new.reactions_count := 0;
    return new;
  end if;
  new.is_pinned := old.is_pinned;
  new.is_locked := old.is_locked;
  new.moderation_status := old.moderation_status;
  new.comments_count := old.comments_count;
  new.reactions_count := old.reactions_count;
  return new;
end;
$$;

create trigger discussions_guard_privileged
  before insert or update on public.discussions
  for each row execute function private.guard_discussion_privileged_columns();

create table public.poll_votes (
  discussion_id uuid not null references public.discussions(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  option_id text not null,
  created_at timestamptz not null default now(),
  primary key (discussion_id, user_id)
);
create index poll_votes_user_idx on public.poll_votes (user_id);

create table public.comments (
  id uuid primary key default private.uuid_generate_v7(),
  author_id uuid not null references public.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  discussion_id uuid references public.discussions(id) on delete cascade,
  launch_id uuid references public.token_launches(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null,
  moderation_status text not null default 'APPROVED'
    check (moderation_status in ('APPROVED', 'FLAGGED', 'REMOVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint comments_target_present check (
    project_id is not null or discussion_id is not null or launch_id is not null
  ),
  constraint comments_body_len check (char_length(body) between 1 and 4000)
);

create index comments_project_idx on public.comments (project_id, created_at desc) where project_id is not null;
create index comments_discussion_idx on public.comments (discussion_id, created_at asc) where discussion_id is not null;
create index comments_launch_idx on public.comments (launch_id, created_at desc) where launch_id is not null;
create index comments_parent_idx on public.comments (parent_id) where parent_id is not null;

create trigger comments_set_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

create or replace function private.maintain_comment_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta integer;
  v_project_id uuid;
  v_discussion_id uuid;
begin
  if tg_op = 'INSERT' then
    if new.deleted_at is null and new.moderation_status = 'APPROVED' then
      v_delta := 1;
    else
      return null;
    end if;
    v_project_id := new.project_id;
    v_discussion_id := new.discussion_id;
  elsif tg_op = 'DELETE' then
    if old.deleted_at is null and old.moderation_status = 'APPROVED' then
      v_delta := -1;
    else
      return null;
    end if;
    v_project_id := old.project_id;
    v_discussion_id := old.discussion_id;
  elsif tg_op = 'UPDATE' then
    v_project_id := new.project_id;
    v_discussion_id := new.discussion_id;
    if (old.deleted_at is null and old.moderation_status = 'APPROVED')
       and not (new.deleted_at is null and new.moderation_status = 'APPROVED') then
      v_delta := -1;
    elsif not (old.deleted_at is null and old.moderation_status = 'APPROVED')
          and (new.deleted_at is null and new.moderation_status = 'APPROVED') then
      v_delta := 1;
    else
      return null;
    end if;
  end if;

  if v_project_id is not null then
    update public.projects set comments_count = greatest(0, comments_count + v_delta) where id = v_project_id;
  end if;
  if v_discussion_id is not null then
    update public.discussions set comments_count = greatest(0, comments_count + v_delta) where id = v_discussion_id;
  end if;
  return null;
end;
$$;

create trigger comments_maintain_counts
  after insert or update or delete on public.comments
  for each row execute function private.maintain_comment_counts();

create table public.reactions (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('PROJECT', 'DISCUSSION', 'COMMENT')),
  target_id uuid not null,
  emoji text not null check (emoji in ('THUMBS_UP', 'ROCKET', 'FIRE', 'HEART', 'EYES')),
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id, emoji)
);

create index reactions_target_idx on public.reactions (target_type, target_id);

create table public.discussion_bookmarks (
  user_id uuid not null references public.users(id) on delete cascade,
  discussion_id uuid not null references public.discussions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, discussion_id)
);

create table public.follows (
  follower_id uuid not null references public.users(id) on delete cascade,
  following_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

create table public.user_blocks (
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

create or replace function private.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = p_a and blocked_id = p_b)
       or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

-- Direct Messaging
create table public.conversations (
  id uuid primary key default private.uuid_generate_v7(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index conversations_last_message_idx on public.conversations (last_message_at desc);

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  is_muted boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_participants_user_idx on public.conversation_participants (user_id);

create table public.messages (
  id uuid primary key default private.uuid_generate_v7(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint messages_body_len check (char_length(body) between 1 and 4000)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id);

create or replace function private.is_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = p_conversation_id
      and cp.user_id = (select auth.uid())
  );
$$;

create or replace function private.can_send_in_conversation(p_conversation_id uuid, p_sender_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = p_conversation_id
      and cp.user_id = p_sender_id
  )
  and not exists (
    select 1
    from public.conversation_participants other
    where other.conversation_id = p_conversation_id
      and other.user_id <> p_sender_id
      and private.is_blocked_between(p_sender_id, other.user_id)
  );
$$;

revoke all on function private.is_blocked_between(uuid, uuid) from public, anon;
revoke all on function private.is_conversation_participant(uuid) from public, anon;
revoke all on function private.can_send_in_conversation(uuid, uuid) from public, anon;
grant execute on function private.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function private.is_conversation_participant(uuid) to authenticated;
grant execute on function private.can_send_in_conversation(uuid, uuid) to authenticated;

-- Notifications
create table public.notifications (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null check (type in (
    'COLLABORATION_REQUEST',
    'PROPOSAL_UPDATED',
    'PROPOSAL_APPROVED',
    'NEW_MESSAGE',
    'PROJECT_COMMENT',
    'NEW_FOLLOWER',
    'MILESTONE_UPDATE',
    'ANNOUNCEMENT',
    'SYSTEM'
  )),
  title text not null,
  body text not null,
  href text,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_unread_idx on public.notifications (user_id, read_at, created_at desc);

-- Atomic RPC: get or create 1:1 conversation
create or replace function public.get_or_create_direct_conversation(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_conv_id uuid;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication required';
  end if;
  if p_other_user_id = v_uid then
    raise exception 'Cannot message yourself';
  end if;
  if not exists (
    select 1 from public.users where id = p_other_user_id and deleted_at is null and is_suspended = false
  ) then
    raise exception 'Recipient account is unavailable';
  end if;
  if private.is_blocked_between(v_uid, p_other_user_id) then
    raise exception 'Messaging unavailable between these users';
  end if;

  select cp1.conversation_id
    into v_conv_id
  from public.conversation_participants cp1
  join public.conversation_participants cp2
    on cp1.conversation_id = cp2.conversation_id
  where cp1.user_id = v_uid
    and cp2.user_id = p_other_user_id
    and (
      select count(*) from public.conversation_participants cp3
      where cp3.conversation_id = cp1.conversation_id
    ) = 2
  limit 1;

  if v_conv_id is not null then
    return v_conv_id;
  end if;

  insert into public.conversations default values returning id into v_conv_id;
  insert into public.conversation_participants (conversation_id, user_id)
  values (v_conv_id, v_uid), (v_conv_id, p_other_user_id);

  return v_conv_id;
end;
$$;

revoke all on function public.get_or_create_direct_conversation(uuid) from public, anon;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;

-- Message post-insert trigger: update conversation timestamp & notify recipient
create or replace function private.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender_name text;
  v_recipient record;
begin
  update public.conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;

  update public.conversation_participants
  set last_read_at = new.created_at
  where conversation_id = new.conversation_id and user_id = new.sender_id;

  select coalesce(display_name, username, 'Member') into v_sender_name
  from public.users where id = new.sender_id;

  for v_recipient in
    select user_id, is_muted
    from public.conversation_participants
    where conversation_id = new.conversation_id and user_id <> new.sender_id
  loop
    if not v_recipient.is_muted then
      insert into public.notifications (user_id, type, title, body, href, metadata)
      values (
        v_recipient.user_id,
        'NEW_MESSAGE',
        format('New message from %s', v_sender_name),
        left(new.body, 140),
        format('/messages?c=%s', new.conversation_id),
        jsonb_build_object('conversation_id', new.conversation_id, 'sender_id', new.sender_id)
      );
    end if;
  end loop;

  return new;
end;
$$;

create trigger messages_after_insert
  after insert on public.messages
  for each row execute function private.handle_new_message();

-- Collaboration activity notification trigger
create or replace function private.handle_collaboration_activity_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_notif_type text;
  v_collab_title text;
  v_participant record;
begin
  if new.action_type = 'PROPOSAL_SUBMITTED' then
    v_notif_type := 'COLLABORATION_REQUEST';
  elsif new.action_type in ('AGREEMENT_MUTUALLY_APPROVED', 'AGREEMENT_PARTIAL_APPROVAL') then
    v_notif_type := 'PROPOSAL_APPROVED';
  elsif new.action_type in ('REVISION_PROPOSED', 'STATUS_CHANGED') then
    v_notif_type := 'PROPOSAL_UPDATED';
  else
    return new;
  end if;

  select title into v_collab_title from public.collaborations where id = new.collaboration_id;

  for v_participant in
    select user_id from public.collaboration_participants
    where collaboration_id = new.collaboration_id and user_id <> new.actor_id
  loop
    insert into public.notifications (user_id, type, title, body, href, metadata)
    values (
      v_participant.user_id,
      v_notif_type,
      coalesce(v_collab_title, 'Collaboration update'),
      new.summary,
      format('/collaborations/%s', new.collaboration_id),
      jsonb_build_object('collaboration_id', new.collaboration_id, 'action_type', new.action_type)
    );
  end loop;
  return new;
end;
$$;

create trigger collaboration_activities_notify
  after insert on public.collaboration_activities
  for each row execute function private.handle_collaboration_activity_notify();

-- Enable RLS on all community, messaging & notification tables
alter table public.discussions enable row level security;
alter table public.poll_votes enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.discussion_bookmarks enable row level security;
alter table public.follows enable row level security;
alter table public.user_blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

-- RLS Policies: discussions
create policy discussions_select_visible
  on public.discussions for select
  to anon, authenticated
  using (
    (deleted_at is null and moderation_status = 'APPROVED')
    or (select auth.uid()) = author_id
    or (select private.is_moderator_or_admin())
  );

create policy discussions_insert_auth
  on public.discussions for insert
  to authenticated
  with check ((select auth.uid()) = author_id and (select private.is_active_user()));

create policy discussions_update_owner_or_staff
  on public.discussions for update
  to authenticated
  using ((select auth.uid()) = author_id or (select private.is_moderator_or_admin()))
  with check ((select auth.uid()) = author_id or (select private.is_moderator_or_admin()));

-- RLS Policies: poll_votes
create policy poll_votes_select_all
  on public.poll_votes for select
  to anon, authenticated
  using (true);

create policy poll_votes_insert_own
  on public.poll_votes for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

-- RLS Policies: comments
create policy comments_select_visible
  on public.comments for select
  to anon, authenticated
  using (
    (deleted_at is null and moderation_status = 'APPROVED')
    or (select auth.uid()) = author_id
    or (select private.is_moderator_or_admin())
  );

create policy comments_insert_auth
  on public.comments for insert
  to authenticated
  with check ((select auth.uid()) = author_id and (select private.is_active_user()));

create policy comments_update_owner_or_staff
  on public.comments for update
  to authenticated
  using ((select auth.uid()) = author_id or (select private.is_moderator_or_admin()))
  with check ((select auth.uid()) = author_id or (select private.is_moderator_or_admin()));

-- RLS Policies: reactions
create policy reactions_select_all
  on public.reactions for select
  to anon, authenticated
  using (true);

create policy reactions_own_insert
  on public.reactions for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy reactions_own_delete
  on public.reactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: discussion_bookmarks
create policy discussion_bookmarks_own
  on public.discussion_bookmarks for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

-- RLS Policies: follows
create policy follows_select_all
  on public.follows for select
  to anon, authenticated
  using (true);

create policy follows_own_insert
  on public.follows for insert
  to authenticated
  with check ((select auth.uid()) = follower_id and (select private.is_active_user()));

create policy follows_own_delete
  on public.follows for delete
  to authenticated
  using ((select auth.uid()) = follower_id);

-- RLS Policies: user_blocks (strictly private to blocker)
create policy user_blocks_own
  on public.user_blocks for all
  to authenticated
  using ((select auth.uid()) = blocker_id)
  with check ((select auth.uid()) = blocker_id);

-- RLS Policies: conversations & participants & messages
create policy conversations_select_participant
  on public.conversations for select
  to authenticated
  using ((select private.is_conversation_participant(id)));

create policy conversation_participants_select_participant
  on public.conversation_participants for select
  to authenticated
  using ((select private.is_conversation_participant(conversation_id)));

create policy conversation_participants_update_self
  on public.conversation_participants for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy messages_select_participant
  on public.messages for select
  to authenticated
  using ((select private.is_conversation_participant(conversation_id)));

create policy messages_insert_participant
  on public.messages for insert
  to authenticated
  with check (
    (select auth.uid()) = sender_id
    and (select private.is_active_user())
    and (select private.can_send_in_conversation(conversation_id, sender_id))
  );

create policy messages_update_sender
  on public.messages for update
  to authenticated
  using ((select auth.uid()) = sender_id)
  with check ((select auth.uid()) = sender_id);

-- RLS Policies: notifications (private to user)
create policy notifications_select_own
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy notifications_update_own
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Enable Supabase Realtime publications for live messaging, notifications & collab timelines
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.collaboration_activities;
