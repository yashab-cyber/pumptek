-- Fix unassigned PL/pgSQL record variables in private.handle_comment_notify()
-- by guarding each target branch explicitly with scalar state instead of accessing
-- conditionally assigned record fields.

create or replace function private.handle_comment_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_name text;
  v_notified uuid[] := array[new.author_id];
  v_parent_author_id uuid;
  v_project_owner_id uuid;
  v_project_name text;
  v_project_slug text;
  v_project_deleted_at timestamptz;
  v_discussion_author_id uuid;
  v_discussion_title text;
  v_discussion_deleted_at timestamptz;
  v_launch_submitted_by uuid;
  v_launch_creator_user_id uuid;
  v_launch_token_name text;
  v_launch_project_owner_id uuid;
  v_href text := '/notifications';
  v_snippet text := left(trim(new.body), 140);
begin
  if new.deleted_at is not null or new.moderation_status = 'REMOVED' then
    return new;
  end if;

  v_actor_name := private.get_actor_display_name(new.author_id);

  if new.project_id is not null then
    select owner_id, name, slug, deleted_at
      into v_project_owner_id, v_project_name, v_project_slug, v_project_deleted_at
    from public.projects
    where id = new.project_id;
    if v_project_slug is not null then
      v_href := format('/projects/%s', v_project_slug);
    end if;
  elsif new.discussion_id is not null then
    select author_id, title, deleted_at
      into v_discussion_author_id, v_discussion_title, v_discussion_deleted_at
    from public.discussions
    where id = new.discussion_id;
    if v_discussion_author_id is not null then
      v_href := format('/community/%s', new.discussion_id);
    end if;
  elsif new.launch_id is not null then
    select tl.submitted_by, tl.creator_user_id, tl.token_name, p.owner_id
      into v_launch_submitted_by, v_launch_creator_user_id, v_launch_token_name, v_launch_project_owner_id
    from public.token_launches tl
    left join public.projects p on p.id = tl.project_id
    where tl.id = new.launch_id;
    if v_launch_token_name is not null then
      v_href := format('/launches/%s', new.launch_id);
    end if;
  end if;

  if new.parent_id is not null then
    select author_id
      into v_parent_author_id
    from public.comments
    where id = new.parent_id;

    if v_parent_author_id is not null and not (v_parent_author_id = any(v_notified)) then
      perform private.notify_user(
        v_parent_author_id,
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
      v_notified := array_append(v_notified, v_parent_author_id);
    end if;
  end if;

  if new.project_id is not null
     and v_project_owner_id is not null
     and v_project_deleted_at is null
     and not (v_project_owner_id = any(v_notified)) then
    perform private.notify_user(
      v_project_owner_id,
      new.author_id,
      'PROJECT_COMMENT',
      format('%s commented on %s', v_actor_name, v_project_name),
      v_snippet,
      v_href,
      jsonb_build_object('event', 'project_comment', 'comment_id', new.id, 'project_id', new.project_id),
      true
    );
    v_notified := array_append(v_notified, v_project_owner_id);
  end if;

  if new.discussion_id is not null
     and v_discussion_author_id is not null
     and v_discussion_deleted_at is null
     and not (v_discussion_author_id = any(v_notified)) then
    perform private.notify_user(
      v_discussion_author_id,
      new.author_id,
      'PROJECT_COMMENT',
      format('%s commented on "%s"', v_actor_name, left(v_discussion_title, 60)),
      v_snippet,
      v_href,
      jsonb_build_object('event', 'discussion_comment', 'comment_id', new.id, 'discussion_id', new.discussion_id),
      true
    );
    v_notified := array_append(v_notified, v_discussion_author_id);
  end if;

  if new.launch_id is not null and v_launch_token_name is not null then
    if v_launch_submitted_by is not null and not (v_launch_submitted_by = any(v_notified)) then
      perform private.notify_user(
        v_launch_submitted_by,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s commented on launch %s', v_actor_name, v_launch_token_name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'launch_comment', 'comment_id', new.id, 'launch_id', new.launch_id),
        true
      );
      v_notified := array_append(v_notified, v_launch_submitted_by);
    end if;

    if v_launch_creator_user_id is not null and not (v_launch_creator_user_id = any(v_notified)) then
      perform private.notify_user(
        v_launch_creator_user_id,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s commented on launch %s', v_actor_name, v_launch_token_name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'launch_comment', 'comment_id', new.id, 'launch_id', new.launch_id),
        true
      );
      v_notified := array_append(v_notified, v_launch_creator_user_id);
    end if;

    if v_launch_project_owner_id is not null and not (v_launch_project_owner_id = any(v_notified)) then
      perform private.notify_user(
        v_launch_project_owner_id,
        new.author_id,
        'PROJECT_COMMENT',
        format('%s commented on launch %s', v_actor_name, v_launch_token_name),
        v_snippet,
        v_href,
        jsonb_build_object('event', 'launch_comment', 'comment_id', new.id, 'launch_id', new.launch_id),
        true
      );
      v_notified := array_append(v_notified, v_launch_project_owner_id);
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
