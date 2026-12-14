-- Comprehensive user notifications across follows, project engagement,
-- comments & @mentions, reactions, collaboration activities/milestones,
-- project milestones, token launches, achievements, verification, and reports.

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

-- ============================================================================
-- Shared internal notification helpers (never callable directly by clients)
-- ============================================================================
create or replace function private.get_actor_display_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(u.display_name, u.username, 'Member')
  from public.users u
  where u.id = p_user_id;
$$;

revoke all on function private.get_actor_display_name(uuid) from public, anon, authenticated;

create or replace function private.notify_user(
  p_user_id uuid,
  p_actor_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_href text,
  p_metadata jsonb default '{}'::jsonb,
  p_check_block boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    return;
  end if;

  if p_actor_id is not null and p_user_id = p_actor_id then
    return;
  end if;

  if p_check_block and p_actor_id is not null and private.is_blocked_between(p_actor_id, p_user_id) then
    return;
  end if;

  insert into public.notifications (user_id, type, title, body, href, metadata)
  select
    u.id,
    p_type,
    left(coalesce(nullif(trim(p_title), ''), 'Notification'), 180),
    left(coalesce(nullif(trim(p_body), ''), ''), 400),
    p_href,
    coalesce(p_metadata, '{}'::jsonb)
  from public.users u
  where u.id = p_user_id
    and u.deleted_at is null
    and u.is_suspended = false;
end;
$$;

revoke all on function private.notify_user(uuid, uuid, text, text, text, text, jsonb, boolean) from public, anon, authenticated;

create or replace function private.notify_mentioned_users(
  p_text text,
  p_actor_id uuid,
  p_title text,
  p_body text,
  p_href text,
  p_metadata jsonb default '{}'::jsonb,
  p_exclude_ids uuid[] default array[]::uuid[]
)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usernames text[];
  v_target record;
  v_notified uuid[] := coalesce(p_exclude_ids, array[]::uuid[]);
begin
  if p_text is null or trim(p_text) = '' then
    return v_notified;
  end if;

  select array_agg(distinct lower(m[1]))
    into v_usernames
  from (
    select regexp_matches(p_text, '(?:^|[^a-zA-Z0-9_-])@([a-zA-Z0-9_-]{2,32})', 'g') as m
    limit 10
  ) matches;

  if v_usernames is null or array_length(v_usernames, 1) is null then
    return v_notified;
  end if;

  for v_target in
    select u.id
    from public.users u
    where lower(u.username) = any(v_usernames)
      and u.deleted_at is null
      and u.is_suspended = false
      and (p_actor_id is null or u.id <> p_actor_id)
      and not (u.id = any(v_notified))
    limit 5
  loop
    if p_actor_id is null or not private.is_blocked_between(p_actor_id, v_target.id) then
      perform private.notify_user(
        v_target.id,
        p_actor_id,
        'PROJECT_COMMENT',
        p_title,
        p_body,
        p_href,
        coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object('event', 'mention'),
        true
      );
      v_notified := array_append(v_notified, v_target.id);
    end if;
  end loop;

  return v_notified;
end;
$$;

revoke all on function private.notify_mentioned_users(text, uuid, text, text, text, jsonb, uuid[]) from public, anon, authenticated;

-- ============================================================================
-- Upgrade existing message & collaboration triggers cleanly in place
-- ============================================================================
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

  v_sender_name := private.get_actor_display_name(new.sender_id);

  for v_recipient in
    select cp.user_id, cp.is_muted
    from public.conversation_participants cp
    join public.users u on u.id = cp.user_id
    where cp.conversation_id = new.conversation_id
      and cp.user_id <> new.sender_id
      and u.deleted_at is null
      and u.is_suspended = false
  loop
    if not v_recipient.is_muted
       and not private.is_blocked_between(new.sender_id, v_recipient.user_id) then
      insert into public.notifications (user_id, type, title, body, href, metadata)
      values (
        v_recipient.user_id,
        'NEW_MESSAGE',
        format('New message from %s', v_sender_name),
        left(new.body, 140),
        format('/messages?c=%s', new.conversation_id),
        jsonb_build_object(
          'event', 'new_message',
          'conversation_id', new.conversation_id,
          'sender_id', new.sender_id
        )
      );
    end if;
  end loop;

  return new;
end;
$$;

create or replace function private.handle_collaboration_activity_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_notif_type text;
  v_collab_title text;
  v_actor_name text;
  v_title text;
  v_participant record;
begin
  if new.action_type = 'PROPOSAL_SUBMITTED' then
    v_notif_type := 'COLLABORATION_REQUEST';
  elsif new.action_type in ('AGREEMENT_MUTUALLY_APPROVED', 'AGREEMENT_PARTIAL_APPROVAL') then
    v_notif_type := 'PROPOSAL_APPROVED';
  elsif new.action_type in (
    'REVISION_PROPOSED',
    'STATUS_CHANGED',
    'VISIBILITY_UPDATED',
    'PUBLICATION_CONSENT_UPDATED'
  ) then
    v_notif_type := 'PROPOSAL_UPDATED';
  elsif new.action_type in ('MILESTONE_CREATED', 'MILESTONE_UPDATED', 'PROGRESS_UPDATE') then
    v_notif_type := 'MILESTONE_UPDATE';
  else
    v_notif_type := 'SYSTEM';
  end if;

  select title into v_collab_title from public.collaborations where id = new.collaboration_id;
  v_collab_title := coalesce(v_collab_title, 'Collaboration');
  v_actor_name := private.get_actor_display_name(new.actor_id);

  v_title := case
    when new.action_type = 'PROPOSAL_SUBMITTED' then
      format('New collaboration proposal from %s: %s', v_actor_name, v_collab_title)
    when new.action_type = 'AGREEMENT_MUTUALLY_APPROVED' then
      format('Agreement approved: %s', v_collab_title)
    when new.action_type = 'AGREEMENT_PARTIAL_APPROVAL' then
      format('%s approved terms on %s', v_actor_name, v_collab_title)
    when new.action_type = 'REVISION_PROPOSED' then
      format('%s proposed revisions on %s', v_actor_name, v_collab_title)
    when new.action_type in ('MILESTONE_CREATED', 'MILESTONE_UPDATED', 'PROGRESS_UPDATE') then
      format('Collaboration progress on %s', v_collab_title)
    else
      format('%s — %s', v_collab_title, v_actor_name)
  end;

  for v_participant in
    select cp.user_id
    from public.collaboration_participants cp
    join public.users u on u.id = cp.user_id
    where cp.collaboration_id = new.collaboration_id
      and cp.user_id <> new.actor_id
      and u.deleted_at is null
      and u.is_suspended = false
  loop
    insert into public.notifications (user_id, type, title, body, href, metadata)
    values (
      v_participant.user_id,
      v_notif_type,
      left(v_title, 180),
      left(new.summary, 400),
      format('/collaborations/%s', new.collaboration_id),
      coalesce(new.metadata, '{}'::jsonb) || jsonb_build_object(
        'event', 'collaboration_activity',
        'collaboration_id', new.collaboration_id,
        'action_type', new.action_type,
        'actor_id', new.actor_id
      )
    );
  end loop;

  return new;
end;
$$;

-- ============================================================================
-- User & project follows + upvotes
-- ============================================================================
create or replace function private.handle_user_follow_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_follower record;
  v_href text;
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
      when v_follower.username is not null then format('@%s is now following your PumpTek profile.', v_follower.username)
      else 'Someone started following your PumpTek profile.'
    end,
    v_href,
    jsonb_build_object('event', 'user_follow', 'follower_id', new.follower_id),
    true
  );

  return new;
