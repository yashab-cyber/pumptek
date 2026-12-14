# API.md — PumpTek API Reference & Conventions

> **Implementation status:** Endpoints marked **`[Implemented]`** exist as verified Next.js App Router handlers under `app/api/`. Routes requiring privileged DB updates outside caller RLS return `503 SERVER_CONFIG_REQUIRED` if `SUPABASE_SERVICE_ROLE_KEY` is not set.

---

## 1. API Conventions

- **Authentication:** Cookie-based Supabase Auth SSR session (`@supabase/ssr`). Server handlers verify the caller via `supabase.auth.getUser()`.
- **Content-Type:** `application/json` (except `POST /api/uploads/media` which expects `multipart/form-data`).
- **Success Envelope:**
  ```json
  {
    "data": {},
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 42,
      "hasMore": true
    }
  }
  ```
- **Error Envelope:**
  ```json
  {
    "error": "Human-readable message",
    "code": "VALIDATION_ERROR",
    "issues": {}
  }
  ```
- **Standard Error Codes:**
  - `400` `VALIDATION_ERROR` / `INVALID_STATE`
  - `401` `UNAUTHORIZED`
  - `403` `FORBIDDEN`
  - `404` `NOT_FOUND`
  - `409` `CONFLICT`
  - `429` `RATE_LIMITED`
  - `500` `INTERNAL_ERROR`
  - `503` `INTERNAL_ERROR` / `SERVER_CONFIG_REQUIRED`
- **Rate Limits (`lib/security/rate-limit.ts`):**
  - Enforced per route namespace and IP/user key (e.g., 10–30 req/min on auth/wallet challenges and write mutations).

---

## 2. Health, Profiles & Media Uploads

### `GET /api/health` `[Implemented]`
- **Auth:** Public.
- **Response (`200` / `503`):** Returns database connectivity (`supabase`), environment readiness (`env.supabaseUrl`, `env.supabasePublishableKey`, optional capability flags `serviceRoleConfigured`, `githubTokenConfigured`, `solanaRpcConfigured`), and timestamp.

### `GET /api/profiles/me` & `PATCH /api/profiles/me` `[Implemented]`
- **Auth:** Required. Updates own `users` profile (including validated/normalized `xAccount` → `x_username` + canonical `https://x.com/<handle>` URL, plus optional `referralCode` claimed prior to marking onboarding complete), `developer_profiles`, and/or `creator_profiles`. Privileged columns (`primary_role` to `ADMIN`/`MODERATOR`, `is_verified`, `is_suspended`, `referral_code`, `referred_by_user_id`) are blocked at both Zod/service validation and Postgres triggers.

### `POST /api/uploads/media` `[Implemented]`
- **Auth:** Required. Accepts `multipart/form-data` (`file`, `bucket` in `avatars | project-media`), validates MIME (`image/png`, `image/jpeg`, `image/webp`) and file size ceilings (2MB avatars / 5MB project media), uploads under `${user.id}/...` in Supabase Storage.

### `GET /api/developers` & `GET /api/creators` `[Implemented]`
- **Auth:** Public. Supports `q`, `skills`/`tech`, `category`, `experience` (developers), `availability`, `sort`, `page`, `limit` (max 50).

### `POST /api/users/[id]/follow` & `POST/DELETE /api/users/[id]/block` `[Implemented]`
- **Auth:** Required. Toggles user follow (checking active target account and block status; Postgres triggers credit +1 XP / +1 REP once per unique active follower) or creates/removes user blocks.

### `GET /api/referrals`, `GET /api/referrals/lookup`, `POST /api/referrals/claim` & `GET /r/[code]` `[Implemented]`
- **GET `/api/referrals` (Auth):** Returns caller's immutable `referralCode`, `referredBy` summary, invite stats (`totalInvited`, `totalCompleted`, `totalPending`, `totalXpEarned`), and invited members list.
- **GET `/api/referrals/lookup?code=...` (Public, Rate Limited):** Validates and resolves an active non-suspended referrer preview (`id`, `username`, `displayName`, `avatarUrl`, `primaryRole`, `referralCode`).
- **POST `/api/referrals/claim` (Auth, Rate Limited):** Calls atomic `claim_referral` RPC to bind & reward +5 XP / +5 REP to the referrer once per verified newly joined account (`400` invalid/self-referral, `404` missing referrer, `403` blocked/unavailable, `409` already referred / unconfirmed / existing onboarded account).
- **GET `/r/[code]` (Public Redirect):** Stores `pumptek_ref` cookie (30-day Lax) and redirects to `/register?ref=...`.

---

## 3. Projects API

### `GET /api/projects` & `POST /api/projects` `[Implemented]`
- **GET (Public):** Supports `q`, `category`, `tech`, `status`, `availability`, `sort` (`recent | trending | votes | collaborations`), `page`, `limit` (max 50). Returns `PUBLIC`, `APPROVED`, non-deleted projects.
- **POST (Auth):** Validates payload via Zod (`projectCreateSchema`), creates unique slug and project row with owner derived from `auth.uid()`.

### `GET /api/projects/[id]`, `PATCH /api/projects/[id]`, `DELETE /api/projects/[id]` `[Implemented]`
- **GET:** Accepts project UUID or slug; public for `PUBLIC`/`UNLISTED` approved projects, owner/staff for drafts or flagged items.
- **PATCH / DELETE:** Enforces owner (or moderator/admin) authorization; `DELETE` performs soft deletion (`deleted_at`).

