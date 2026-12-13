# TESTING.md — PumpTek QA, Testing & Verification Guide

PumpTek enforces automated static analysis, unit/security tests, and live database boundary checks before features or pull requests are marked complete.

---

## 1. Automated Verification Suite

| Check | Command | Purpose | Current Files |
| --- | --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | Strict type validation across App Router routes, typedRoutes, and Supabase `Database` types | [tsconfig.json](./tsconfig.json) |
| ESLint 9 | `npm run lint` | Code quality, React Hooks correctness, Next.js Core Web Vitals, `no-explicit-any: error` | [eslint.config.mjs](./eslint.config.mjs) |
| Vitest Suite | `npm test` | Runs all unit, security guard, and live Supabase RLS tests non-interactively | [vitest.config.ts](./vitest.config.ts) |
| Production Build | `npm run build` | Verifies Next.js server/client bundles, middleware, and route manifests | [next.config.ts](./next.config.ts) |

---

## 2. Test Coverage Map

### Unit Tests (`tests/unit/`)
- [tests/unit/solana.test.ts](./tests/unit/solana.test.ts): Base58 encode/decode roundtrips, invalid address rejection, canonical verification message formatting, and real Ed25519 signature verification (valid keypair passes; tampered message or mismatched keypair fails).
- [tests/unit/validation.test.ts](./tests/unit/validation.test.ts): Zod sanitization blocking `javascript:`/`data:` URLs, enforcing collaboration proposal constraints, launch `https://pump.fun/...` rules, and valid Base58 mint validation.
- [tests/unit/reputation.test.ts](./tests/unit/reputation.test.ts): Versioned XP rules, level progression math, and explicit guarantees that project votes grant `0` XP and token metrics never grant XP.

### Security & Authorization Tests (`tests/security/`)
- [tests/security/api-guards.test.ts](./tests/security/api-guards.test.ts): Verifies unauthenticated requests fail (`401`), non-admin users receive `403` on `/api/admin/*`, and consumed/replayed Solana wallet verification nonces fail with `409 CONFLICT`.

### Live Supabase RLS Integration Tests (`tests/integration/`)
- [tests/integration/supabase-rls.test.ts](./tests/integration/supabase-rls.test.ts): Connects to Supabase via `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (skipped automatically only if env vars are absent) to verify:
  - Anonymous `SELECT` works across public discovery tables (`project_categories`, `feature_flags`, `users`, `developer_profiles`, `creator_profiles`, `projects`, `collaborations`, `token_launches`, `discussions`, `reputation_scores`, `wallets`) without SQLSTATE `42501`.
  - Anonymous reads return `[]` on private tables (`messages`, `notifications`, `audit_logs`, `wallet_verifications`).
  - Anonymous writes to `public.projects` fail immediately under RLS.

---

## 3. Release Verification Checklist (Before Merge / Deployment)

1. Run full check pipeline after the final edit:
   ```bash
   npx tsc --noEmit && npm run lint && npm test && npm run build
   ```
2. If any SQL migration changed: verify Supabase Security & Performance Advisors (`get_advisors`), regenerate [types/database.ts](./types/database.ts), and confirm all 8+ migrations are applied cleanly.
3. Verify `.env` and test secrets remain untracked (`git status --short`).

---

## 4. Planned E2E Expansion (`PT-026`)
- Browser-driven Playwright suites covering desktop (`1280×800`) and mobile (`390×844`) viewports:
  - Onboarding flow & profile update persistence
  - Project create -> upload media -> publish -> vote/bookmark/comment
  - Collaboration proposal -> counter-revision -> mutual approval -> publication consent
  - Direct messaging & user block flow
  - Assisted launch submission & verification-tier display
