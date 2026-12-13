# API.md — PumpTek API Reference & Conventions

> **Implementation status marker:** Endpoints marked **`[Starter Prototype]`** exist in the initial scaffold (targeting legacy Prisma). Endpoints marked **`[Planned]`** are scheduled across Milestones 1–7. This file must stay aligned with actual route handlers in `app/api/`.

---

## 1. API Conventions

- **Authentication:** Cookie-based Supabase Auth SSR session (`@supabase/ssr`). Server handlers verify the caller via `supabase.auth.getUser()`.
- **Content-Type:** `application/json` (except multipart uploads or signed Supabase Storage direct uploads).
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
- **Rate Limits:**
  - Public reads: 120 req/min per IP.
  - Auth / Wallet challenge: 10 req/min per IP/user.
  - Mutations (projects, proposals, messages, comments, votes, reports): 20–30 req/min per user.

---

## 2. Health & System

### `GET /api/health` `[Implemented - Basic]`
- **Auth:** Public.
- **Response (`200`):** `{ status: "ok", service: "pumptek", timestamp: string }`
- **Planned upgrade (Milestone 1):** Include non-sensitive Supabase database reachability check (`503` if degraded).

---

## 3. Projects API

### `GET /api/projects` `[Starter Prototype -> Milestone 2 Upgrade]`
- **Auth:** Public (returns only `PUBLIC`, `APPROVED`, non-deleted projects).
- **Query Params:** `q`, `category`, `tech`, `status`, `availability`, `sort` (`recent | trending | votes | collaborations`), `page`, `limit` (max 50).
- **Response (`200`):** `{ data: ProjectSummary[], meta: PaginationMeta }`

### `POST /api/projects` `[Starter Prototype -> Milestone 2 Upgrade]`
- **Auth:** Required (`DEVELOPER` or onboarded user).
- **Body (Zod):** `name`, `tagline`, `description`, `categoryId`, `techStack[]`, `githubUrl?`, `demoUrl?`, `docsUrl?`, `websiteUrl?`, `devStatus`, `visibility`, `collaborationAvailability`, `preferredPartnershipType?`.
- **Response (`201`):** `{ data: Project }`

### `GET /api/projects/[id]` `[Planned - Milestone 2]`
- **Auth:** Public for `PUBLIC` projects; owner/admin for `DRAFT`/`UNLISTED`.

### `PATCH /api/projects/[id]` & `DELETE /api/projects/[id]` `[Planned - Milestone 2]`
- **Auth:** Project owner (or Admin for moderation). Soft deletes project (`deleted_at`).

### `POST /api/projects/[id]/vote` `[Planned - Milestone 2]`
- **Auth:** Required. Toggles or records single vote per `(user_id, project_id)`. **Grants 0 XP.**

### `POST /api/projects/[id]/bookmark` & `POST /api/projects/[id]/follow` `[Planned - Milestone 2]`
- **Auth:** Required. Toggles bookmark/follow state.

---

## 4. Profiles & Directories

### `GET /api/developers` & `GET /api/creators` `[Planned - Milestone 2]`
- **Auth:** Public. Supports `q`, `skills`, `tech`, `category`, `availability`, `sort`, `page`, `limit`.

### `GET /api/profiles/me` & `PATCH /api/profiles/me` `[Planned - Milestone 1]`
- **Auth:** Required. Updates own profile, developer/creator sub-profiles, and public visibility settings. Never permits editing `role`, `reputation`, or `verified` flags.

---

## 5. Collaboration Engine

### `GET /api/collaborations` & `POST /api/collaborations` `[Planned - Milestone 3]`
- **Auth:** Required. Lists collaborations where caller is participant; creates initial proposal + `agreement_versions` v1.

### `GET /api/collaborations/[id]` `[Planned - Milestone 3]`
- **Auth:** Collaboration participants or Admin only (`403` otherwise).

### `POST /api/collaborations/[id]/revisions` `[Planned - Milestone 3]`
- **Auth:** Collaboration participant. Creates immutable `agreement_versions` `v(N+1)` and resets prior approvals.

### `POST /api/collaborations/[id]/approve` `[Planned - Milestone 3]`
- **Auth:** Collaboration participant. Records caller's own approval timestamp on latest `agreement_version`. Transitions to `ACCEPTED` only when all required parties have approved.

### `POST /api/collaborations/[id]/transition` `[Planned - Milestone 3]`
- **Auth:** Collaboration participant (or Admin for disputes). Valid transitions only: `ACTIVE`, `COMPLETED`, `REJECTED`, `CANCELLED`, `DISPUTED`.

### `POST /api/collaborations/[id]/milestones` & `POST /api/collaborations/[id]/updates` `[Planned - Milestone 3]`
- **Auth:** Collaboration participants.

---

## 6. Wallets & Assisted Launches

### `POST /api/wallets/challenge` `[Planned - Milestone 5]`
- **Auth:** Required. Body: `{ address: string }`. Issues single-use nonce challenge (5 min TTL).

### `POST /api/wallets/verify` `[Planned - Milestone 5]`
- **Auth:** Required. Body: `{ address: string, nonce: string, signature: string }`. Verifies Ed25519 signature server-side, marks wallet `WALLET_SIGNED`, consumes nonce.

### `GET /api/launches` & `POST /api/launches` `[Planned - Milestone 5]`
- **Auth:** `GET` public for approved public launches; `POST` requires authenticated project owner or approved collaboration participant. Validates Solana mint address & `https://pump.fun/...` URL.

---

## 7. Community, Messaging, Notifications & Leaderboard

- `GET/POST /api/discussions`, `GET/POST /api/comments`, `POST /api/reactions`, `POST /api/discussions/[id]/vote` `[Planned - Milestone 4]`
- `GET/POST /api/conversations`, `GET/POST /api/conversations/[id]/messages`, `POST /api/users/[id]/block` `[Planned - Milestone 4]`
- `GET /api/notifications`, `PATCH /api/notifications/read` `[Planned - Milestone 4]`
- `GET /api/leaderboard` (`category`, `period=weekly|monthly|all_time`, `page`, `limit`) `[Planned - Milestone 6]`

---

## 8. Moderation & Administration

- `POST /api/reports` `[Planned - Milestone 2/4]` (Authenticated users)
- `GET /api/admin/reports`, `PATCH /api/admin/reports/[id]` `[Planned - Milestone 7]` (Moderator/Admin only)
- `POST /api/admin/users/[id]/suspend`, `PATCH /api/admin/users/[id]/role`, `POST /api/admin/reputation/rollback`, `GET /api/admin/audit-logs` `[Planned - Milestone 7]` (Admin only; all actions logged to `audit_logs`)
