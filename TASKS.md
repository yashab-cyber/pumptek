# TASKS.md — PumpTek Development Backlog

Statuses: `DONE` | `IN_PROGRESS` | `BLOCKED` | `TODO`
Priorities: `P0` (Critical Foundation) | `P1` (Core Product) | `P2` (Enhancement / Future)

---

## Milestone 1 — Foundation & Audit

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-001 | Complete repository & starter codebase audit | P0 | DONE | None | All files inspected; TS/lint/runtime gaps documented. |
| PT-002 | Create permanent coding-agent & engineering docs (`AGENTS.md`, `GEMINI.md`, `ARCHITECTURE.md`, `DATABASE.md`, `ROADMAP.md`, `TASKS.md`, `DECISIONS.md`, `SECURITY.md`, `API.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `README.md`) | P0 | DONE | PT-001 | All 12 docs present at repo root and mutually consistent. |
| PT-003 | Connect active Supabase project (`yvicqioacuctflpxhytu`, replacing paused `dmobvhevocjpryupnnqk`), inspect schema, and configure `.env` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | P0 | DONE | User action in Supabase | Supabase MCP & live integration tests verified; `.env` gitignored without committing secrets. |
| PT-004 | Remove local Prisma/NextAuth stubs (`prisma/`, `auth.ts`, `lib/db.ts`, `app/api/auth/`, `components/navbar.tsx`), add ESLint 9 flat config (`eslint-config-next/core-web-vitals` + `typescript`), install `@supabase/ssr`, `@supabase/supabase-js`, Vitest, RTL | P0 | DONE | PT-003 | `tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` pass cleanly. |
| PT-005 | Design & apply Supabase SQL migrations (`20261214000100` through `20261214000800`) + RLS policies + triggers/RPCs + Storage buckets + Realtime + FTS | P0 | DONE | PT-003 | All 8 migrations applied via MCP, RLS enabled on all `public` tables, `types/database.ts` generated, `anon` RLS boundary tests pass. |
| PT-006 | Build PumpTek Design System (`components/ui/*`, typography, color tokens `#080B12`/`#101722`/`#151F2C`/`#42E6C0`/`#7589FF`, Navbar + Mobile Drawer, Toast, Skeletons, Empty/Error states, Dialog, Pagination) | P0 | DONE | PT-004 | Consistent responsive UI primitives on desktop & mobile viewports; clean modular formatting. |
| PT-007 | Implement Supabase Auth (GitHub OAuth, Email/Password, Magic Link), SSR session middleware (`middleware.ts`), `/login`, `/register`, `/auth/callback`, `/auth/confirm`, `/onboarding`, `/api/profiles/me` | P0 | DONE | PT-005, PT-006 | Users sign in, onboard as Developer/Creator/Community, and DB triggers block `ADMIN`/`MODERATOR` self-assignment. *(Requires enabling GitHub OAuth credentials in Supabase Dashboard for GitHub login.)* |
| PT-008 | Upgrade Public Homepage (`/`) & `/api/health` with live Supabase stats, featured/trending/recent projects, featured devs/creators, leaderboard preview, collaboration opportunities, empty & degraded-infra states | P0 | DONE | PT-005, PT-006 | Homepage metrics query real DB data; failures log server-side and render explicit error banners rather than fake counts. |

---

## Milestone 2 — Developer Ecosystem & Directories

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-009 | Project Marketplace CRUD (`/projects/new`, `/projects/[slug]/edit`, API `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/[id]`) + Supabase Storage logo/banner upload (`/api/uploads/media`) | P1 | DONE | PT-005, PT-007 | Owners create/edit/publish/unpublish/soft-delete projects; non-owners get 403; MIME/size validated; URL schemes sanitized (`https:`/`http:` only). |
| PT-010 | Unified Search & Filtering (`/projects` + PostgreSQL FTS + pagination + sort) | P1 | DONE | PT-009 | Keyword, category (12 categories), tech stack, dev status, availability filters + server pagination implemented. |
| PT-011 | Project Interactions (1-per-account Upvote, Bookmark, Follow, Roadmap Milestones `/api/projects/[id]/milestones`, Report, Comments) | P1 | DONE | PT-009 | Authenticated interactions enforce uniqueness, RLS, rate limits; project votes grant 0 XP (`rep_on_project_publish` grants +25 XP once). |
| PT-012 | Searchable Developer Directory (`/developers`, `/u/[username]`, `/api/developers`) & Pump Creator Directory (`/creators`, `/api/creators`) | P1 | DONE | PT-007, PT-009 | Filterable by skills, stack, category, experience, availability, reputation; private wallet details omitted. |
| PT-013 | GitHub Repository Metadata & Ownership Check (`POST /api/projects/[id]/verify-github`) | P1 | DONE | PT-007, PT-009 | Calls official GitHub REST API, verifies authenticated `github_username` vs repo owner; requires `SUPABASE_SERVICE_ROLE_KEY` to persist `github_verified = true` (returns explicit `503 SERVER_CONFIG_REQUIRED` when unset). |

---

## Milestone 3 — Collaboration Engine

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-014 | Collaboration & Agreement Schema (`collaborations`, `collaboration_participants`, `collaboration_proposals`, immutable `agreement_versions`, `agreement_approvals`, `collaboration_milestones`, `collaboration_activities`) + atomic RPCs | P1 | DONE | PT-005 | RLS restricts access to participants & staff; trigger prevents updates/deletes to `agreement_versions`. |
| PT-015 | Collaboration Request, Revision Negotiation & Multi-Party Approval Workflow (`/api/collaborations`, `/revisions`, `/approve`, `/consent`, `/transition`, `/milestones`, `/updates`) | P1 | DONE | PT-007, PT-014 | Developers/creators submit proposals, negotiate new immutable versions, approve individually, and require mutual publication consent for public visibility. |
| PT-016 | Collaboration Dashboard (`/collaborate`, `/collaborations`, `/collaborations/new`, `/collaborations/[id]`) with Overview, Agreement Versions, Milestones, Realtime Activity Timeline, Privacy Controls & Dispute trigger | P1 | DONE | PT-015 | Workspace implemented with confirmation dialogs, realtime activity refresh, and status state machine guards. |

---

## Milestone 4 — Community, Messaging, Notifications & Dashboards

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-017 | Community System (`/community`, `/community/[id]`) — Discussions, Questions, Polls (1 vote/user), Comments, Reactions, Bookmarks, Reports | P1 | DONE | PT-007 | Full CRUD + poll voting + reactions + bookmarks + report flags implemented with Zod + RLS. |
| PT-018 | Direct Messaging (`/messages`, `/api/conversations/**`) via Supabase Realtime + Blocking (`/api/users/[id]/block`) | P1 | DONE | PT-007 | Social two-pane DM inbox (conversation list first, `New chat` modal, search, previews, unread indicators, mobile back nav), safe clickable links + domain chips, private image uploads + lightbox preview, realtime messages, and blocking enforced in both RPC/RLS and API. |
| PT-019 | Notification Center (`/notifications` + navbar realtime badge + `/api/notifications`) & DB Notification Triggers | P1 | DONE | PT-015, PT-017, PT-018 | Real-time categorized notifications (with single, read-only, and confirmed Clear all deletion synced to Navbar) for follows, project votes/follows/milestones, proposals/revisions/approvals/updates, comments/replies/`@mentions`, reactions, messages, launches, achievements, verification/moderation, report resolutions, and live announcements. |
| PT-020 | Role-Aware Personal Dashboard (`/dashboard`) | P1 | DONE | PT-009, PT-015, PT-018, PT-019 | Queries authenticated user's projects, collaborations, launches, saved projects, reputation, achievements, wallets, and profile settings. |

---

## Milestone 5 — Pump.fun Assisted Launch System

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-021 | Nonce-Based Solana Wallet Verification (`/api/wallets`, `/api/wallets/challenge`, `/api/wallets/verify`, `WalletVerificationPanel`) | P1 | DONE | PT-007 | Nonce challenge expires in 5 min, single-use replay rejected (`409`); server-side Ed25519 signature check; persistence fails cleanly with `503 SERVER_CONFIG_REQUIRED` if `SUPABASE_SERVICE_ROLE_KEY` is unset rather than faking verification. |
| PT-022 | Launch Directory (`/launches`, `/launches/new`, `/launches/[id]`, `/api/launches/**`) & Assisted Launch Workflow | P1 | DONE | PT-015, PT-021 | Enforces Solana Base58 mint validation, `https://pump.fun/...` URL check, collaborator agreement confirmation for public listing, and explicit `verification_tier` provenance labels. |

---

## Milestone 6 — Reputation & Global Leaderboards

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-023 | Versioned Idempotent Reputation Ledger (`reputation_events`, `reputation_scores`, `achievements`, `user_achievements`, `leaderboard_snapshots`, `referrals`, DB triggers + `claim_referral` & `admin_rollback_reputation_event` RPCs) | P1 | DONE | PT-011, PT-015 | Idempotency keys prevent double-scoring; daily event caps enforced; +1 XP per unique follower and +5 XP per verified referral signup; project votes grant 0 XP; unit/security/RLS tests verify tiering, referral guards & math. |
| PT-024 | Multi-Category Global Leaderboard (`/leaderboard`, `/api/leaderboard`) with Weekly/Monthly/All-Time & Score Breakdown | P1 | DONE | PT-023 | All 7 leaderboard categories & transparent ranking rules implemented against live DB data. |

---

## Milestone 7 — Administration, Security Hardening & E2E Verification

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-025 | Admin & Moderator Console (`/admin`, `/api/admin/**`) — Reports, Account Suspension/Verification, Project Moderation/Featured Curation, Announcements (Edit/Delete/Logs/Broadcast), Reputation Rollback, Audit Logs | P1 | DONE | PT-017, PT-022, PT-023 | Non-admins receive 403/RLS denial; sensitive actions append to `audit_logs`; publishing a new announcement archives prior active banners to Announcement Logs and broadcasts `ANNOUNCEMENT` notifications. |
| PT-026 | Security Headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`), Rate Limiting, Vitest Unit/Security/RLS Suites & Playwright E2E Suite | P0 | IN_PROGRESS | PT-025 | Unit, UI, API security guard, and live Supabase RLS tests pass; **remaining:** Playwright E2E browser suite, optional CSP header policy, and optional SQL Editor cleanup of 5 permissive-policy performance warnings. |
| PT-031 | Complete Product/Technical/Ops Documentation (`README.md`, `PRD.md`, `TRD.md`, `DEPLOYMENT.md`, `RUNBOOK.md`, `TESTING.md`) and `/privacy`, `/terms`, `/help` Pages | P1 | DONE | PT-025 | Docs match actual repository routes/contracts; `/privacy`, `/terms`, and searchable `/help` routes render cleanly and link from footer, auth forms, and mobile drawer. |
| PT-032 | Customize Supabase Auth Confirmation, Magic Link & Recovery Email Templates (+ Custom SMTP / Send Email Hook) | P2 | TODO | PT-007 | Branded PumpTek email templates applied in Supabase Dashboard (`yvicqioacuctflpxhytu`) or via Management API / `send-email` Auth Hook per [OPTIONAL.md §2](./OPTIONAL.md#2-optional-auth-email--domain-polish), verified across signup confirmation and referral attribution. |

---

## Milestone 8 — Future Expansion Seams

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-027 | AI Matchmaker (explainable partner recommendations) | P2 | TODO | PT-015, PT-023 | Read-only recommendations with human-readable explanations; never auto-approves proposals. |
| PT-028 | Project Health Score (documentation, repo, demo, milestone signals) | P2 | TODO | PT-013, PT-023 | Transparent health breakdown decoupled from token price. |
| PT-029 | Hackathons, Grants & Organizations | P2 | TODO | PT-025 | Dedicated domain modules & RLS tables without core rewrites. |
| PT-030 | Public Developer API (`/api/v1`), API Keys, SDK & On-Chain Reputation Attestations | P2 | TODO | PT-026 | Scoped API keys, rate limits, docs, zero PII on-chain. |