end;
$$;

revoke all on function private.handle_user_follow_notify() from public, anon, authenticated;

create trigger follows_after_insert_notify
  after insert on public.follows
  for each row execute function private.handle_user_follow_notify();

create or replace function private.handle_project_follow_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project record;
  v_actor_name text;
begin
  select id, owner_id, name, slug, deleted_at
    into v_project
  from public.projects
  where id = new.project_id;

  if v_project.id is null or v_project.deleted_at is not null or v_project.owner_id = new.user_id then
    return new;
  end if;

  if exists (
    select 1
    from public.notifications n
    where n.user_id = v_project.owner_id
      and n.type = 'NEW_FOLLOWER'
      and n.metadata ->> 'event' = 'project_follow'
      and n.metadata ->> 'project_id' = new.project_id::text
      and n.metadata ->> 'actor_id' = new.user_id::text
      and n.created_at >= now() - interval '24 hours'
  ) then
    return new;
  end if;

  v_actor_name := private.get_actor_display_name(new.user_id);

  perform private.notify_user(
    v_project.owner_id,
    new.user_id,
    'NEW_FOLLOWER',
    format('%s followed %s', v_actor_name, v_project.name),
    'Your project gained a new follower.',
    format('/projects/%s', v_project.slug),
    jsonb_build_object('event', 'project_follow', 'project_id', new.project_id, 'actor_id', new.user_id),
    true
  );

  return new;
