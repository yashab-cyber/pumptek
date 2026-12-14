# DATABASE.md — PumpTek Database Architecture

> **Active Supabase Platform (`yvicqioacuctflpxhytu`):** Legacy Prisma/local PostgreSQL stubs have been removed (`ADR-001`). PumpTek runs exclusively on **Supabase PostgreSQL** (`auth.users` + `public` + internal `private` schema + `storage.buckets`) managed by chronological SQL migrations under `supabase/migrations/` and typed in `types/database.ts`.

---

## 1. Core Database Principles

1. **Identity anchor:** `auth.users` (Supabase Auth) anchors authentication identity; `public.users.id` references `auth.users(id) on delete cascade` (`handle_new_user` trigger creates user & default `reputation_scores` rows).
2. **Row Level Security (RLS):** Every table in `public` enables RLS. Public discovery queries run safely under `anon` and `authenticated`, while private tables (`collaborations`, `messages`, `notifications`, `wallet_verifications`, `reports`, `audit_logs`) enforce participant/owner/staff boundaries in Postgres policies.
3. **Internal `private` schema:** Helper functions and triggers live in schema `private` (excluded from PostgREST exposure). Only read-only boolean RLS predicates (`is_admin`, `is_moderator_or_admin`, `is_active_user`, `is_collaboration_participant`, `is_collaboration_public`) are executable by `anon`/`authenticated`; internal ledger mutators (`record_reputation_event`, `award_achievement_if_missing`) are revoked from `public`, `anon`, and `authenticated`.
4. **Immutable integrity records:** Collaboration `agreement_versions`, `reputation_events`, `moderation_actions`, and `audit_logs` protect integrity via triggers/RLS.
5. **No plaintext secrets or private keys:** `wallets` stores only public Solana addresses (`address`), visibility, and verification metadata; `wallet_verifications` stores single-use challenge nonces and expiry/consumption timestamps.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
  AUTH_USERS ||--|| USERS : "1:1 id"
  USERS ||--o{ USER_ROLES : "capabilities"
  USERS ||--o| DEVELOPER_PROFILES : "optional"
  USERS ||--o| CREATOR_PROFILES : "optional"
  USERS ||--o{ WALLETS : "owns"
  WALLETS ||--o{ WALLET_VERIFICATIONS : "nonce challenges"
  USERS ||--o{ PROJECTS : "owns"
  PROJECT_CATEGORIES ||--o{ PROJECTS : "categorizes"
  PROJECTS ||--o{ PROJECT_MILESTONES : "roadmap"
  PROJECTS ||--o{ PROJECT_BOOKMARKS : "bookmarked"
  PROJECTS ||--o{ PROJECT_FOLLOWS : "followed"
  PROJECTS ||--o{ PROJECT_VOTES : "upvoted"
  PROJECTS ||--o{ COLLABORATIONS : "subject"
  USERS ||--o{ COLLABORATION_PARTICIPANTS : "participates"
  COLLABORATIONS ||--o{ COLLABORATION_PARTICIPANTS : "includes"
  COLLABORATIONS ||--o{ COLLABORATION_PROPOSALS : "proposal"
  COLLABORATIONS ||--o{ AGREEMENT_VERSIONS : "immutable versions"
  AGREEMENT_VERSIONS ||--o{ AGREEMENT_APPROVALS : "per-party signoff"
  COLLABORATIONS ||--o{ COLLABORATION_MILESTONES : "milestones"
  COLLABORATIONS ||--o{ COLLABORATION_ACTIVITIES : "timeline"
  PROJECTS ||--o{ TOKEN_LAUNCHES : "linked launches"
  COLLABORATIONS ||--o| TOKEN_LAUNCHES : "approved launch"
  USERS ||--o{ DISCUSSIONS : "authors"
  DISCUSSIONS ||--o{ POLL_VOTES : "poll votes"
  DISCUSSIONS ||--o{ COMMENTS : "replies"
  PROJECTS ||--o{ COMMENTS : "comments"
  USERS ||--o{ CONVERSATION_PARTICIPANTS : "chats"
  CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : "members"
  CONVERSATIONS ||--o{ MESSAGES : "messages"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ REPUTATION_EVENTS : "ledger"
  USERS ||--o{ REFERRALS : "refers / joined via"
  USERS ||--|| REPUTATION_SCORES : "summary"
  ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : "earned"
  USERS ||--o{ USER_ACHIEVEMENTS : "holds"
```

---

## 3. Applied Migrations (`supabase/migrations/`)

1. `20261214000100_foundation_identity_and_profiles.sql` — `private` schema, `uuid_generate_v7()`, `users`, `user_roles`, `developer_profiles`, `creator_profiles`, privilege-escalation guard triggers, `handle_new_user`, RLS policies.
2. `20261214000200_projects_marketplace.sql` — 12 seeded `project_categories`, `projects` (`tsvector` FTS), `project_technologies`, `project_milestones`, `project_bookmarks`, `project_follows`, `project_votes`, counter/guard triggers, RLS.
3. `20261214000300_collaborations_engine.sql` — `collaborations`, `collaboration_participants`, `collaboration_proposals`, immutable `agreement_versions`, `agreement_approvals`, `collaboration_milestones`, `collaboration_activities`, atomic RPCs (`create_collaboration_proposal`, `submit_agreement_revision`, `approve_agreement_version`, `set_collaboration_publication_consent`, `transition_collaboration_status`), RLS.
4. `20261214000400_wallets_and_launches.sql` — `wallets`, `wallet_verifications`, `token_launches`, integrity/verification-tier guard triggers, RLS.
5. `20261214000500_community_messaging_notifications.sql` — `discussions`, `poll_votes`, `comments`, `reactions`, `discussion_bookmarks`, `follows`, `user_blocks`, `conversations`, `conversation_participants`, `messages`, `notifications`, `get_or_create_direct_conversation` RPC, Realtime publication (`messages`, `notifications`, `collaboration_activities`), RLS.
6. `20261214000600_reputation_moderation_audit_storage.sql` — `reputation_events`, `reputation_scores`, seeded `achievements`, `user_achievements`, `leaderboard_snapshots`, `reports`, `moderation_actions`, `audit_logs`, seeded `feature_flags`, `platform_announcements`, idempotent daily-capped reputation triggers, `admin_rollback_reputation_event` RPC, Storage buckets (`avatars` 2MB, `project-media` 5MB) + Storage RLS.
7. `20261214000700_advisor_hardening_and_indexes.sql` — Revoked `EXECUTE` on `public.handle_new_user()` from `public, anon, authenticated`, added 13 covering FK indexes, added `admin_resolve_report` (`SECURITY INVOKER`).
8. `20261214000800_anon_rls_predicate_grants.sql` — Granted `USAGE ON SCHEMA private` + `EXECUTE` on the 5 boolean RLS predicates (`is_admin`, `is_moderator_or_admin`, `is_active_user`, `is_collaboration_participant`, `is_collaboration_public`) to `anon, authenticated`, fixing `42501 permission denied` on public queries; revoked direct execution of `award_achievement_if_missing` and `record_reputation_event` from `public, anon, authenticated`.
9. `20261214000900_user_x_account.sql` — Added validated `x_username` (`1–15` chars) and canonical `x_url` (`https://x.com/...` / `twitter.com`) columns + lowercase partial index on `public.users`, backfilling existing `creator_profiles.community_links->>'x'` entries.
10. `20261214001000_announcements_archive_and_notify.sql` — Added `updated_at` on `public.platform_announcements`, automatic archival of previous active banners (`platform_announcements_archive_previous` BEFORE trigger), and automatic per-user `ANNOUNCEMENT` notification broadcast (`platform_announcements_notify_users` AFTER INSERT trigger).
11. `20261214001100_comprehensive_user_notifications.sql` — Added `notifications_user_created_idx`, upgraded `private.handle_new_message()` and `private.handle_collaboration_activity_notify()` (supporting proposals, approvals, revisions, status/visibility updates, milestones, progress updates, and block filtering), and added trigger-driven user notifications across `follows`, `project_follows`, `project_votes`, `comments` (+ `@username` mentions), `discussions`, `reactions`, `project_milestones`, `token_launches`, `user_achievements`, user verification/role updates, project moderation/featuring, and report resolutions.
12. `20261214001200_fix_comment_notify_record_vars.sql` — Replaced conditionally unassigned PL/pgSQL record checks in `private.handle_comment_notify()` with explicit scalar variables and branch guards.
13. `20261214001300_message_attachments.sql` — Added `attachment_url` + `attachment_type` columns & check constraint on `public.messages`, `private.try_parse_uuid()` helper, and private `attachments` Supabase Storage bucket (`public: false`, 5 MB, PNG/JPEG/WebP/GIF) with conversation-scoped participant RLS.
14. `20261214001400_notifications_delete_policy.sql` — Added `notifications_delete_own` DELETE RLS policy (`auth.uid() = user_id`) and `REPLICA IDENTITY FULL` on `public.notifications` for Realtime deletion syncing.
15. `20261215001500_follower_xp_and_referrals.sql` — Added `referral_code` (server-generated, guarded) and `referred_by_user_id` on `public.users`, `public.referrals` tracking table with participant/staff SELECT-only RLS, `follows_a_reputation_award` trigger (+1 REP / +1 XP once per unique active follower + backfill), seeded `network-builder` & `referral-connector` achievements, `handle_new_user()` + `on_auth_user_confirmed` referral attribution/completion triggers, and `public.claim_referral(p_referral_code)` SECURITY DEFINER RPC awarding +5 REP / +5 XP and user notifications upon verified signup.

---

## 4. Storage, Realtime & Key Indexes

- **Storage Buckets (`storage.buckets`):**
  - `avatars` (public read, 2 MB max, `image/png`, `image/jpeg`, `image/webp`; insert/update/delete restricted to caller folder `${auth.uid()}/...`).
  - `project-media` (public read, 5 MB max, `image/png`, `image/jpeg`, `image/webp`; insert/update/delete restricted to caller folder `${auth.uid()}/...`).
  - `attachments` (private `public: false`, 5 MB max, `image/png`, `image/jpeg`, `image/webp`, `image/gif`; select/insert/delete restricted to `${conversation_id}/${sender_id}/...` for active conversation participants).
- **Supabase Realtime (`supabase_realtime`):**
  - Enabled for `public.messages`, `public.notifications`, and `public.collaboration_activities` (RLS-enforced).
- **Indexes & Constraints:**
  - All foreign keys are indexed cleanly (zero `unindexed_foreign_keys` advisor findings).
  - Weighted GIN `tsvector` indexes on `projects.search_vector`, `developer_profiles.search_vector`, `creator_profiles.search_vector`, and `discussions.search_vector`.
  - Unique `idempotency_key` on `reputation_events`, `(user_id, project_id)` on `project_votes`, `(collaboration_id, version_number)` on `agreement_versions`.

---

## 5. Advisor Status Notes

- **Security Advisors (`get_advisors`):** Zero `ERROR` findings. Only informational/expected `WARN` notices for Supabase's `public.rls_auto_enable()` helper and the 8 intentional authenticated `SECURITY DEFINER` RPCs (`create_collaboration_proposal`, `submit_agreement_revision`, `approve_agreement_version`, `set_collaboration_publication_consent`, `transition_collaboration_status`, `get_or_create_direct_conversation`, `admin_rollback_reputation_event`, `claim_referral`).
- **Performance Advisors (`get_advisors`):** All foreign keys covered. Five non-blocking `multiple_permissive_policies` warnings remain on `project_categories`, `project_milestones`, `collaboration_milestones`, `feature_flags`, and `platform_announcements` where `FOR ALL` admin/owner policies overlap `FOR SELECT` policies (left additive because non-interactive MCP disallows `DROP POLICY`; can optionally be split into `FOR INSERT`/`UPDATE`/`DELETE` policies in Supabase Studio SQL Editor).

---

## 6. Data Lifecycle & Soft Deletion

- User-authored entities (`users`, `projects`, `discussions`, `comments`, `messages`, `token_launches`) use `deleted_at` soft deletion so moderation history, dispute trails, and collaboration references remain auditable.
- `agreement_versions` are append-only once created (`prevent_agreement_version_mutation` trigger blocks updates/deletes).
- Consumed or expired `wallet_verifications` nonces cannot be replayed (`consumed_at` / `expires_at` enforced in `/api/wallets/verify`).
