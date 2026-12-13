# RUNBOOK.md — PumpTek Operations, Moderation & Security Runbook

Standard operating procedures for moderators, administrators, and on-call engineers maintaining PumpTek.

---

## 1. Moderation & Trust Operations (`/admin`)

Access to `/admin` and `/api/admin/*` requires `ADMIN` or `MODERATOR` role verified via server session + RLS. Every write appends an immutable record to `public.audit_logs`.

### 1.1 Handling User Reports
1. Open `/admin` -> **Report Queue**.
2. Inspect `target_type` (`PROJECT`, `USER`, `LAUNCH`, `COLLABORATION`, `DISCUSSION`, `COMMENT`, `MESSAGE`) and reporter details.
3. Verify underlying record directly before acting.
4. Resolve with `UNDER_REVIEW`, `RESOLVED`, or `DISMISSED` and include an informative `resolution_note` (executed via `admin_resolve_report` RPC, which records both `moderation_actions` and `audit_logs`).

### 1.2 Account Suspensions & Verified Badges (`ADMIN` Only via `/admin` UI or API)
- **Suspend / Unsuspend:** `PATCH /api/admin/users` toggles `is_suspended` (optionally setting `suspended_until`). Suspended users fail `private.is_active_user()` checks in RLS and cannot publish projects, messages, proposals, or comments.
- **Profile Verification (`is_verified`):** Grant only after checking authentic builder history or off-platform verification—do **not** conflate account verification with financial endorsement.
- **Role Grants (`MODERATOR` / `ADMIN`):** Only existing `ADMIN` accounts may promote users, logged with `before_state` and `after_state`.

### 1.3 Content Moderation & Featured Curation
- `PATCH /api/admin/projects` sets `moderation_status` (`APPROVED`, `FLAGGED`, `REMOVED`) and `is_featured` (`true`/`false`). Removed projects immediately disappear from public marketplace queries under RLS.
- Never alter `agreement_versions` rows in a collaboration; instead update collaboration status or add moderation notes on dispute resolution.

### 1.4 Reputation Abuse & Rollbacks
- Triggered automatically with idempotency keys and daily caps (`DISCUSSION_PUBLISHED` 3/day, `COMMENT_PUBLISHED` 5/day).
- If Sybil/spam farming is detected, open `/admin` -> **Reputation Rollback** (`POST /api/admin/reputation/rollback`) supplying `eventId` and clear audit `reason`. `admin_rollback_reputation_event` writes a compensating negative entry and updates `reputation_scores` cleanly.

---

## 2. Security Incident Procedures

### 2.1 Suspected Credential Exposure
1. Immediately rotate the compromised key (`SUPABASE_SERVICE_ROLE_KEY`, GitHub OAuth secret, `GITHUB_TOKEN`, or `SOLANA_RPC_URL`) in the provider dashboard.
2. Redeploy application secrets and invalidate active sessions if auth secrets were affected.
3. Verify via `git log` / repository scan that `.env` remains untracked and no `sb_secret` or service-role tokens entered client bundles.

### 2.2 Suspected Wallet Signature Replay or Spoofed Launches
1. Inspect `wallet_verifications` (`nonce`, `expires_at`, `consumed_at`) and `audit_logs`.
2. Suspend offending accounts immediately via `/admin`, flag fraudulent launches (`moderation_status = 'REMOVED'` / `is_public = false`), and log incident notes.
3. Confirm `/api/wallets/verify` continues rejecting expired or consumed nonces with `409 CONFLICT`.

### 2.3 Database Security & Performance Audit Cadence
After any SQL migration:
1. Run Supabase Advisors (`security` and `performance`).
2. Regenerate [types/database.ts](./types/database.ts).
3. Run `npm test` including [tests/integration/supabase-rls.test.ts](./tests/integration/supabase-rls.test.ts) to confirm `anon` discovery reads and private table protections hold.

---

## 3. Common Troubleshooting

| Symptom | Likely Cause | Resolution |
| --- | --- | --- |
| `503 SERVER_CONFIG_REQUIRED` on `/api/wallets/verify` or `/api/projects/[id]/verify-github` | `SUPABASE_SERVICE_ROLE_KEY` unset on server | Set `SUPABASE_SERVICE_ROLE_KEY` in server `.env` / host secrets (never `NEXT_PUBLIC_*`) and restart server. |
| SQLSTATE `42501: permission denied for function is_admin` | New `private.*` predicate missing `anon` grant | Grant `USAGE ON SCHEMA private` and `EXECUTE` on read-only RLS predicates to `anon, authenticated` (see Migration `20261214000800`). |
| GitHub OAuth button errors in `/login` | GitHub provider disabled or mismatched callback URL in Supabase Auth | Enable GitHub provider in Supabase Dashboard and allowlist `https://<project-ref>.supabase.co/auth/v1/callback` + `/auth/callback`. |
| Rate limit `429` bursts in multi-instance host | Per-instance memory limiter resets unevenly across replicas | Swap store implementation in [lib/security/rate-limit.ts](./lib/security/rate-limit.ts) to shared Redis/KV without changing API contract. |