end;
$$;

revoke all on function private.handle_project_follow_notify() from public, anon, authenticated;

create trigger project_follows_after_insert_notify
  after insert on public.project_follows
  for each row execute function private.handle_project_follow_notify();

create or replace function private.handle_project_vote_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project record;
  v_actor_name text;
begin
  select id, owner_id, name, slug, deleted_at
    into v_project
  from public.projects
  where id = new.project_id;

  if v_project.id is null or v_project.deleted_at is not null or v_project.owner_id = new.user_id then
    return new;
  end if;

  if exists (
    select 1
    from public.notifications n
    where n.user_id = v_project.owner_id
      and n.type = 'SYSTEM'
      and n.metadata ->> 'event' = 'project_upvote'
      and n.metadata ->> 'project_id' = new.project_id::text
      and n.metadata ->> 'actor_id' = new.user_id::text
      and n.created_at >= now() - interval '24 hours'
  ) then
    return new;
  end if;

  v_actor_name := private.get_actor_display_name(new.user_id);

  perform private.notify_user(
    v_project.owner_id,
    new.user_id,
    'SYSTEM',
    format('%s upvoted %s', v_actor_name, v_project.name),
    'Your project received an upvote in the marketplace.',
    format('/projects/%s', v_project.slug),
    jsonb_build_object('event', 'project_upvote', 'project_id', new.project_id, 'actor_id', new.user_id),
    true
  );

  return new;
end;
$$;

revoke all on function private.handle_project_vote_notify() from public, anon, authenticated;

create trigger project_votes_after_insert_notify
  after insert on public.project_votes
  for each row execute function private.handle_project_vote_notify();

-- ============================================================================
-- Comments, replies, discussions & @mentions
-- ============================================================================
create or replace function private.handle_comment_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_name text;
  v_notified uuid[] := array[new.author_id];
  v_parent record;
  v_project record;
  v_discussion record;
  v_launch record;
  v_href text := '/notifications';
  v_snippet text := left(trim(new.body), 140);
