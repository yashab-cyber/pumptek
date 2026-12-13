# AGENTS.md — PumpTek Engineering & Autonomous Agent Instructions

> **Mandatory pre-read:** Every coding agent and contributor must read this file (`AGENTS.md`), `GEMINI.md` (if applicable), `ARCHITECTURE.md`, `DATABASE.md`, `TASKS.md`, and `ROADMAP.md` before modifying code.

---

## 1. Product Vision

**PumpTek** (*"Where Technology Meets Crypto."* / *"Build Technology. Launch Culture."*) is a production-grade Web3 developer collaboration ecosystem connecting two communities:

1. **Technology Developers** building real software, AI tools, infrastructure, mobile/web applications, robotics, cybersecurity, and open-source projects.
2. **Pump.fun Creators** bringing launch expertise, community building, culture, and launch strategy.

### Core Philosophy
- Prioritize **real technology**, **genuine collaboration**, **transparent agreements**, **open-source development**, **community participation**, and **contribution-based reputation**.
- **Never** position PumpTek as guaranteeing token success, investment returns, token appreciation, or financial outcomes.
- **Non-custodial assisted launch model:** PumpTek does not ask for private keys or seed phrases, never custody user funds, and never executes token launches without explicit multi-party agreement and user action.

---

## 2. Project Architecture & Technology Stack

PumpTek uses a **modular monolith** architecture built on **Next.js App Router** backed by **Supabase** as the unified backend data, authentication, realtime, and storage platform.

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15+ (App Router, Server Components, Server Actions & Route Handlers) |
| Language | TypeScript (strict mode enabled) |
| Styling & UI | Tailwind CSS, custom PumpTek design system, `lucide-react`, Radix/shadcn primitives |
| Database | Supabase PostgreSQL with Row Level Security (RLS), SQL migrations (`supabase/migrations/`), PostgreSQL Full-Text Search |
| Authentication | Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) — GitHub OAuth, Email/Magic Link, plus server-verified Solana wallet linking |
| Realtime | Supabase Realtime (Postgres Changes & Broadcast) for messaging, notifications, collaboration activity |
| Storage | Supabase Storage (`avatars`, `project-media`, `attachments`) with MIME/size validation and RLS policies |
| Validation | Zod (shared request/form validation schemas) |
| Testing | Vitest, React Testing Library, Playwright (E2E), security/authorization integration tests |

*Note on legacy starter files:* The initial scaffold included Prisma + NextAuth stubs (`prisma/schema.prisma`, `auth.ts`). Architecture Decision `ADR-001` migrates persistence and auth to Supabase (`@supabase/ssr` + SQL migrations + RLS). Do not reintroduce local PostgreSQL daemons or duplicate auth layers.

---

## 3. Folder & Domain Conventions

Organize the repository around clean domain boundaries rather than monolithic page files:

```text
/
├── app/                      # Next.js App Router routes & API handlers
│   ├── (public)/             # Discovery, home, projects, directories, launches, community, leaderboard
│   ├── (auth)/               # Login, register, OAuth callbacks, onboarding
│   ├── dashboard/            # Role-aware authenticated workspace
│   ├── collaborations/       # Collaboration workspaces & proposal review
│   ├── messages/             # Direct messaging & notifications
│   ├── admin/                # Admin & moderator console (strict server RBAC)
│   └── api/                  # REST API route handlers (validated with Zod)
├── components/
│   ├── ui/                   # Reusable design-system primitives (Button, Input, Card, Dialog, Badge, Skeleton, Toast, EmptyState)
│   ├── layout/               # Navbar, MobileNav, Sidebar, Footer
│   └── <domain>/             # Domain-specific UI components (projects, collaborations, community, wallet, etc.)
├── lib/
│   ├── supabase/             # browser client, server SSR client, middleware helper, admin client (env-guarded)
│   ├── validation/           # Zod schemas & URL/address sanitizers
│   ├── security/             # Rate limiting, nonce generation/verification, RBAC guards, audit helpers
│   ├── services/             # Typed server-side domain services (projects, collaborations, reputation, notifications, launches)
│   └── utils.ts              # Pure shared utilities
├── types/                    # Generated Supabase types & domain types
├── supabase/
│   └── migrations/           # Chronological SQL migrations (synced with remote Supabase project)
└── tests/
    ├── unit/                 # Pure logic (reputation, state machines, validation, wallet crypto)
    ├── integration/          # API & service boundary tests
    ├── security/             # Auth bypass, IDOR, role escalation, signature replay tests
    └── e2e/                  # Playwright user journeys
```

