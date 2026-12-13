# TRD.md — PumpTek Technical Requirements Document

| Document Property | Value |
| --- | --- |
| Document Version | `1.0` |
| Last Updated | `2026-12-14` |
| Runtime | Node.js `20.9+`, Next.js `15.x` (`App Router`, `typedRoutes: true`), React `19.x`, TypeScript strict mode |
| Persistence / Platform | Supabase PostgreSQL (`yvicqioacuctflpxhytu`), Supabase Auth, Supabase Storage, Supabase Realtime |

---

## 1. System Architecture & Technology Constraints

PumpTek is implemented as a **modular monolith** in Next.js App Router backed exclusively by **Supabase** (`ADR-001`, `ADR-002`). Local PostgreSQL, Prisma, and NextAuth are permanently removed.

| Layer | Specification | Location / Implementation |
| --- | --- | --- |
| UI & Styling | Tailwind CSS `3.4`, PumpTek dark tokens (`#080B12` ink, `#101722` panel, `#151F2C` elevated, `#42E6C0` mint, `#7589FF` indigoAccent, `#263243` line), `lucide-react` | [tailwind.config.ts](./tailwind.config.ts), [app/globals.css](./app/globals.css), [components/ui/](./components/ui/) |
| SSR & Auth Session | `@supabase/ssr` + `@supabase/supabase-js`; cookie refresh in Next middleware; server identity derived strictly via `supabase.auth.getUser()` | [lib/supabase/server.ts](./lib/supabase/server.ts), [lib/supabase/middleware.ts](./lib/supabase/middleware.ts), [middleware.ts](./middleware.ts), [lib/security/auth.ts](./lib/security/auth.ts) |
| Domain Services | Typed React Server Component / server helpers isolating DB selects, filters, and joins | [lib/services/](./lib/services/) (`home`, `profiles`, `projects`, `directories`, `collaborations`, `reputation`) |
| Validation | Shared Zod v3 request/form schemas + `safeHttpUrlSchema` rejecting non-`http:`/`https:` schemes | [lib/validation/](./lib/validation/) (`common`, `profiles`, `projects`, `collaborations`, `community`, `launches`) |
| Security Guards | Standardized JSON envelopes, sliding/fixed-window rate limiter, Ed25519 Solana verifier, role/suspension guards | [lib/security/](./lib/security/) (`api-response`, `auth`, `rate-limit`, `solana`) |
| Database Types | Auto-generated TypeScript definitions synced with Supabase Postgres schema | [types/database.ts](./types/database.ts) |

---

## 2. Database & Schema Technical Design

### 2.1 Schemas & Isolation
- **`auth` (Supabase-managed):** Owns credentials, OAuth tokens, and email confirmation; `auth.users(id)` triggers `private.handle_new_user()` (execution revoked from `public`/`anon`/`authenticated`) to provision `public.users` and `public.reputation_scores`.
- **`public` (PostgREST-exposed with mandatory RLS):** All application tables enable Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
- **`private` (Non-exposed internal schema):** Contains `uuid_generate_v7()`, guard triggers (`guard_user_privileged_columns`, `guard_project_privileged_columns`, `prevent_agreement_version_mutation`, `guard_token_launch_integrity`, `guard_wallet_verification_fields`, `guard_discussion_privileged_columns`), search-vector triggers, counter maintenance triggers, reputation ledger functions, and boolean RLS predicates (`is_admin`, `is_moderator_or_admin`, `is_active_user`, `is_collaboration_participant`, `is_collaboration_public`).
  - Only the 5 read-only boolean RLS predicates grant `EXECUTE` to `anon, authenticated`; they evaluate `(select auth.uid())` so unauthenticated calls return `false` cleanly while preventing Postgres `42501` permission errors on public `SELECT` policies.
  - `record_reputation_event` and `award_achievement_if_missing` have `EXECUTE` revoked from `public`, `anon`, and `authenticated`.

### 2.2 Indexing, Search & Keys
- **Primary keys:** RFC 9562 time-ordered UUIDv7 (`private.uuid_generate_v7()`) for B-tree insert locality.
- **Full-Text Search:** Weighted generated/trigger-maintained `tsvector` + GIN indexes on `projects.search_vector`, `developer_profiles.search_vector`, `creator_profiles.search_vector`, and `discussions.search_vector`.
- **Foreign Keys & Performance:** Every foreign key column carries a covering B-tree or partial index (verified via `20261214000700_advisor_hardening_and_indexes.sql`).

### 2.3 Transactional RPC Boundaries
Multi-table state transitions execute atomically in PostgreSQL RPCs (with `SET search_path = ''`):
- `create_collaboration_proposal(...)` — creates `collaborations`, participants, proposal record, immutable `agreement_versions` v1, and initial activity log.
- `submit_agreement_revision(...)` — increments `version_number`, inserts immutable snapshot, clears prior `agreement_approvals` on previous draft, moves status to `NEGOTIATING`.
- `approve_agreement_version(p_collaboration_id, p_version_id, p_note)` — records caller's own approval timestamp; transitions `collaborations.status` -> `ACCEPTED` only when all required approvers match the target version.
- `set_collaboration_publication_consent(p_collaboration_id, p_consent)` — sets `is_public = true` only when all required participants have consented.
- `transition_collaboration_status(...)` — enforces permitted lifecycle edges (`ACTIVE`, `COMPLETED`, `REJECTED`, `CANCELLED`, `DISPUTED`).
- `get_or_create_direct_conversation(p_other_user_id)` — enforces active non-blocked participant check before returning/creating conversation.
- `admin_resolve_report(...)` (`SECURITY INVOKER`) & `admin_rollback_reputation_event(...)` (`SECURITY DEFINER` checking `private.is_admin()`).