begin
  if new.deleted_at is not null or new.moderation_status = 'REMOVED' then
    return new;
  end if;

  v_actor_name := private.get_actor_display_name(new.author_id);

  if new.project_id is not null then
    select id, owner_id, name, slug, deleted_at
      into v_project
    from public.projects
    where id = new.project_id;
    if v_project.slug is not null then
      v_href := format('/projects/%s', v_project.slug);
    end if;
  elsif new.discussion_id is not null then
    select id, author_id, title, deleted_at
      into v_discussion
    from public.discussions
    where id = new.discussion_id;
    if v_discussion.id is not null then
      v_href := format('/community/%s', v_discussion.id);
    end if;
  elsif new.launch_id is not null then
    select tl.id, tl.submitted_by, tl.creator_user_id, tl.token_name, p.owner_id as project_owner_id
      into v_launch
    from public.token_launches tl
    left join public.projects p on p.id = tl.project_id
    where tl.id = new.launch_id;
    if v_launch.id is not null then
      v_href := format('/launches/%s', v_launch.id);
    end if;
  end if;

  if new.parent_id is not null then
    select id, author_id
      into v_parent
    from public.comments
    where id = new.parent_id;

    if v_parent.author_id is not null and not (v_parent.author_id = any(v_notified)) then
      perform private.notify_user(
        v_parent.author_id,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s replied to your comment', v_actor_name),
        v_snippet,
        v_href,
        jsonb_build_object(
          'event', 'comment_reply',
          'comment_id', new.id,
          'parent_id', new.parent_id
        ),
        true
      );
      v_notified := array_append(v_notified, v_parent.author_id);
    end if;
  end if;

  if v_project.id is not null and v_project.deleted_at is null and not (v_project.owner_id = any(v_notified)) then
    perform private.notify_user(
      v_project.owner_id,
      new.author_id,
      'PROJECT_COMMENT',
      format('%s commented on %s', v_actor_name, v_project.name),
      v_snippet,
      v_href,
      jsonb_build_object('event', 'project_comment', 'comment_id', new.id, 'project_id', new.project_id),
      true
    );
    v_notified := array_append(v_notified, v_project.owner_id);
  end if;

  if v_discussion.id is not null and v_discussion.deleted_at is null and not (v_discussion.author_id = any(v_notified)) then
    perform private.notify_user(
      v_discussion.author_id,
      new.author_id,
      'PROJECT_COMMENT',
      format('%s commented on "%s"', v_actor_name, left(v_discussion.title, 60)),
      v_snippet,
      v_href,
      jsonb_build_object('event', 'discussion_comment', 'comment_id', new.id, 'discussion_id', new.discussion_id),
      true
    );
    v_notified := array_append(v_notified, v_discussion.author_id);
  end if;

  if v_launch.id is not null then
    if v_launch.submitted_by is not null and not (v_launch.submitted_by = any(v_notified)) then
      perform private.notify_user(
        v_launch.submitted_by,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s commented on launch %s', v_actor_name, v_launch.token_name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'launch_comment', 'comment_id', new.id, 'launch_id', new.launch_id),
        true
      );
      v_notified := array_append(v_notified, v_launch.submitted_by);
    end if;

    if v_launch.creator_user_id is not null and not (v_launch.creator_user_id = any(v_notified)) then
      perform private.notify_user(
        v_launch.creator_user_id,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s commented on launch %s', v_actor_name, v_launch.token_name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'launch_comment', 'comment_id', new.id, 'launch_id', new.launch_id),
        true
      );
      v_notified := array_append(v_notified, v_launch.creator_user_id);
    end if;

    if v_launch.project_owner_id is not null and not (v_launch.project_owner_id = any(v_notified)) then
      perform private.notify_user(
        v_launch.project_owner_id,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s commented on launch %s', v_actor_name, v_launch.token_name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'launch_comment', 'comment_id', new.id, 'launch_id', new.launch_id),
        true
      );
      v_notified := array_append(v_notified, v_launch.project_owner_id);
    end if;
  end if;

  perform private.notify_mentioned_users(
    new.body,
    new.author_id,
    format('%s mentioned you in a comment', v_actor_name),
    v_snippet,
    v_href,
    jsonb_build_object('comment_id', new.id),
    v_notified
  );

  return new;
end;
$$;

revoke all on function private.handle_comment_notify() from public, anon, authenticated;

create trigger comments_after_insert_notify
  after insert on public.comments
  for each row execute function private.handle_comment_notify();

create or replace function private.handle_discussion_insert_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_name text;
  v_notified uuid[] := array[new.author_id];
  v_project record;
  v_launch record;
  v_href text := format('/community/%s', new.id);
  v_snippet text := left(coalesce(nullif(trim(new.title), ''), trim(new.body)), 140);
