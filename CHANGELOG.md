# CHANGELOG.md — PumpTek Changelog

All notable changes to PumpTek are documented in this file.

---

## [0.2.0-supabase-platform] - 2026-12-14

### Removed
- Removed local PostgreSQL / Prisma / NextAuth starter stubs (`prisma/`, `auth.ts`, `lib/db.ts`, `app/api/auth/`, `components/navbar.tsx`) and uninstalled `prisma`, `@prisma/client`, `next-auth`, `@auth/prisma-adapter` in accordance with `ADR-001`.

### Added & Changed
- **Supabase Platform Integration (`yvicqioacuctflpxhytu`):** Added `@supabase/supabase-js` and `@supabase/ssr` client layers (`lib/supabase/{env,client,server,middleware,admin}.ts`, `middleware.ts`), applied 8 SQL migrations (`20261214000100`–`20261214000800`) covering identity/RBAC, project marketplace, collaboration engine, wallets/launches, community/realtime messaging/notifications, reputation/moderation/storage buckets, covering FK indexes, and `anon` RLS predicate grants; generated `types/database.ts`.
- **Application Modules Implemented (Milestones 1–7 Core):**
  - Design system primitives (`components/ui/*`), dark palette tokens (`#080B12`/`#101722`/`#151F2C`/`#42E6C0`/`#7589FF`), responsive Navbar + mobile drawer.
  - Auth & Profiles (`/login`, `/register`, `/onboarding`, `/u/[username]`, `/api/profiles/me`, `/api/uploads/media`).
  - Project Marketplace & Directories (`/projects/**`, `/developers`, `/creators`, `GET/POST/PATCH/DELETE` CRUD, FTS search, votes, bookmarks, follows, milestones, GitHub API check).
  - Collaboration Engine (`/collaborate`, `/collaborations/**`) with immutable `agreement_versions`, per-party approvals, mutual publication consent, milestones, and realtime timeline updates.
  - Community, Messaging & Notifications (`/community/**`, `/messages`, `/notifications`, `/dashboard`, polls, reactions, user blocking).
  - Non-custodial Solana Wallet Challenge/Ed25519 Verify (`/api/wallets/**`), Launch Directory (`/launches/**`), Idempotent Reputation Ledger + 7-category Leaderboard (`/leaderboard`), and Admin/Moderator Console (`/admin`).
- **Tooling & Verification:** Configured native ESLint 9 flat config (`eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`), Vitest unit/security/live-Supabase RLS integration tests (`tests/unit/*`, `tests/security/*`, `tests/integration/supabase-rls.test.ts`), Next 15.5 top-level `typedRoutes`, and resolved React Hook state-in-effect warnings.

---

## [0.1.0-audit] - 2026-12-14

### Audited
- Inspected initial Next.js 15 / React 19 / TypeScript starter repository (`app/`, `components/`, `lib/`, `prisma/`, `auth.ts`, `package.json`).
- Identified gaps: missing `.env`, missing ESLint configuration, `TS2322` error in `components/navbar.tsx` under `typedRoutes`, starter Prisma/NextAuth stubs requiring migration to Supabase (per user direction), and unimplemented interactive workflows across marketplace, collaborations, directories, community, messaging, launches, reputation, and admin.
- Verified connected Supabase project (`dmobvhevocjpryupnnqk`) is currently paused and awaiting restoration before schema inspection and migrations.

### Added
- Established permanent coding-agent and engineering documentation suite at repository root:
  - `AGENTS.md`, `GEMINI.md`, `ARCHITECTURE.md`, `DATABASE.md`, `ROADMAP.md`, `TASKS.md`, `DECISIONS.md`, `SECURITY.md`, `API.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, and expanded `README.md`.
- Updated `.env.example` for Supabase configuration (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, optional `SOLANA_RPC_URL`).