---

## 3. API & Input Validation Specifications

### 3.1 Response & Error Envelopes
- **Success (`200` / `201`):** `{ "data": T, "meta"?: { "page": number, "limit": number, "total": number, "hasMore": boolean } }`
- **Error (`400` / `401` / `403` / `404` / `409` / `429` / `500` / `503`):** `{ "error": string, "code": ApiErrorCode, "issues"?: unknown }`
- Never leaks SQL stack traces or internal Supabase credentials to clients.

### 3.2 Rate Limiting (`lib/security/rate-limit.ts`)
- Fixed-window in-memory bucket tracking with periodic expired-bucket sweeps keyed by `${scope}:${subjectId || clientIp}` returning standard HTTP `429 RATE_LIMITED`.
- Applied across mutations (projects, votes, bookmarks, comments, discussions, collaborations, wallets, launches, messages, uploads, reports, admin operations).
- *Scaling note:* Current store is per-instance memory; multi-instance serverless deployments should configure shared Redis/Upstash backing if strict global cross-region throttling is needed.

---

## 4. Cryptography, Storage & External Integrations

### 4.1 Solana Wallet Ed25519 Verification ([lib/security/solana.ts](./lib/security/solana.ts))
1. **Address validation:** Strict Base58 decode requiring exact `32`-byte public key length.
2. **Challenge generation:** `24`-byte CSPRNG hex nonce (`randomBytes(24)`), canonical multi-line message binding `domain`, `userId`, `address`, `nonce`, `issuedAt`, and `expiresAt` (`+5 minutes`), stored in `wallet_verifications`.
3. **Signature decoding & verification:** Accepts Base64 (`88` chars / `64` bytes), Hex (`128` chars), or Base58 (`64` bytes); wraps raw 32-byte public key with RFC 8410 DER SPKI prefix (`302a300506032b6570032100`) and verifies using Node's native `crypto.verify(null, messageBytes, publicKeyObject, signatureBytes)`.
4. **Replay & Config Guard:** Nonces are rejected (`409 CONFLICT`) once `consumed_at` is set or `expires_at` passes. Writing trusted `WALLET_SIGNED` status requires server-only `SUPABASE_SERVICE_ROLE_KEY`; if absent, returns `503 SERVER_CONFIG_REQUIRED`.

### 4.2 GitHub Verification Boundary (`/api/projects/[id]/verify-github`)
- Parses `https://github.com/<owner>/<repo>`, queries GitHub REST API (`api.github.com/repos/<owner>/<repo>`, using optional `GITHUB_TOKEN`), validates that the authenticated user's linked `github_username` matches `<owner>`, and persists `github_verified = true` only when `SUPABASE_SERVICE_ROLE_KEY` is configured (`503 SERVER_CONFIG_REQUIRED` otherwise).

### 4.3 Supabase Storage Upload Controls (`/api/uploads/media`)
- Requires authenticated user via `requireApiActor()`.
- Restricts `bucket` strictly to `'avatars' | 'project-media'`, enforces strict MIME allowlist (`image/png`, `image/jpeg`, `image/webp`) and payload caps (`2 MB` for avatars, `5 MB` for project media), and writes only inside `${actor.authUser.id}/...` enforced identically by `storage.objects` RLS policies.

### 4.4 Security Headers ([next.config.ts](./next.config.ts))
- Disables `X-Powered-By` (`poweredByHeader: false`).
- Sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` on `/(.*)`.

---

## 5. Realtime Architecture & Error Handling
- **Realtime:** [NavbarClient](./components/layout/navbar-client.tsx), [MessagesClient](./components/messages/messages-client.tsx), [NotificationsList](./components/notifications/notifications-list.tsx), and [CollaborationWorkspace](./components/collaborations/collaboration-workspace.tsx) subscribe to RLS-filtered `postgres_changes` over `supabase_realtime` (`messages`, `notifications`, `collaboration_activities`).
- **Dynamic Rendering & Infrastructure Errors:** Server routes querying user/session state propagate Next.js control-flow errors (`DYNAMIC_SERVER_USAGE`, `NEXT_*`) in [lib/security/auth.ts](./lib/security/auth.ts) while catching infrastructure errors cleanly and returning explicit degraded UI states or `503` responses without masking outages as empty arrays.

---

## 6. Build, Tooling & Test Technical Matrix

| Check | Command | Config | Scope |
| --- | --- | --- | --- |
| Type Safety | `npx tsc --noEmit` | [tsconfig.json](./tsconfig.json) (`strict: true`, `typedRoutes: true`) | Zero TS diagnostics across `app/`, `components/`, `lib/`, `tests/` |
| Linting | `npm run lint` | [eslint.config.mjs](./eslint.config.mjs) (`eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`, `no-explicit-any: error`) | All TS/TSX/MJS modules |
| Unit, Security & RLS Tests | `npm test` | [vitest.config.ts](./vitest.config.ts) | Pure unit specs + mocked API auth/RBAC/replay checks + live Supabase `anon` RLS boundary checks |
| Production Bundle | `npm run build` | [next.config.ts](./next.config.ts) | Full Next.js 15 App Router compile, typecheck & route build |