begin
  if new.deleted_at is not null or new.moderation_status = 'REMOVED' then
    return new;
  end if;

  v_actor_name := private.get_actor_display_name(new.author_id);

  if new.project_id is not null then
    select id, owner_id, name, deleted_at
      into v_project
    from public.projects
    where id = new.project_id;

    if v_project.id is not null and v_project.deleted_at is null and not (v_project.owner_id = any(v_notified)) then
      perform private.notify_user(
        v_project.owner_id,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s started a discussion on %s', v_actor_name, v_project.name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'project_discussion', 'discussion_id', new.id, 'project_id', new.project_id),
        true
      );
      v_notified := array_append(v_notified, v_project.owner_id);
    end if;
  end if;

  if new.launch_id is not null then
    select tl.id, tl.submitted_by, tl.creator_user_id, tl.token_name
      into v_launch
    from public.token_launches tl
    where tl.id = new.launch_id;

    if v_launch.id is not null then
      if v_launch.submitted_by is not null and not (v_launch.submitted_by = any(v_notified)) then
        perform private.notify_user(
          v_launch.submitted_by,
          new.author_id,
          'PROJECT_COMMENT',
          format('%s started a discussion on launch %s', v_actor_name, v_launch.token_name),
          v_snippet,
          v_href,
          jsonb_build_object('event', 'launch_discussion', 'discussion_id', new.id, 'launch_id', new.launch_id),
          true
        );
        v_notified := array_append(v_notified, v_launch.submitted_by);
      end if;

      if v_launch.creator_user_id is not null and not (v_launch.creator_user_id = any(v_notified)) then
        perform private.notify_user(
          v_launch.creator_user_id,
          new.author_id,
          'PROJECT_COMMENT',
          format('%s started a discussion on launch %s', v_actor_name, v_launch.token_name),
          v_snippet,
          v_href,
          jsonb_build_object('event', 'launch_discussion', 'discussion_id', new.id, 'launch_id', new.launch_id),
          true
        );
        v_notified := array_append(v_notified, v_launch.creator_user_id);
      end if;
    end if;
  end if;

  perform private.notify_mentioned_users(
    new.body,
    new.author_id,
    format('%s mentioned you in "%s"', v_actor_name, left(new.title, 50)),
    left(trim(new.body), 140),
    v_href,
    jsonb_build_object('discussion_id', new.id),
    v_notified
  );

  return new;
end;
$$;

revoke all on function private.handle_discussion_insert_notify() from public, anon, authenticated;

create trigger discussions_after_insert_notify
  after insert on public.discussions
  for each row execute function private.handle_discussion_insert_notify();

-- ============================================================================
-- Reactions (deduplicated within 12 hours per target & reactor)
-- ============================================================================
create or replace function private.handle_reaction_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
  v_target_label text;
  v_href text;
  v_actor_name text;
  v_comment record;
  v_project record;
  v_discussion record;
