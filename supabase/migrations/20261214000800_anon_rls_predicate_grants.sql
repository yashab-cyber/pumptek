-- Migration 8: Grant anon/authenticated access to read-only RLS predicates & lock down internal helpers
-- Fixes SQLSTATE 42501 ("permission denied for function is_admin") when public SELECT policies
-- check `(select private.is_admin())` / `is_moderator_or_admin()` / `is_collaboration_participant()`.
-- Every predicate returns FALSE when auth.uid() is NULL, and schema `private` stays unexposed on PostgREST.

grant usage on schema private to anon, authenticated;

grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.is_moderator_or_admin() to anon, authenticated;
grant execute on function private.is_active_user() to anon, authenticated;
grant execute on function private.is_collaboration_participant(uuid) to anon, authenticated;
grant execute on function private.is_collaboration_public(uuid) to anon, authenticated;

-- Prevent direct invocation of internal reputation/achievement ledger mutators
revoke all on function private.award_achievement_if_missing(uuid, text, jsonb)
  from public, anon, authenticated;
revoke all on function private.record_reputation_event(uuid, text, text, integer, integer, text, uuid, jsonb, integer)
  from public, anon, authenticated;
