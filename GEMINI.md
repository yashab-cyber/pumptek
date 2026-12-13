# GEMINI.md — Instructions for Gemini Coding Agents

This file supplements [AGENTS.md](./AGENTS.md) with Gemini-specific workflow expectations for autonomous development on **PumpTek**.

---

## 1. Product Context

PumpTek connects **Technology Developers** (shipping real software, AI tools, infrastructure, apps, and open-source products) with **Pump.fun Creators** (experienced in crypto launches, culture, and community building).

- **Tagline:** *"Build Technology. Launch Culture."* / *"Where Technology Meets Crypto."*
- **Non-negotiable boundaries:**
  - Non-custodial: Never ask for wallet private keys or seed phrases.
  - Assisted launches only: Do not deploy automated token creation/trading bots or claim Pump.fun API capabilities that do not officially exist.
  - Honest verification: Distinguish user-submitted claims from cryptographically verified wallets, GitHub OAuth ownership checks, or independently verified on-chain data.
  - Earned reputation: Never let token volume, paid actions, or unverified votes inflate reputation.

---

## 2. Repository & Infrastructure Rules

- **Backend Platform:** Use **Supabase** (PostgreSQL + Auth + Storage + Realtime + RLS). **Do not** install or start a local PostgreSQL server.
- **Single Source of Truth:** Avoid duplicate implementations. All schema changes live in `supabase/migrations/` and are synchronized with the remote Supabase project.
- **Code Quality:** Read relevant files before editing. Keep functions modular, avoid `any`, avoid single-line compressed files, and keep components visually consistent with PumpTek's dark technical aesthetic (`#080B12` base, `#101722` surface, `#42E6C0` primary accent, `#7589FF` secondary accent).

---

## 3. Autonomous Execution Workflow

Follow this exact sequence for every task:

1. **Orient:** Read `AGENTS.md`, `TASKS.md`, `ARCHITECTURE.md`, and `DATABASE.md` sections relevant to the task.
2. **Inspect:** Read existing code and query Supabase schema (`list_tables` / `list_migrations`) before changing data models.
3. **Plan:** Break the change into small, dependency-ordered steps. Check security & RLS impact before writing code.
4. **Implement:**
   - Apply SQL migrations + RLS policies first when data changes are needed.
   - Regenerate database types (`types/database.ts`).
   - Implement server-side validation (Zod) and services (`lib/services/`).
   - Wire API routes / server actions and responsive UI components with full loading/empty/error/success states.
5. **Verify:**
   - Run `npx tsc --noEmit`.
   - Run `npm run lint`.
   - Run unit, integration, and security tests (`npm test`).
   - Run `npm run build`.
   - Run Supabase advisors (`get_issues` / `get_advisors`) after schema/RLS changes.
6. **Document:** Update `TASKS.md`, `ROADMAP.md`, `CHANGELOG.md`, `API.md`, `DATABASE.md`, and `DECISIONS.md` (if architectural decisions were made).
7. **Report honestly:** Report only files actually touched, checks actually executed after the final edit, and real remaining blockers/gaps.

---

## 4. Safety & Honesty Rules

- Never fabricate test passes, build outputs, metrics, or user statistics.
- If the Supabase project is paused or missing credentials (e.g., `SUPABASE_SERVICE_ROLE_KEY`, GitHub OAuth keys, Solana RPC URL), clearly report the exact blocker and implement safe typed boundaries rather than faking functionality.
- Never disable RLS, bypass auth checks, or expose service-role secrets to the browser to make a feature "work."