---

## 4. Coding Standards

1. **Strict TypeScript:** Never suppress type errors with `@ts-ignore` or `any` in production code. Keep `experimental.typedRoutes` satisfied cleanly.
2. **Readable formatting:** Never write minified single-line source files. Format cleanly with clear structure, shallow nesting, and early returns.
3. **No logic duplication:** Extract shared validation, query builders, authorization guards, and UI primitives into `lib/` or `components/ui/`.
4. **No silent error swallowing:** Never wrap database queries in empty `try {} catch {}` blocks that disguise infrastructure failures as empty user data. Log structured errors server-side and render explicit error states or unavailable banners.
5. **No fake functionality:** Never ship decorative buttons, fake success toasts, hardcoded counters, or simulated API responses. If an external integration requires missing credentials, implement the typed boundary, document the env var, and render an explicit unavailable/configuration state.
6. **Docstrings & Comments:** Document public domain services, complex invariants (state transitions, cryptographic verification, RLS assumptions), and the *why* behind non-obvious decisions. Preserve existing accurate comments and docstrings.

---

## 5. Security Requirements

Security is a first-class requirement across UI, API, and database layers:

- **Server-derived identity:** Never trust client-supplied `userId`, `role`, `reputation`, `verified` flags, or `agreementConfirmed` booleans. Always derive the caller via Supabase Auth (`supabase.auth.getUser()` — never `getSession()` alone on the server for authorization).
- **Defense in depth (API + RLS):** Enforce RBAC and resource ownership in Next.js server handlers/services **and** enforce Row Level Security (RLS) on every table in Supabase PostgreSQL.
- **Admin protection:** `ADMIN` and `MODERATOR` roles may only be granted by existing admins via audited server operations or database migrations—never self-assigned on signup/onboarding.
- **Solana wallet verification:**
  - Never request or store private keys or seed phrases.
  - Use a server-issued single-use cryptographic nonce with expiration and domain binding (`Sign-In` / challenge message).
  - Verify Ed25519 signatures server-side before marking a wallet verified.
  - Prevent signature replay by invalidating nonces upon verification or expiry.
- **Collaboration agreement integrity:**
  - Never mutate an approved agreement in place.
  - Store immutable `agreement_versions` records with explicit per-participant approval records and timestamps.
  - Require explicit approval from all required participants before transitioning to `ACCEPTED`/`ACTIVE` or making collaborations/launches public.
- **Input & URL sanitization:** Validate all inputs with Zod. Reject non-`https:`/`http:` URLs (blocking `javascript:`, `data:`, etc.). Sanitize rendered user text (never use `dangerouslySetInnerHTML` on unvalidated markdown/HTML).
- **Rate limiting & Abuse prevention:** Rate-limit auth, messaging, comments, voting, project creation, wallet challenges, and reporting endpoints. Log sensitive actions (`role_change`, `moderation_action`, `account_suspend`, `agreement_approve`, `reputation_rollback`) to `audit_logs`.
- **Secrets:** Never commit `.env` or secret keys. Never expose `SUPABASE_SERVICE_ROLE_KEY` to client components or `NEXT_PUBLIC_*` variables.

---

## 6. Database Rules

1. **All DDL via SQL migrations:** Store every schema, index, function, trigger, and RLS policy change in `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql` and apply via Supabase MCP `apply_migration` (or Supabase CLI).
2. **RLS everywhere:** Every new table in `public` must immediately enable `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` with explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies.
3. **Never write destructive migrations casually:** Preserve existing user data; use additive migrations, backfills, and soft deletion (`deleted_at`) for user-facing entities where auditability matters.
4. **Avoid N+1 queries:** Use explicit joins/selects, pagination (`range`/cursor), and composite indexes aligned with query filters/sorts.
5. **Keep `DATABASE.md` and generated types updated:** Re-run Supabase type generation after every migration.