begin
  if new.target_type = 'PROJECT' then
    select id, owner_id, name, slug, deleted_at
      into v_project
    from public.projects
    where id = new.target_id;
    if v_project.id is not null and v_project.deleted_at is null then
      v_recipient_id := v_project.owner_id;
      v_target_label := v_project.name;
      v_href := format('/projects/%s', v_project.slug);
    end if;
  elsif new.target_type = 'DISCUSSION' then
    select id, author_id, title, deleted_at
      into v_discussion
    from public.discussions
    where id = new.target_id;
    if v_discussion.id is not null and v_discussion.deleted_at is null then
      v_recipient_id := v_discussion.author_id;
      v_target_label := format('"%s"', left(v_discussion.title, 50));
      v_href := format('/community/%s', v_discussion.id);
    end if;
  elsif new.target_type = 'COMMENT' then
    select c.id, c.author_id, c.project_id, c.discussion_id, c.launch_id, c.deleted_at, p.slug as project_slug
      into v_comment
    from public.comments c
    left join public.projects p on p.id = c.project_id
    where c.id = new.target_id;
    if v_comment.id is not null and v_comment.deleted_at is null then
      v_recipient_id := v_comment.author_id;
      v_target_label := 'your comment';
      if v_comment.project_slug is not null then
        v_href := format('/projects/%s', v_comment.project_slug);
      elsif v_comment.discussion_id is not null then
        v_href := format('/community/%s', v_comment.discussion_id);
      elsif v_comment.launch_id is not null then
        v_href := format('/launches/%s', v_comment.launch_id);
      else
        v_href := '/community';
      end if;
    end if;
  end if;

  if v_recipient_id is null or v_recipient_id = new.user_id then
    return new;
  end if;

  if exists (
    select 1
    from public.notifications n
    where n.user_id = v_recipient_id
      and n.type = 'SYSTEM'
      and n.metadata ->> 'event' = 'reaction'
      and n.metadata ->> 'target_type' = new.target_type
      and n.metadata ->> 'target_id' = new.target_id::text
      and n.metadata ->> 'actor_id' = new.user_id::text
      and n.created_at >= now() - interval '12 hours'
  ) then
    return new;
  end if;

  v_actor_name := private.get_actor_display_name(new.user_id);

  perform private.notify_user(
    v_recipient_id,
    new.user_id,
    'SYSTEM',
    format('%s reacted %s to %s', v_actor_name, new.emoji, coalesce(v_target_label, 'your post')),
    'You received a new reaction.',
    v_href,
    jsonb_build_object(
      'event', 'reaction',
      'target_type', new.target_type,
      'target_id', new.target_id,
      'actor_id', new.user_id,
      'emoji', new.emoji
    ),
    true
  );

  return new;
end;
$$;

revoke all on function private.handle_reaction_notify() from public, anon, authenticated;

create trigger reactions_after_insert_notify
  after insert on public.reactions
  for each row execute function private.handle_reaction_notify();

-- ============================================================================
-- Project milestones -> notify project followers
-- ============================================================================
create or replace function private.handle_project_milestone_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project record;
  v_follower record;
  v_title text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.status not in ('IN_PROGRESS', 'COMPLETED') then
    return new;
  end if;

  select id, owner_id, name, slug, visibility, moderation_status, deleted_at
    into v_project
  from public.projects
  where id = new.project_id;

  if v_project.id is null
     or v_project.deleted_at is not null
     or v_project.visibility <> 'PUBLIC'
     or v_project.moderation_status = 'REMOVED' then
    return new;
  end if;

  v_title := case
    when new.status = 'COMPLETED' then format('%s completed a milestone', v_project.name)
    when tg_op = 'INSERT' then format('%s added a roadmap milestone', v_project.name)
    else format('%s updated a milestone', v_project.name)
  end;

  for v_follower in
    select pf.user_id
    from public.project_follows pf
    where pf.project_id = new.project_id
      and pf.user_id <> v_project.owner_id
  loop
    perform private.notify_user(
      v_follower.user_id,
      v_project.owner_id,
      'MILESTONE_UPDATE',
      v_title,
      format('%s (%s)', new.title, replace(new.status, '_', ' ')),
      format('/projects/%s', v_project.slug),
      jsonb_build_object(
        'event', 'project_milestone',
        'project_id', new.project_id,
        'milestone_id', new.id,
        'status', new.status
      ),
      true
    );
  end loop;

  return new;
end;
$$;

revoke all on function private.handle_project_milestone_notify() from public, anon, authenticated;

create trigger project_milestones_after_write_notify
  after insert or update of status on public.project_milestones
  for each row execute function private.handle_project_milestone_notify();

-- ============================================================================
-- Token launches -> notify project owner, creator, participants & followers
-- ============================================================================
create or replace function private.handle_token_launch_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := coalesce((select auth.uid()), new.submitted_by);
  v_actor_name text;
  v_project_owner uuid;
  v_project_name text;
  v_recipient uuid;
  v_notified uuid[] := array[]::uuid[];
  v_notif_type text := 'SYSTEM';
  v_title text;
  v_body text;
