# DATABASE.md — PumpTek Database Architecture

> **Audit Status Note:** The starter repository currently includes a minimal `prisma/schema.prisma` (11 models) targeting local PostgreSQL. Per `ADR-001` and user direction, the platform database is **Supabase PostgreSQL** (`auth.users` + `public` schema with Row Level Security). As of the initial audit, the remote Supabase project (`dmobvhevocjpryupnnqk`) is paused, so remote table inspection and live migrations will execute immediately once restored.

---

## 1. Core Database Principles

1. **Identity anchor:** `auth.users` (managed by Supabase Auth) is the source of authentication identity. Every profile row in `public.users` shares the same `uuid` primary key (`references auth.users(id) on delete cascade`).
2. **Row Level Security (RLS):** Every table in `public` has RLS enabled. Public views/reads are scoped explicitly; private/participant tables enforce auth checks at the database layer.
3. **Immutable records where integrity matters:** Collaboration `agreement_versions`, `reputation_events`, `moderation_actions`, and `audit_logs` are append-only / immutable once approved or recorded.
4. **No plaintext secrets or private keys:** Wallet tables store only public Solana addresses (`wallet_address`), verification method, and consumed nonce metadata—never private keys or seed phrases.
5. **Migration discipline:** All schema changes live in timestamped SQL files under `supabase/migrations/`.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
  AUTH_USERS ||--|| USERS : "1:1 id"
  USERS ||--o| DEVELOPER_PROFILES : "optional"
  USERS ||--o| CREATOR_PROFILES : "optional"
  USERS ||--o{ WALLETS : "owns"
  WALLETS ||--o{ WALLET_VERIFICATIONS : "nonce challenges"
  USERS ||--o{ PROJECTS : "owns"
  PROJECT_CATEGORIES ||--o{ PROJECTS : "categorizes"
  PROJECTS ||--o{ PROJECT_MILESTONES : "roadmap"
  PROJECTS ||--o{ PROJECT_BOOKMARKS : "bookmarked"
  PROJECTS ||--o{ PROJECT_FOLLOWS : "followed"
  PROJECTS ||--o{ COLLABORATIONS : "subject"
  USERS ||--o{ COLLABORATION_PARTICIPANTS : "participates"
  COLLABORATIONS ||--o{ COLLABORATION_PARTICIPANTS : "includes"
  COLLABORATIONS ||--o{ COLLABORATION_PROPOSALS : "proposal"
  COLLABORATIONS ||--o{ AGREEMENT_VERSIONS : "immutable versions"
  COLLABORATIONS ||--o{ COLLABORATION_MILESTONES : "milestones"
  COLLABORATIONS ||--o{ COLLABORATION_ACTIVITIES : "timeline"
  PROJECTS ||--o{ TOKEN_LAUNCHES : "linked launches"
  COLLABORATIONS ||--o| TOKEN_LAUNCHES : "approved launch"
  USERS ||--o{ DISCUSSIONS : "authors"
  DISCUSSIONS ||--o{ COMMENTS : "replies"
  PROJECTS ||--o{ COMMENTS : "comments"
  USERS ||--o{ CONVERSATION_PARTICIPANTS : "chats"
  CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : "members"
  CONVERSATIONS ||--o{ MESSAGES : "messages"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ REPUTATION_EVENTS : "ledger"
  USERS ||--|| REPUTATION_SCORES : "summary"
  ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : "earned"
  USERS ||--o{ USER_ACHIEVEMENTS : "holds"
```

---

## 3. Target Normalized Schema Entities

### Identity, Roles & Profiles
- `users`: `id (uuid PK -> auth.users)`, `username (unique citext/text)`, `display_name`, `avatar_url`, `bio`, `primary_role` (`COMMUNITY | DEVELOPER | CREATOR | MODERATOR | ADMIN`), `is_developer`, `is_creator`, `website_url`, `github_username`, `github_verified_at`, `is_verified`, `is_suspended`, `suspended_until`, `created_at`, `updated_at`, `deleted_at`.
- `user_roles`: Normalized capability/privilege grants (`user_id`, `role`, `granted_by`, `granted_at`) supporting multi-role accounts safely while protecting `MODERATOR`/`ADMIN` assignments.
- `developer_profiles`: `user_id (PK/FK)`, `headline`, `skills (text[])`, `tech_stack (text[])`, `experience_level`, `availability_status`, `preferred_categories (text[])`, `portfolio_url`, `github_url`, `open_to_collaborate`.
- `creator_profiles`: `user_id (PK/FK)`, `headline`, `launch_experience_summary`, `community_links (jsonb)`, `preferred_categories (text[])`, `availability_status`, `open_to_collaborate`, `public_launches_count`.
- `wallets`: `id`, `user_id`, `chain` (`SOLANA`), `address (unique per active verified user)`, `label`, `is_primary`, `is_public`, `verification_status` (`UNVERIFIED | WALLET_SIGNED`), `verified_at`, `created_at`.
- `wallet_verifications`: `id`, `user_id`, `wallet_address`, `nonce (unique)`, `message`, `expires_at`, `consumed_at`, `created_at`.

### Projects & Discovery
- `project_categories`: `id`, `slug (unique)`, `name`, `description`, `sort_order`, `is_active`. (Seeded with the 12 core categories: Artificial Intelligence, Developer Tools, Android Applications, Web Applications, Cybersecurity, Infrastructure, Open Source, APIs, Automation, Blockchain, Robotics, Other Technology).
- `projects`: `id`, `owner_id`, `category_id`, `slug (unique)`, `name`, `tagline`, `description`, `logo_url`, `banner_url`, `github_url`, `github_verified`, `demo_url`, `docs_url`, `website_url`, `dev_status` (`IDEA | PROTOTYPE | DEVELOPMENT | BETA | LIVE | MAINTENANCE | ARCHIVED`), `visibility` (`DRAFT | PUBLIC | UNLISTED | ARCHIVED`), `moderation_status` (`APPROVED | FLAGGED | REMOVED`), `collaboration_availability` (`OPEN_TO_PARTNERSHIPS | SEEKING_PUMP_CREATOR | SEEKING_DEVELOPERS | SEEKING_COMMUNITY | NOT_AVAILABLE`), `preferred_partnership_type`, `search_vector (tsvector generated)`, `created_at`, `updated_at`, `deleted_at`.
- `project_technologies`: `project_id`, `technology` (`PK (project_id, technology)`).
- `project_milestones`: `id`, `project_id`, `title`, `description`, `target_date`, `status` (`PLANNED | IN_PROGRESS | COMPLETED`), `sort_order`, `completed_at`.
- `project_bookmarks`: `user_id`, `project_id`, `created_at` (`PK (user_id, project_id)`).
- `project_follows`: `user_id`, `project_id`, `created_at` (`PK (user_id, project_id)`).
- `project_votes`: `user_id`, `project_id`, `created_at` (`PK (user_id, project_id)` — strictly 1 vote per authenticated account; never grants XP).

### Collaboration Engine
- `collaborations`: `id`, `project_id`, `initiator_id`, `status` (`DRAFT | PENDING | UNDER_REVIEW | NEGOTIATING | ACCEPTED | ACTIVE | COMPLETED | REJECTED | CANCELLED | DISPUTED`), `is_public`, `approved_version_id`, `created_at`, `updated_at`.
- `collaboration_participants`: `collaboration_id`, `user_id`, `role` (`DEVELOPER | CREATOR | CONTRIBUTOR`), `is_required_approver`, `joined_at`.
- `collaboration_proposals`: `id`, `collaboration_id`, `proposer_id`, `recipient_id`, `objective`, `summary`, `created_at`.
- `agreement_versions`: **Immutable** snapshots (`id`, `collaboration_id`, `version_number`, `author_id`, `proposal_description`, `partnership_objective`, `proposed_responsibilities`, `launch_strategy`, `expected_contributions`, `proposed_token_allocation`, `revenue_sharing_terms`, `development_responsibilities`, `community_responsibilities`, `timeline`, `conditions`, `additional_agreements`, `dev_approved_at`, `dev_approved_by`, `creator_approved_at`, `creator_approved_by`, `terms_verified_label` default `'UNVERIFIED_OFF_PLATFORM'`, `created_at`).
- `collaboration_milestones`: `id`, `collaboration_id`, `title`, `description`, `owner_user_id`, `due_date`, `status`, `completed_at`, `created_at`.
- `collaboration_activities`: Append-only timeline (`id`, `collaboration_id`, `actor_id`, `action_type`, `summary`, `metadata (jsonb)`, `created_at`).

### Pump.fun Assisted Launch System
- `token_launches`: `id`, `project_id`, `collaboration_id (nullable, unique when linked)`, `submitted_by`, `creator_user_id`, `token_name`, `token_symbol`, `mint_address (unique where not null)`, `network` (`solana-mainnet` etc.), `pump_fun_url`, `creator_wallet`, `launch_date`, `token_metadata (jsonb)`, `launch_status` (`PLANNING | PREPARING | APPROVED_BY_COLLABORATORS | LAUNCHED | GRADUATED | CANCELLED`), `verification_tier` (`USER_SUBMITTED | WALLET_SIGNED | ONCHAIN_VERIFIED | EXTERNAL_INTEGRATION`), `verification_evidence (jsonb)`, `is_public`, `created_at`, `updated_at`.

### Community, Social, Messaging & Notifications
- `discussions`: `id`, `author_id`, `project_id (nullable)`, `launch_id (nullable)`, `category` (`GENERAL | PROJECT | DEVELOPER | PUMP_FUN | ANNOUNCEMENT | QUESTION | POLL`), `title`, `body`, `poll_options (jsonb)`, `is_pinned`, `is_locked`, `moderation_status`, `search_vector (tsvector)`, `created_at`, `updated_at`, `deleted_at`.
- `poll_votes`: `discussion_id`, `user_id`, `option_id`, `created_at` (`PK (discussion_id, user_id)`).
- `comments`: `id`, `author_id`, `project_id (nullable)`, `discussion_id (nullable)`, `launch_id (nullable)`, `parent_id (nullable)`, `body`, `moderation_status`, `created_at`, `updated_at`, `deleted_at`.
- `reactions`: `id`, `user_id`, `target_type` (`PROJECT | DISCUSSION | COMMENT`), `target_id`, `emoji`, `created_at` (`UNIQUE (user_id, target_type, target_id, emoji)`).
- `follows`: `follower_id`, `following_id`, `created_at` (`PK (follower_id, following_id)`).
- `user_blocks`: `blocker_id`, `blocked_id`, `created_at` (`PK (blocker_id, blocked_id)`).
- `conversations`: `id`, `created_at`, `last_message_at`.
- `conversation_participants`: `conversation_id`, `user_id`, `last_read_at`, `is_muted`.
- `messages`: `id`, `conversation_id`, `sender_id`, `body`, `created_at`, `deleted_at`.
- `notifications`: `id`, `user_id`, `type`, `title`, `body`, `href`, `metadata (jsonb)`, `read_at`, `created_at`.

### Reputation & Achievements
- `reputation_events`: Immutable ledger (`id`, `user_id`, `event_type`, `rule_version`, `idempotency_key (unique)`, `points`, `xp`, `source_type`, `source_id`, `metadata (jsonb)`, `reversed_by_event_id`, `created_at`).
- `reputation_scores`: Materialized/maintained score summary (`user_id PK`, `total_reputation`, `total_xp`, `level`, `weekly_points`, `monthly_points`, `updated_at`).
- `achievements`: `id`, `slug (unique)`, `name`, `description`, `badge_icon`, `category`, `rule_meta (jsonb)`.
- `user_achievements`: `user_id`, `achievement_id`, `awarded_at`, `evidence (jsonb)`.
- `leaderboard_snapshots`: `id`, `period` (`WEEKLY | MONTHLY | ALL_TIME`), `category`, `snapshot_date`, `rankings (jsonb)`, `created_at`.

### Moderation, Governance & Future Seams
- `reports`: `id`, `reporter_id`, `target_type`, `target_id`, `reason`, `details`, `status` (`OPEN | UNDER_REVIEW | RESOLVED | DISMISSED`), `resolved_by`, `resolution_note`, `created_at`, `updated_at`.
- `moderation_actions`: `id`, `actor_id`, `target_type`, `target_id`, `action`, `reason`, `metadata`, `created_at`.
- `audit_logs`: `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `before_state (jsonb)`, `after_state (jsonb)`, `ip_hash`, `created_at`.
- `feature_flags`: `key (PK)`, `enabled`, `description`, `config (jsonb)`, `updated_at`.
- Future-ready seam tables (Milestone 8, added cleanly when scheduled): `organizations`, `organization_members`, `hackathons`, `hackathon_submissions`, `grants`, `grant_applications`.

---

## 4. Key Indexes & Constraints

- `projects`: `(visibility, moderation_status, created_at desc)`, `(category_id)`, `(owner_id)`, GIN `(search_vector)`.
- `collaborations` & `agreement_versions`: `(collaboration_id, version_number desc)` unique on `agreement_versions`; `(project_id, status)`.
- `messages`: `(conversation_id, created_at desc)`.
- `notifications`: `(user_id, read_at, created_at desc)`.
- `reputation_events`: unique `(idempotency_key)` to guarantee no double-scoring; `(user_id, created_at desc)`.
- `reputation_scores`: `(total_reputation desc)`, `(monthly_points desc)`, `(weekly_points desc)`.
- `audit_logs`: `(entity_type, entity_id, created_at desc)`, `(actor_id, created_at desc)`.

---

## 5. Data Lifecycle & Soft Deletion

- User-authored content (`projects`, `discussions`, `comments`, `messages`) supports `deleted_at` soft deletion so moderation history, dispute trails, and collaboration references remain auditable.
- Approved `agreement_versions` cannot be deleted or edited once both parties sign off; cancellations append a `CANCELLED` status transition and timeline event.
- Expired unconsumed `wallet_verifications` nonces are cleaned periodically without affecting verified `wallets`.
