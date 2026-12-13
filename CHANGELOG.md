# CHANGELOG.md — PumpTek Changelog

All notable changes to PumpTek are documented in this file.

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