begin
  if new.deleted_at is not null then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.launch_status is not distinct from old.launch_status
     and new.agreement_confirmed is not distinct from old.agreement_confirmed then
    return new;
  end if;

  if v_actor_id is not null then
    v_notified := array[v_actor_id];
  end if;
  v_actor_name := private.get_actor_display_name(v_actor_id);

  select owner_id, name
    into v_project_owner, v_project_name
  from public.projects
  where id = new.project_id;

  if new.agreement_confirmed = true
     and (tg_op = 'INSERT' or coalesce(old.agreement_confirmed, false) = false) then
    v_notif_type := 'PROPOSAL_APPROVED';
    v_title := format('Launch approved: %s ($%s)', new.token_name, new.token_symbol);
    v_body := format('%s confirmed launch readiness for %s.', v_actor_name, coalesce(v_project_name, new.token_name));
  elsif tg_op = 'INSERT' then
    v_title := format('New launch record: %s ($%s)', new.token_name, new.token_symbol);
    v_body := format('%s linked an assisted launch to %s.', v_actor_name, coalesce(v_project_name, 'your project'));
  else
    v_title := format('Launch status updated: %s ($%s)', new.token_name, new.token_symbol);
    v_body := format('Status changed to %s.', replace(new.launch_status, '_', ' '));
  end if;

  -- Direct stakeholders: project owner, submitter, creator, collaboration participants
  for v_recipient in
    select distinct uid
    from (
      select v_project_owner as uid
      union all
      select new.submitted_by
      union all
      select new.creator_user_id
      union all
      select cp.user_id
      from public.collaboration_participants cp
      where new.collaboration_id is not null
        and cp.collaboration_id = new.collaboration_id
    ) targets
    where uid is not null
  loop
    if not (v_recipient = any(v_notified)) then
      perform private.notify_user(
        v_recipient,
        v_actor_id,
        v_notif_type,
        v_title,
        v_body,
        format('/launches/%s', new.id),
        jsonb_build_object(
          'event', 'token_launch',
          'launch_id', new.id,
          'project_id', new.project_id,
          'launch_status', new.launch_status
        ),
        false
      );
      v_notified := array_append(v_notified, v_recipient);
    end if;
  end loop;

  -- Also notify project followers when a confirmed public launch goes LAUNCHED or GRADUATED
  if new.is_public = true
     and new.agreement_confirmed = true
     and new.launch_status in ('LAUNCHED', 'GRADUATED')
     and (tg_op = 'INSERT' or old.launch_status is distinct from new.launch_status) then
    for v_recipient in
      select pf.user_id
      from public.project_follows pf
      where pf.project_id = new.project_id
    loop
      if not (v_recipient = any(v_notified)) then
        perform private.notify_user(
          v_recipient,
          v_actor_id,
          'SYSTEM',
          format('%s announced launch: %s ($%s)', coalesce(v_project_name, 'Project'), new.token_name, new.token_symbol),
          format('Launch status is now %s.', replace(new.launch_status, '_', ' ')),
          format('/launches/%s', new.id),
          jsonb_build_object(
            'event', 'followed_project_launch',
            'launch_id', new.id,
            'project_id', new.project_id,
            'launch_status', new.launch_status
          ),
          true
        );
        v_notified := array_append(v_notified, v_recipient);
      end if;
    end loop;
  end if;

  return new;
end;
$$;

revoke all on function private.handle_token_launch_notify() from public, anon, authenticated;

create trigger token_launches_after_write_notify
  after insert or update of launch_status, agreement_confirmed on public.token_launches
  for each row execute function private.handle_token_launch_notify();

-- ============================================================================
-- Achievements unlocked
-- ============================================================================
create or replace function private.handle_user_achievement_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ach record;
begin
  select name, description, slug
    into v_ach
  from public.achievements
  where id = new.achievement_id;

  perform private.notify_user(
    new.user_id,
    null,
    'SYSTEM',
    format('Achievement unlocked: %s', coalesce(v_ach.name, 'Platform badge')),
    coalesce(v_ach.description, 'You earned a new PumpTek contribution badge.'),
    '/dashboard',
    jsonb_build_object(
      'event', 'achievement_unlocked',
      'achievement_id', new.achievement_id,
      'slug', v_ach.slug
    ),
    false
  );

  return new;