---

## 7. API Conventions

- Base path: `/api/...` (and `/api/v1/...` for future versioned public API).
- Validation: Parse body/query with Zod `.safeParse()`; return HTTP `400` with `{ error, code: 'VALIDATION_ERROR', issues }` on failure.
- Standard responses:
  - Success: `{ data, meta? }`
  - Error: `{ error: string, code: string, issues?: unknown }`
- Status codes: `200` OK, `201` Created, `400` Validation Error, `401` Unauthenticated, `403` Forbidden, `404` Not Found, `409` Conflict (state/duplicate), `429` Rate Limited, `500` Internal Error (no stack trace leaks).
- Pagination: Support `page` / `limit` (capped, e.g., max 50) or cursor pagination and return `{ total, page, limit, hasMore }`.
- Update `API.md` whenever endpoints are added or changed.

---

## 8. UI/UX Rules

- **Design Tokens:**
  - Background: `#080B12`
  - Surface: `#101722`
  - Elevated Surface: `#151F2C`
  - Primary Accent: `#42E6C0`
  - Secondary Accent: `#7589FF`
  - Primary Text: `#F5F7FA`
  - Secondary Text: `#94A3B8`
  - Border: `#263243`
- **Principles:** Premium, technical, minimal, accessible, mobile-first.
- **Avoid:** Excessive neon, heavy glassmorphism clutter, giant empty hero gaps, generic AI dashboard boilerplate, fake metrics, or decorative animations.
- **Required States:** Every interactive view must handle **loading** (skeletons), **empty**, **error**, **validation**, and **success** (inline + toast) states, with confirmation dialogs for destructive actions.

---

## 9. Testing & Verification Requirements

- Unit tests (`vitest`) for reputation rules, collaboration state machine transitions, permission checks, Zod validators, and Solana wallet signature verification.
- Integration tests for API handlers, ownership enforcement, and agreement versioning.
- Security tests verifying unauthorized mutations, cross-user message access, role escalation, and wallet signature replay fail with `401`/`403`/`409`.
- E2E tests (`playwright`) for core user flows on desktop and mobile viewports.
- Before claiming any task complete, run:
  - `npx tsc --noEmit`
  - `npm run lint`
  - `npm test` (unit/integration)
  - `npm run build`

---

## 10. Git, Documentation & Modification Rules

- **Git conventions:** Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `sec:`). Small, reviewable commits. Never commit `.env` or secrets.
- **Modifying existing features:** Inspect existing callers, DB constraints, and tests first. Extend working modules cleanly; do not build a second parallel implementation of the same domain.
- **Rules against unnecessary rewrites:** Only refactor when fixing real bugs, unifying duplicated logic, or migrating away from superseded stubs (`ADR-001`).
- **Required doc updates per task:**
  - Update `TASKS.md` (status, notes).
  - Update `ROADMAP.md` when milestone features move status (never mark complete without verification).
  - Update `CHANGELOG.md` for meaningful user-facing/architectural changes.
  - Record significant technical choices in `DECISIONS.md`.
  - Update `API.md` and `DATABASE.md` for endpoint/schema changes.

---

## 11. Definition of Done

A feature is complete **only** when:
1. UI is implemented and responsive (desktop, tablet, mobile).
2. Backend logic & database integration work against real Supabase tables/RPCs.
3. Authentication, role permissions, ownership checks, and RLS policies are enforced.
4. All inputs are validated with Zod; errors are handled gracefully.
5. Loading, empty, error, and confirmation/success states exist.
6. Automated tests are written and pass (`tsc`, `lint`, `test`, `build`).
7. Documentation (`TASKS.md`, `ROADMAP.md`, `API.md`, `DATABASE.md`, `CHANGELOG.md`) is updated.
8. No critical security vulnerabilities or leftover `TODO` stubs for essential behavior remain.
