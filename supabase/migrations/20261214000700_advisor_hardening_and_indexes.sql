-- Migration 7: Security & Performance Advisor Hardening (Additive)
-- 1. Revoke direct execution of trigger function public.handle_new_user() from anon/authenticated
-- 2. Add covering indexes for all 13 remaining foreign keys
-- 3. Add SECURITY INVOKER admin governance helpers that enforce RLS & audit logging

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Covering indexes for foreign keys
create index if not exists agreement_versions_author_idx on public.agreement_versions (author_id);
create index if not exists collaboration_activities_actor_idx on public.collaboration_activities (actor_id);
create index if not exists collaboration_milestones_owner_idx on public.collaboration_milestones (owner_user_id) where owner_user_id is not null;
create index if not exists collaboration_proposals_proposer_idx on public.collaboration_proposals (proposer_id);
create index if not exists collaborations_approved_version_idx on public.collaborations (approved_version_id) where approved_version_id is not null;
create index if not exists comments_author_idx on public.comments (author_id);
create index if not exists discussion_bookmarks_discussion_idx on public.discussion_bookmarks (discussion_id);
create index if not exists discussions_launch_idx on public.discussions (launch_id) where launch_id is not null;
create index if not exists moderation_actions_actor_idx on public.moderation_actions (actor_id);
create index if not exists platform_announcements_author_idx on public.platform_announcements (author_id);
create index if not exists reports_resolved_by_idx on public.reports (resolved_by) where resolved_by is not null;
create index if not exists reputation_events_reversed_by_idx on public.reputation_events (reversed_by_event_id) where reversed_by_event_id is not null;
create index if not exists token_launches_submitted_by_idx on public.token_launches (submitted_by);

-- SECURITY INVOKER admin/mod helpers (run with caller's RLS + explicit guard)
create or replace function public.admin_resolve_report(
  p_report_id uuid,
  p_status text,
  p_resolution_note text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_report record;
begin
  if v_uid is null or not private.is_moderator_or_admin() then
    raise exception 'Forbidden: moderator or administrator role required';
  end if;
  if p_status not in ('UNDER_REVIEW', 'RESOLVED', 'DISMISSED') then
    raise exception 'Invalid report resolution status';
  end if;

  select * into v_report from public.reports where id = p_report_id;
  if v_report.id is null then
    raise exception 'Report not found';
  end if;

  update public.reports
  set status = p_status,
      resolved_by = v_uid,
      resolution_note = nullif(trim(p_resolution_note), '')
  where id = p_report_id;

  insert into public.moderation_actions (actor_id, target_type, target_id, action, reason, metadata)
  values (
    v_uid,
    v_report.target_type,
    v_report.target_id,
    'REPORT_' || p_status,
    coalesce(nullif(trim(p_resolution_note), ''), v_report.reason),
    jsonb_build_object('report_id', p_report_id)
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  values (
    v_uid,
    'moderation_action',
    'report',
    p_report_id::text,
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', p_status, 'note', nullif(trim(p_resolution_note), ''))
  );
end;
$$;

revoke all on function public.admin_resolve_report(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_report(uuid, text, text) to authenticated;
