# ROADMAP.md — PumpTek Product Roadmap

> **Accuracy rule:** Never mark a feature as **Implemented** unless the UI, backend logic, database integration, authorization, and verification checks are complete and verified.

---

## Implemented Features (Verified via `tsc`, `eslint`, `vitest`, `next build`, and Live Supabase Migrations)

### Milestone 1 — Foundation & Supabase Rebase
- **Permanent Coding-Agent, Product & Operations Docs:** `AGENTS.md`, `GEMINI.md`, `PRD.md`, `TRD.md`, `ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `RUNBOOK.md`, `TESTING.md`, `DECISIONS.md`, `ROADMAP.md`, `TASKS.md`, `SECURITY.md`, `API.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `README.md`.
- **Legal & Support Pages:** Dedicated `/privacy` (Privacy Policy), `/terms` (Terms of Service & off-platform disclaimers), and searchable `/help` (Help Center + live reputation scoring rules) wired across Footer, Auth Forms, and mobile navigation.
- **Supabase Rebase & Prisma Removal:** Removed legacy Prisma/NextAuth stubs (`prisma/`, `auth.ts`, `lib/db.ts`, `app/api/auth/`, `components/navbar.tsx`); integrated `@supabase/ssr` + `@supabase/supabase-js` connected to Supabase project `yvicqioacuctflpxhytu` with 8 SQL migrations and generated `types/database.ts`.
- **Design System & Navigation:** Dark technical UI tokens (`#080B12`, `#101722`, `#151F2C`, `#42E6C0`, `#7589FF`), accessible primitives in `components/ui/`, responsive desktop navbar + mobile drawer + live unread notification badge.
- **Auth & Profiles:** Email/Password, Magic Link, GitHub OAuth flow (`/login`, `/register`, `/auth/callback`, `/auth/confirm`, `/auth/signout`), `/onboarding`, `/api/profiles/me`, DB privilege-escalation triggers (`users_guard_privileged_columns`), `/u/[username]`.
- **Live Homepage & Health Check:** `/` renders real DB counts, featured/trending/recent projects, developers, creators, leaderboard preview, collaboration opportunities, and explicit error/empty states; `GET /api/health` verifies live Supabase connectivity.

### Milestone 2 — Developer Ecosystem & Directories
- **Project Marketplace CRUD:** `/projects`, `/projects/new`, `/projects/[slug]`, `/projects/[slug]/edit`, `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/[id]`, Supabase Storage image uploads (`POST /api/uploads/media` -> `avatars` and `project-media` buckets), 12 standardized categories, PostgreSQL FTS search, filters, sorting, and server pagination.
- **Project Interactions & Milestones:** 1-per-account voting (`POST /api/projects/[id]/vote`, grants 0 XP), bookmarking, following, roadmap milestones (`/api/projects/[id]/milestones`), reporting (`POST /api/reports`), and threaded comments (`/api/comments`).
- **Directories & GitHub Verification Boundary:** Searchable `/developers` (`/api/developers`) and `/creators` (`/api/creators`), plus `POST /api/projects/[id]/verify-github` using GitHub REST API (persistence gated cleanly on `SUPABASE_SERVICE_ROLE_KEY`).

### Milestone 3 — Collaboration Engine
- **Proposal & Negotiation Workflow:** `/collaborate`, `/collaborations`, `/collaborations/new`, `/collaborations/[id]`, `GET/POST /api/collaborations`, `POST /api/collaborations/[id]/revisions`, atomic `create_collaboration_proposal` and `submit_agreement_revision` Postgres RPCs producing immutable `agreement_versions` rows.
- **Multi-Party Approval & Publication Gating:** `POST /api/collaborations/[id]/approve` (individual participant approvals via `approve_agreement_version`), `POST /api/collaborations/[id]/consent` (mutual `public_publication_consent`), `POST /api/collaborations/[id]/transition`, milestones (`/milestones`), updates (`/updates`), and Supabase Realtime activity timeline updates.

### Milestone 4 — Community, Messaging, Notifications & Dashboards
- **Community Discussions & Polls:** `/community`, `/community/[id]`, `GET/POST /api/discussions`, 1-vote-per-user polls (`/api/discussions/[id]/vote`), bookmarks (`/bookmark`), emoji reactions (`/api/reactions`), and comments.
- **Realtime Direct Messaging & Blocking:** Social two-pane DM inbox (`/messages`, `/api/conversations`, `/api/conversations/[id]/messages`, `/api/conversations/[id]/attachments`) with conversation user list, `New chat` modal, safe inline HTTP(S) link previews & link-insert toolbar, private image attachments + lightbox preview, unread dots, previews, partner profiles, `get_or_create_direct_conversation` RPC, and `/api/users/[id]/block` enforced in Postgres RLS & triggers.
- **Notifications & Role-Aware Dashboard:** `/notifications` (`/api/notifications`) with category filter tabs, single/read/bulk notification clearing (`DELETE /api/notifications`), Realtime `INSERT`/`UPDATE`/`DELETE` syncing, comprehensive Postgres triggers (follows, project engagement, comments/mentions, reactions, collaboration activities/milestones, launches, achievements, verification, reports, announcements) + `/dashboard` showing live user projects, collaborations, launches, saved items, achievements, reputation, and settings.

