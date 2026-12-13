# DECISIONS.md — Architecture Decision Records (ADRs)

---

## ADR-001: Supabase as Unified Data, Auth, Realtime, and Storage Platform
- **Date:** 2026-12-14
- **Status:** Accepted
- **Context:** The starter scaffold included a generic local PostgreSQL + Prisma + NextAuth (GitHub-only) template. Project direction explicitly mandates using **Supabase** for database, authentication, and platform services rather than running local PostgreSQL.
- **Decision:** Adopt `@supabase/supabase-js` + `@supabase/ssr` with Supabase PostgreSQL, Supabase Auth (GitHub OAuth + Email/Magic Link), Supabase Storage, Supabase Realtime, and SQL migrations under `supabase/migrations/` backed by Row Level Security (RLS). Remove duplicate Prisma/NextAuth runtime dependencies once migrated.
- **Alternatives Considered:**
  - Keeping Prisma alongside Supabase Auth: Rejected because running two schema/migration pipelines (`prisma migrate` vs Supabase `auth`/`storage` schemas and RLS policies) creates drift and requires direct DB superuser credentials across every environment.
- **Consequences:** All database access is governed by explicit SQL migrations + RLS + generated TypeScript types (`types/database.ts`), giving database-level security enforcement alongside API/service validation.

---

## ADR-002: Modular Monolith in Next.js App Router
- **Date:** 2026-12-14
- **Status:** Accepted
- **Context:** PumpTek has 10 interconnected product domains (Discovery, Marketplace, Collaboration Engine, Assisted Launch Directory, Directories, Reputation, Community, Messaging, Dashboards, Admin) and future expansion goals.
- **Decision:** Build a single Next.js App Router application structured into isolated domain services (`lib/services/<domain>.ts`) and Zod schemas (`lib/validation/<domain>.ts`) rather than splitting into multiple microservices prematurely.
- **Alternatives Considered:** Separate Express/NestJS/Fastify backend services. Rejected due to deployment complexity, duplicated type contracts, and unnecessary network hops at current scale.
- **Consequences:** Faster development, atomic transactions via Postgres RPCs, and clean module seams if dedicated workers or a public API gateway are extracted later.

---

## ADR-003: Nonce-Verified Solana Wallets & Non-Custodial Assisted Launches
- **Date:** 2026-12-14
- **Status:** Accepted
- **Context:** Crypto creator profiles and Pump.fun launches require high trust without introducing custodial risk or fake verification claims.
- **Decision:** Never collect seed phrases or private keys, never execute automated token launches/trades, verify Solana wallet ownership strictly via single-use server-issued nonces and server-side Ed25519 signature verification, and explicitly classify every launch record by provenance (`USER_SUBMITTED`, `WALLET_SIGNED`, `ONCHAIN_VERIFIED`, `EXTERNAL_INTEGRATION`).
- **Alternatives Considered:** Storing plain text wallet addresses as "verified" or automating Pump.fun transactions on users' behalf. Rejected on security, fraud, and regulatory grounds.
- **Consequences:** Clear trust boundaries and honest verification badges across directories and launch pages.

---

## ADR-004: Immutable Agreement Snapshots for Collaborations
- **Date:** 2026-12-14
- **Status:** Accepted
- **Context:** Developers and creators negotiate responsibilities, launch strategies, timelines, and proposed allocations before going public. Mutable shared text fields could allow silent post-approval tampering.
- **Decision:** Model each revision as an immutable `agreement_versions` row (`version_number`, full structured terms, per-party approval timestamps/actor IDs). Any change after review creates a new version and resets unapproved participant sign-offs; approved versions are locked.
- **Alternatives Considered:** Single mutable `terms_summary` column on `collaborations`. Rejected because silent edits destroy partner trust and auditability.
- **Consequences:** Full audit trail for disputes, accurate public attribution, and transparent mutual consent.

---

## ADR-005: Versioned, Idempotent, Non-Purchasable Reputation System
- **Date:** 2026-12-14
- **Status:** Accepted
- **Context:** Leaderboards and reputation drive discovery trust and can easily be gamed via vote rings, spam comments, or token price hype.
- **Decision:** Compute reputation strictly through an append-only `reputation_events` ledger with `idempotency_key`, `rule_version`, rate limits, and admin rollback capability. Project upvotes, paid actions, and token market cap/volume do **not** award reputation.
- **Alternatives Considered:** Mutable `user.reputation += N` increments scattered in route handlers. Rejected due to race conditions, duplicate scoring, and inability to audit or roll back abuse.
- **Consequences:** Reproducible rankings, transparent score explanations, and strong anti-abuse controls.
