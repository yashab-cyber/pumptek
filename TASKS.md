# TASKS.md — PumpTek Development Backlog

Statuses: `DONE` | `IN_PROGRESS` | `BLOCKED` | `TODO`
Priorities: `P0` (Critical Foundation) | `P1` (Core Product) | `P2` (Enhancement / Future)

---

## Milestone 1 — Foundation & Audit

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-001 | Complete repository & starter codebase audit | P0 | DONE | None | All files inspected; TS/lint/runtime gaps documented. |
| PT-002 | Create permanent coding-agent & engineering docs (`AGENTS.md`, `GEMINI.md`, `ARCHITECTURE.md`, `DATABASE.md`, `ROADMAP.md`, `TASKS.md`, `DECISIONS.md`, `SECURITY.md`, `API.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `README.md`) | P0 | DONE | PT-001 | All 12 docs present at repo root and mutually consistent. |
| PT-003 | Restore paused Supabase project (`dmobvhevocjpryupnnqk`), inspect existing schema, and configure `.env` (`NEXT_PUBLIC_SUPABASE_URL`, publishable key) | P0 | BLOCKED | User action in Supabase | Supabase MCP `list_tables` & `get_publishable_keys` succeed; `.env` populated safely without committing secrets. |
| PT-004 | Fix existing TS/tooling baseline (remove `components/navbar.tsx` typedRoute error, add ESLint flat config, install `@supabase/ssr`, `@supabase/supabase-js`, Vitest, RTL, Playwright) | P0 | TODO | PT-003 | `tsc --noEmit`, `npm run lint`, `vitest` run cleanly with zero interactive prompts. |
| PT-005 | Design & apply initial Supabase SQL migration + RLS policies (Users, Profiles, Categories, Projects, Milestones, Bookmarks, Follows, Votes) | P0 | TODO | PT-003 | Migration saved in `supabase/migrations/`, applied via MCP, RLS enabled on all tables, `types/database.ts` generated, Supabase security advisors pass. |
| PT-006 | Build PumpTek Design System (`components/ui/*`, typography, color tokens `#080B12`/`#101722`/`#151F2C`/`#42E6C0`/`#7589FF`, Navbar + Mobile Drawer, Toast, Skeletons, Empty/Error states) | P0 | TODO | PT-004 | Consistent responsive UI primitives on desktop & mobile viewports; zero single-line minified files. |
| PT-007 | Implement Supabase Auth (GitHub OAuth, Email/Magic Link), SSR session middleware, `/login`, `/register`, `/onboarding` (role & profile setup) | P0 | TODO | PT-005, PT-006 | Users sign in, onboard as Developer/Creator/Community, cannot self-assign Admin/Moderator; integration tests pass. |
| PT-008 | Upgrade Public Homepage (`/`) & `/api/health` with real Supabase stats, featured/trending/recent projects, featured devs/creators, leaderboard preview, empty states | P0 | TODO | PT-005, PT-006 | All homepage numbers query real DB data; DB unavailability displays clear degraded banner rather than swallowing errors silently. |

---

## Milestone 2 — Developer Ecosystem & Directories

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-009 | Project Marketplace CRUD (`/projects/new`, `/projects/[slug]/edit`, API `GET/POST/PATCH/DELETE`) + Supabase Storage logo/banner upload | P1 | TODO | PT-005, PT-007 | Owners create/edit/publish/unpublish/soft-delete projects; non-owners get 403; MIME/size validated; URL schemes sanitized. |
| PT-010 | Unified Search & Filtering (`/projects` + PostgreSQL FTS + pagination + sort) | P1 | TODO | PT-009 | Keyword, category (12 categories), stack, dev status, availability filters + server pagination work cleanly. |
| PT-011 | Project Interactions (1-per-account Upvote, Bookmark, Follow, Roadmap Milestones, Report, Comments) | P1 | TODO | PT-009 | Authenticated interactions enforce uniqueness, RLS, rate limits; project votes grant 0 XP. |
| PT-012 | Searchable Developer Directory (`/developers`, `/u/[username]`) & Pump Creator Directory (`/creators`) | P1 | TODO | PT-007, PT-009 | Filterable by skills, stack, category, experience, availability, reputation; private fields never leaked. |
| PT-013 | GitHub Profile & Repository Ownership Verification | P1 | TODO | PT-007, PT-009 | Verifies actual GitHub login/repo permissions via OAuth/API; unverified repos never receive verified badge. |

---

## Milestone 3 — Collaboration Engine

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-014 | Collaboration & Agreement Schema (`collaborations`, `collaboration_participants`, `collaboration_proposals`, immutable `agreement_versions`, `collaboration_milestones`, `collaboration_activities`) + RLS | P1 | TODO | PT-005 | RLS restricts access to participants & admins; approved `agreement_versions` immutable by trigger/policy. |
| PT-015 | Collaboration Request, Revision Negotiation & Multi-Party Approval Workflow | P1 | TODO | PT-007, PT-014 | Developer/creator submit proposals, revise creating new versions, and each participant explicitly signs off before `ACCEPTED`/`ACTIVE`. |
| PT-016 | Collaboration Dashboard (`/collaborations`, `/collaborations/[id]`) with Overview, Agreement History diff/view, Milestones, Activity Timeline, Privacy Controls & Dispute trigger | P1 | TODO | PT-015 | Full interactive workflow tested via integration & security tests (no one-sided approval, no silent term edits). |

---

## Milestone 4 — Community, Messaging, Notifications & Dashboards

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-017 | Community System (`/community`) — Discussions, Questions, Polls, Replies, Reactions, Bookmarks, Mentions, Reports | P1 | TODO | PT-007 | Full CRUD + polls (1 vote/user) + moderation flags + FTS search. |
| PT-018 | Direct Messaging (`/messages`) via Supabase Realtime + Blocking & Reporting | P1 | TODO | PT-007 | Real-time 1:1 conversations, read receipts, unread count, blocked users cannot message; IDOR tests pass. |
| PT-019 | Notification Center (`/notifications` + navbar badge) & Extensible Notification Service | P1 | TODO | PT-015, PT-017, PT-018 | Real-time notifications for proposals, approvals, messages, comments, follows, milestones, announcements. |
| PT-020 | Role-Aware Personal Dashboard (`/dashboard`) | P1 | TODO | PT-009, PT-015, PT-018, PT-019 | Shows user's real projects, sent/received proposals, active collabs, saved projects, reputation, achievements, settings. |

---

## Milestone 5 — Pump.fun Assisted Launch System

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-021 | Nonce-Based Solana Wallet Verification (`wallets`, `wallet_verifications`, Ed25519 signature verification) | P1 | TODO | PT-007 | Nonce challenge expires, single-use, replay rejected; never asks for private keys/seed phrases. |
| PT-022 | Launch Directory (`/launches`, `/launches/[id]`) & Assisted Launch Workflow | P1 | TODO | PT-015, PT-021 | Launches require valid Solana mint/Pump.fun URL validation, collaborator confirmation for visibility, and explicit verification tier labels. |

---

## Milestone 6 — Reputation & Global Leaderboards

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-023 | Versioned Idempotent Reputation Ledger (`reputation_events`, `reputation_scores`, `achievements`, `user_achievements`, `leaderboard_snapshots`) | P1 | TODO | PT-011, PT-015 | Idempotency keys prevent double-scoring; anti-abuse rate limits & admin rollback work; unit tests verify scoring rules. |
| PT-024 | Multi-Category Global Leaderboard (`/leaderboard`) with Weekly/Monthly/All-Time & Score Breakdown | P1 | TODO | PT-023 | All 7 leaderboard categories + ranking explanation modals work from real DB aggregations. |

---

## Milestone 7 — Administration, Security Hardening & E2E Verification

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-025 | Admin & Moderator Console (`/admin`) — Reports, Moderation, Suspensions, Verifications, Featured Curation, Categories, Announcements, Disputes, Settings, Audit Logs | P1 | TODO | PT-017, PT-022, PT-023 | Non-admins strictly receive 403/RLS denial; every admin action writes an immutable `audit_logs` record. |
| PT-026 | Rate Limiting, Security Headers (CSP/HSTS), Security Test Suite & Playwright E2E Suite | P0 | TODO | PT-025 | All security & E2E suites pass across desktop/mobile; Supabase security & performance advisors clean. |

---

## Milestone 8 — Future Expansion Seams

| ID | Description | Priority | Status | Dependencies | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- |
| PT-027 | AI Matchmaker (explainable partner recommendations) | P2 | TODO | PT-015, PT-023 | Read-only recommendations with human-readable explanations; never auto-approves proposals. |
| PT-028 | Project Health Score (documentation, repo, demo, milestone signals) | P2 | TODO | PT-013, PT-023 | Transparent health breakdown decoupled from token price. |
| PT-029 | Hackathons, Grants & Organizations | P2 | TODO | PT-025 | Dedicated domain modules & RLS tables without core rewrites. |
| PT-030 | Public Developer API (`/api/v1`), API Keys, SDK & On-Chain Reputation Attestations | P2 | TODO | PT-026 | Scoped API keys, rate limits, docs, zero PII on-chain. |