### Milestone 5 — Pump.fun Assisted Launch System
- **Non-Custodial Solana Wallet Verification:** `/api/wallets`, `/api/wallets/challenge` (5-min single-use nonces), `/api/wallets/verify` (server-side Ed25519 signature verification; requires `SUPABASE_SERVICE_ROLE_KEY` for trusted verification persistence).
- **Assisted Launch Directory:** `/launches`, `/launches/new`, `/launches/[id]`, `/api/launches`, `/api/launches/[id]` enforcing Solana mint validation, `https://pump.fun/...` URL check, collaborator confirmation gates, and explicit provenance tiers (`USER_SUBMITTED`, `WALLET_SIGNED`, `ONCHAIN_VERIFIED`, `EXTERNAL_INTEGRATION`).

### Milestone 6 — Global Leaderboard & Reputation
- **Idempotent Reputation Ledger & Referral Program:** Append-only `reputation_events`, `reputation_scores`, `referrals`, seeded `achievements` (including `network-builder` and `referral-connector`), DB triggers (`rep_on_project_publish`, `rep_on_collaboration_complete`, `rep_on_collab_milestone_complete`, `rep_on_discussion_insert`, `rep_on_comment_insert`, `rep_on_user_follow` +1 XP, `handle_auth_user_confirmed` +5 XP), `/r/[code]` + `/api/referrals/*` endpoints, `claim_referral` RPC, `/dashboard?tab=referrals`, daily caps, and `admin_rollback_reputation_event` RPC.
- **Global Leaderboard:** `/leaderboard` and `GET /api/leaderboard` supporting 7 categories across Weekly, Monthly, and All-Time windows with ranking explanations.

### Milestone 7 — Administration & Hardening *(In Progress)*
- **Implemented:** `/admin` console (including live announcement publishing with auto-archive logs, edit, delete, and user notification broadcasts) and `/api/admin/{reports,users,projects,announcements,reputation/rollback}` routes enforcing strict server RBAC + RLS + `audit_logs`, HTTP security headers (`next.config.ts`), in-memory/per-key rate limits (`lib/security/rate-limit.ts`), Vitest unit, UI, API security guard, and live Supabase RLS integration tests.

---

## Remaining Milestone 7 Hardening & Operational Configuration
- Add **Playwright E2E test suite** covering desktop and mobile user journeys (registration, project publishing, collaboration approval, messaging, wallet challenge, launch directory).
- Configure optional production secrets & email branding where desired:
  - `SUPABASE_SERVICE_ROLE_KEY` (required in runtime `.env` for persistent `WALLET_SIGNED` wallet verification and verified GitHub repo badges).
  - GitHub OAuth Client ID/Secret, **branded Supabase Auth email templates (`PT-032`)**, and Custom SMTP / Send Email Hook in the Supabase Dashboard (`Authentication -> Emails / Providers`, see [OPTIONAL.md](./OPTIONAL.md)).
  - `SOLANA_RPC_URL` and `GITHUB_TOKEN` for higher rate limits / on-chain mint verification enrichment.
- Optional SQL cleanup in Supabase Studio SQL Editor: replace overlapping `FOR ALL` admin/owner policies with split `INSERT`/`UPDATE`/`DELETE` policies on 5 tables (`project_categories`, `project_milestones`, `collaboration_milestones`, `feature_flags`, `platform_announcements`) to clear the 5 remaining `multiple_permissive_policies` performance advisor warnings (skipped in automated MCP runs because `DROP POLICY` requires interactive confirmation).
- Add explicit `Content-Security-Policy` and production HSTS headers tailored to the deployed domain & Supabase project URL.

---

## Research-Required Features
- **Official Pump.fun metadata integration:** Evaluate whether any official, publicly documented Pump.fun metadata endpoints or Solana on-chain bonding-curve/Metaplex indexers are reliable without reverse-engineering private APIs.
- **GitHub ownership re-verification cadence:** Design webhook vs periodic OAuth token check strategy for detecting repo transfers/deletions.
- **Solana RPC read verification:** Evaluate read-only RPC provider requirements (`getAccountInfo` / Metaplex metadata) for transitioning eligible launches from `WALLET_SIGNED` to `ONCHAIN_VERIFIED`.

---

## Long-Term Opportunities (Milestone 8 — Future Expansion)
- **PumpTek AI Matchmaker:** Explainable matching between projects/developers and creators using stack, category, availability, and verified history (never auto-accepting agreements).
- **PumpTek Project Health Score:** Transparent quality signals (docs, repo activity, demos, verified milestones, maintenance)—strictly decoupled from token price.
- **PumpTek Hackathons:** Team formation, submissions, deadlines, judging criteria, community voting, and badges.
- **PumpTek Grants & Sponsorships:** Verified sponsor listings, eligibility criteria, application tracking (non-custodial initially).
- **PumpTek Public API & SDK:** Scoped API keys, rate-limited `/api/v1/*` endpoints, usage analytics, developer SDK.
- **On-Chain Reputation Attestations:** Optional Solana attestations for verified wallets, completed collaborations, and achievements (zero private PII on-chain).
- **PumpTek Mobile Application:** Native/cross-platform Android & iOS companion focused on messaging, notifications, discovery, and collaboration approvals.
- **PumpTek Organizations:** Multi-member team accounts, shared collaboration inbox, team projects, and org reputation.