### `POST /api/projects/[id]/vote`, `/bookmark`, `/follow` `[Implemented]`
- **Auth:** Required. Toggles unique per-account vote (grants 0 XP), bookmark, or follow.

### `POST / PATCH / DELETE /api/projects/[id]/milestones` `[Implemented]`
- **Auth:** Project owner (verified on server + RLS).

### `POST /api/projects/[id]/verify-github` `[Implemented]`
- **Auth:** Project owner. Fetches repository metadata from GitHub REST API (`https://api.github.com/repos/...`) and verifies authenticated user's `github_username` matches repo owner. Updating `github_verified = true` requires `SUPABASE_SERVICE_ROLE_KEY` (returns `503 SERVER_CONFIG_REQUIRED` if unset).

---

## 4. Collaboration Engine

### `GET /api/collaborations` & `POST /api/collaborations` `[Implemented]`
- **Auth:** Required. `GET` returns caller's collaborations; `POST` calls `create_collaboration_proposal` RPC to create collaboration, participants, initial proposal, immutable `agreement_versions` v1, and timeline activity.

### `GET /api/collaborations/[id]` `[Implemented]`
- **Auth:** Collaboration participants, staff, or public readers when collaboration is mutually public and approved (`ACCEPTED`/`ACTIVE`/`COMPLETED`).

### `POST /api/collaborations/[id]/revisions` `[Implemented]`
- **Auth:** Participant. Calls `submit_agreement_revision` RPC to append immutable `agreement_versions` `v(N+1)` and clear unapproved state.

### `POST /api/collaborations/[id]/approve` `[Implemented]`
- **Auth:** Participant. Calls `approve_agreement_version` RPC for caller's own slot (`versionId`, optional `note`); transitions to `ACCEPTED` once all required approvers approve that version.

### `POST /api/collaborations/[id]/consent` `[Implemented]`
- **Auth:** Participant. Calls `set_collaboration_publication_consent` RPC; collaboration `is_public` becomes `true` only when all required participants consent.

### `POST /api/collaborations/[id]/transition` `[Implemented]`
- **Auth:** Participant (or Moderator/Admin). Calls `transition_collaboration_status` RPC enforcing valid transitions (`ACTIVE`, `COMPLETED`, `REJECTED`, `CANCELLED`, `DISPUTED`).

### `POST / PATCH / PUT /api/collaborations/[id]/milestones` & `POST /api/collaborations/[id]/updates` `[Implemented]`
- **Auth:** Collaboration participants. Manages collaboration milestones and appends timeline updates.

---

## 5. Wallets & Assisted Launches

### `GET / PATCH / DELETE /api/wallets` `[Implemented]`
- **Auth:** Required. Lists user's wallets, toggles `is_public` visibility, or removes a wallet.

### `POST /api/wallets/challenge` `[Implemented]`
- **Auth:** Required. Body: `{ address: string }`. Issues a single-use server nonce challenge (5 min TTL) stored in `wallet_verifications`.

### `POST /api/wallets/verify` `[Implemented]`
- **Auth:** Required. Body: `{ address, nonce, signature, label?, isPublic? }`. Verifies Ed25519 signature against the exact canonical challenge message; rejects expired/consumed nonces with `409`. Persists `WALLET_SIGNED` status via `SUPABASE_SERVICE_ROLE_KEY` (returns `503 SERVER_CONFIG_REQUIRED` when unset).

### `GET / POST /api/launches` & `GET / PATCH /api/launches/[id]` `[Implemented]`
- **Auth:** `GET` public for mutually approved public launches (`agreement_confirmed = true`) or participants/owners/staff; `POST`/`PATCH` require project owner or linked collaboration participant, validate Solana mint & `https://pump.fun/...` URL, and restrict status transitions and collaborator confirmation.

---

## 6. Community, Messaging, Notifications & Leaderboard

- `GET / POST /api/discussions`, `POST /api/discussions/[id]/vote`, `POST /api/discussions/[id]/bookmark` `[Implemented]`
- `POST /api/comments`, `POST /api/reactions` `[Implemented]`
- `GET / POST /api/conversations`, `GET / POST /api/conversations/[id]/messages` (`POST` supports text, shared `http(s)://` links, and private image attachments), `GET / POST /api/conversations/[id]/attachments` (participant-only PNG/JPEG/WebP/GIF upload `<= 5MB` + private stream) `[Implemented]`
- `GET / PATCH / DELETE /api/notifications` (`PATCH` marks notification IDs or all read; `DELETE` clears `notificationId`, `clearRead: true`, or `clearAll: true` for caller) `[Implemented]`
- `GET /api/leaderboard` (`category`, `period=weekly|monthly|all_time`, `page`, `limit`) `[Implemented]`

---

## 7. Moderation & Administration

- `POST /api/reports` `[Implemented]` (Authenticated users)
- `GET / PATCH /api/admin/reports` `[Implemented]` (Moderator/Admin; calls `admin_resolve_report` RPC + writes audit log)
- `PATCH /api/admin/users` `[Implemented]` (Admin; verify/suspend/role updates + audit log)
- `PATCH /api/admin/projects` `[Implemented]` (Moderator/Admin; featured curation & moderation status + audit log)
- `GET / POST / PATCH / DELETE /api/admin/announcements` `[Implemented]` (`GET` Moderator/Admin, mutations Admin-only; publishing archives prior live banner announcements into logs, notifies all active users with `ANNOUNCEMENT` inbox alerts, and writes audit logs)
- `POST /api/admin/reputation/rollback` `[Implemented]` (Admin; calls `admin_rollback_reputation_event` RPC with reason + audit log)