end;
$$;

revoke all on function private.handle_user_achievement_notify() from public, anon, authenticated;

create trigger user_achievements_after_insert_notify
  after insert on public.user_achievements
  for each row execute function private.handle_user_achievement_notify();

-- ============================================================================
-- Profile verification, role updates, featured projects & report resolution
-- ============================================================================
create or replace function private.handle_user_admin_status_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_href text := coalesce(nullif('/u/' || new.username, '/u/'), '/dashboard');
begin
  if new.is_verified = true and coalesce(old.is_verified, false) = false then
    perform private.notify_user(
      new.id,
      null,
      'SYSTEM',
      'Profile verified',
      'Your PumpTek profile verification badge is now active.',
      v_profile_href,
      jsonb_build_object('event', 'profile_verified'),
      false
    );
  end if;

  if new.primary_role is distinct from old.primary_role then
    perform private.notify_user(
      new.id,
      null,
      'SYSTEM',
      format('Account role updated to %s', new.primary_role),
      'Your primary PumpTek account role has been updated.',
      '/dashboard',
      jsonb_build_object('event', 'role_updated', 'role', new.primary_role),
      false
    );
  end if;

  if new.is_suspended = false and old.is_suspended = true then
    perform private.notify_user(
      new.id,
      null,
      'SYSTEM',
      'Account restriction lifted',
      'Your PumpTek account suspension has been lifted.',
      '/dashboard',
      jsonb_build_object('event', 'suspension_lifted'),
      false
    );
  end if;

  return new;
end;
$$;

revoke all on function private.handle_user_admin_status_notify() from public, anon, authenticated;

create trigger users_after_admin_update_notify
  after update of is_verified, is_suspended, primary_role on public.users
  for each row execute function private.handle_user_admin_status_notify();

create or replace function private.handle_project_moderation_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
begin
  if new.deleted_at is not null then
    return new;
  end if;

  if new.is_featured = true and coalesce(old.is_featured, false) = false then
    perform private.notify_user(
      new.owner_id,
      v_actor_id,
      'SYSTEM',
      format('%s is now featured!', new.name),
      'An administrator featured your project on PumpTek Discovery.',
      format('/projects/%s', new.slug),
      jsonb_build_object('event', 'project_featured', 'project_id', new.id),
      false
    );
  end if;

  if new.moderation_status is distinct from old.moderation_status then
    perform private.notify_user(
      new.owner_id,
      v_actor_id,
      'SYSTEM',
      format('Moderation update for %s', new.name),
      format('Your project moderation status is now %s.', lower(new.moderation_status)),
      case
        when new.moderation_status = 'REMOVED' then '/dashboard'
        else format('/projects/%s', new.slug)
      end,
      jsonb_build_object(
        'event', 'project_moderation',
        'project_id', new.id,
        'moderation_status', new.moderation_status
      ),
      false
    );
  end if;

  return new;
end;
$$;

revoke all on function private.handle_project_moderation_notify() from public, anon, authenticated;

create trigger projects_after_moderation_update_notify
  after update of is_featured, moderation_status on public.projects
  for each row execute function private.handle_project_moderation_notify();

create or replace function private.handle_report_resolution_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('RESOLVED', 'DISMISSED') and new.status is distinct from old.status then
    perform private.notify_user(
      new.reporter_id,
      new.resolved_by,
      'SYSTEM',
      format('Report %s', lower(new.status)),
      coalesce(
        nullif(trim(new.resolution_note), ''),
        format('Your %s report has been %s by moderation.', lower(new.target_type), lower(new.status))
      ),
      '/notifications',
      jsonb_build_object('event', 'report_resolved', 'report_id', new.id, 'status', new.status),
      false
    );
  end if;

  return new;
end;
$$;

revoke all on function private.handle_report_resolution_notify() from public, anon, authenticated;

create trigger reports_after_resolution_notify
  after update of status on public.reports
  for each row execute function private.handle_report_resolution_notify();
