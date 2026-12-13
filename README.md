# PumpTek

> **Where Technology Meets Crypto.** · *Build Technology. Launch Culture.*

**PumpTek** is a full-stack Web3 developer & creator collaboration ecosystem connecting **Technology Developers** (building AI products, developer tools, mobile/web apps, infrastructure, cybersecurity, robotics, and open-source software) with **Pump.fun Creators** (bringing crypto launch expertise, culture, and community growth).

Instead of disconnected launches without real software or builders struggling without distribution, PumpTek provides structured project discovery, immutable multi-party collaboration agreements, non-custodial wallet attribution, and earned contribution-based reputation.

> **Important Trust & Non-Custodial Disclaimer:**  
> PumpTek is a collaboration, discovery, and reputation platform—**not** a financial exchange, custody provider, legal escrow, or token trading bot. PumpTek **never** requests private keys or wallet recovery seed phrases, never custody user funds, never guarantees token success or financial returns, and is not affiliated with Pump.fun.

---

## Documentation Index

| Document | Audience | Purpose |
| --- | --- | --- |
| [PRD.md](./PRD.md) | Product, Engineering & Contributors | Product vision, personas, functional/non-functional requirements, trust boundaries |
| [TRD.md](./TRD.md) | Engineering & Security Reviewers | Technical design, RPC atomicity, Ed25519 cryptography, SSR/RLS/Storage guarantees |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Architects & Developers | Modular monolith layout, Mermaid architecture & sequence flows |
| [DATABASE.md](./DATABASE.md) | Database & Backend Engineers | Supabase PostgreSQL schema, 8 applied migrations, RLS, FTS, Realtime, Storage |
| [API.md](./API.md) | Backend & API Consumers | REST API endpoints (`app/api/**`), validation envelopes, error codes, auth guards |
| [SECURITY.md](./SECURITY.md) | Security Engineers & Reporters | Threat model, non-custodial invariants, secret hygiene, vulnerability disclosure |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | DevOps & Maintainers | Supabase provisioning, env vars matrix, Next.js build & health verification |
| [RUNBOOK.md](./RUNBOOK.md) | Moderators, Admins & On-Call | Moderation queues, rollbacks, incident procedures, troubleshooting |
| [TESTING.md](./TESTING.md) | QA & Engineers | Unit, security guard, and live Supabase RLS suites + release checklist |
| [ROADMAP.md](./ROADMAP.md) & [TASKS.md](./TASKS.md) | Contributors & Agents | Milestone completion status (Milestones 1–8) & task backlog (`PT-001`–`PT-030`) |
| [DECISIONS.md](./DECISIONS.md) | Architects | Architecture Decision Records (`ADR-001` through `ADR-005`) |
| [AGENTS.md](./AGENTS.md) & [GEMINI.md](./GEMINI.md) | Autonomous Coding Agents | Permanent repository rules, code quality standards, verification workflow |
| [CONTRIBUTING.md](./CONTRIBUTING.md) & [CHANGELOG.md](./CHANGELOG.md) | Open Source Contributors | PR conventions, commit guidelines, chronological release log |

---

## Platform Capabilities & Routes

| Module | Routes | Key Implemented Features |
| --- | --- | --- |
| **Discovery & Health** | `/`, `/api/health` | Real PostgreSQL counts, featured/trending/recent projects, featured developers & creators, active platform announcements, explicit empty & error states |
| **Project Marketplace** | `/projects`, `/projects/new`, `/projects/[slug]`, `/projects/[slug]/edit` | 12 standardized categories, 7 development statuses, 5 availability options, FTS + filters + pagination, Supabase Storage uploads (`2MB`/`5MB`), 1-per-account votes (0 XP), bookmarks, follows, roadmap milestones, comments, GitHub REST API check |
| **Collaboration Engine** | `/collaborate`, `/collaborations`, `/collaborations/new`, `/collaborations/[id]` | Structured proposals (`UNVERIFIED_OFF_PLATFORM` terms notice), immutable `agreement_versions` snapshots, per-party approvals, mutual `public_publication_consent`, milestones, realtime timeline, dispute/cancel transitions |
| **Directories & Profiles** | `/developers`, `/creators`, `/u/[username]`, `/onboarding` | Role-aware profiles (`DEVELOPER`, `CREATOR`, `COMMUNITY`), skill/stack/category filters, verified badges, public-only wallet visibility, follow & block controls |
| **Wallets & Assisted Launches** | `/launches`, `/launches/new`, `/launches/[id]` | Non-custodial nonce challenge (`/api/wallets/challenge`), Ed25519 verification (`/api/wallets/verify`), replay protection (`409`), Base58 Solana mint & `https://pump.fun/...` validation, collaborator gating, provenance badges |
| **Reputation & Leaderboards** | `/leaderboard`, `/api/leaderboard` | Append-only idempotent `reputation_events`, daily caps, 7 categories (`Top Developers`, `Top Pump Creators`, `Top Projects`, `Top Collaborators`, `Rising Stars`, `Community Contributors`, `Monthly Champions`), Weekly / Monthly / All-Time windows |
| **Community, Messaging & Dashboard** | `/community`, `/community/[id]`, `/messages`, `/notifications`, `/dashboard` | Discussions, 1-vote polls, replies, reactions, bookmarks, Realtime 1:1 conversations + user blocking, live notification bell, role-aware personal workspace |
| **Governance, Trust & Support** | `/admin`, `/help`, `/privacy`, `/terms` | Moderator/Admin queue (reports, suspensions, featured curation, announcements, reputation rollbacks, `audit_logs`), searchable Help Center, Privacy Policy, Terms of Service |

---

## Architecture & Technology Stack

PumpTek uses a **modular monolith** architecture built with Next.js App Router backed exclusively by **Supabase** (no separate local PostgreSQL daemon):

| Layer | Technology |
| --- | --- |
| Framework | Next.js `15` (App Router, `typedRoutes: true`), React `19`, TypeScript (strict mode) |
| Styling & Icons | Tailwind CSS `3.4`, PumpTek dark design tokens (`#080B12` base, `#101722` surface, `#42E6C0` mint, `#7589FF` indigo), `lucide-react` |
| Database | Supabase PostgreSQL (`auth.users`, `public`, non-exposed `private` schema), Row Level Security (RLS), GIN `tsvector` FTS, transactional SQL RPCs |
| Auth | Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) — Email/Password, Magic Link, GitHub OAuth |
| Storage & Realtime | Supabase Storage (`avatars`, `project-media`) + Supabase Realtime (`messages`, `notifications`, `collaboration_activities`) |
| Validation & Security | Zod schemas, Ed25519 verification (`node:crypto`), HTTP security headers, per-endpoint rate limiting |
| Testing & Linting | Vitest `5`, Testing Library, ESLint `9` flat config (`eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`) |

---

## Trust, Verification & Earned Reputation Model

### Verification Provenance Tiers
PumpTek never labels self-entered claims as verified:
1. `USER_SUBMITTED` — Submitted by an authenticated participant; no cryptographic or third-party check completed.
2. `WALLET_SIGNED` — Proven via single-use 5-minute nonce challenge + server-verified Ed25519 Solana signature.
3. `ONCHAIN_VERIFIED` — Independently confirmed via read-only Solana RPC state (supported architecture boundary via `SOLANA_RPC_URL`).
4. `EXTERNAL_INTEGRATION` — Reserved for future official external metadata integrations.

### Earned Reputation Rules (`v1`)
| Action | Points / XP | Limit |
| --- | --- | --- |
| `PROJECT_PUBLISHED` | `+25` | Once per published public project |
| `COLLABORATION_COMPLETED` | `+50` | Once per required participant per completed collaboration |
| `MILESTONE_COMPLETED` | `+15` | Once per completed collaboration milestone |
| `DISCUSSION_PUBLISHED` | `+5` | Max `3` per day |
| `COMMENT_PUBLISHED` | `+2` | Max `5` per day |

- Project upvotes grant **`0` XP**.
- Token volume, market cap, and paid actions never grant XP.
- Administrators can roll back abusive events via audited ledger reversals (`admin_rollback_reputation_event`).

---

## Repository Structure

```text
/
├── app/                     # Next.js App Router pages & REST API routes (app/api/**)
│   ├── admin/               # Admin & moderator governance console
│   ├── auth/                # OAuth callback, email confirmation & signout routes
│   ├── collaborations/      # Proposal creation & immutable agreement workspace
│   ├── community/           # Discussions, Q&A & polls
│   ├── dashboard/           # Authenticated personal workspace
│   ├── developers/ & creators/
│   ├── help/, privacy/, terms/
│   ├── launches/, leaderboard/, messages/, notifications/
│   ├── projects/            # Marketplace catalog, creation, detail & edit views
│   └── u/[username]/        # Public user profile view
├── components/              # Design-system primitives (ui/) & domain client components
├── lib/
│   ├── security/            # Auth actor resolution, rate limiting, Ed25519 Solana checks
│   ├── services/            # Server data queries & domain logic
│   ├── supabase/            # SSR, browser, middleware & env-guarded admin clients
│   └── validation/          # Shared Zod input & URL sanitization schemas
├── supabase/migrations/     # Chronological SQL migrations (000100 through 000800)
├── tests/                   # unit/, security/, and live Supabase RLS integration tests
└── types/database.ts        # Generated Supabase PostgreSQL TypeScript definitions
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `20.9+` and `npm`
- An active **Supabase** project (do not install or run a local PostgreSQL server)

### 2. Install & Configure Environment
```bash
git clone https://github.com/yashab-cyber/pumptek.git
cd pumptek
npm install
cp .env.example .env
```

Set at minimum inside `.env`:
- `NEXT_PUBLIC_APP_URL="http://localhost:3000"`
- `NEXT_PUBLIC_SUPABASE_URL="https://<your-project-ref>.supabase.co"`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."` *(or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)*

Optional server-only configuration:
- `SUPABASE_SERVICE_ROLE_KEY`: Enables persistent `WALLET_SIGNED` updates in `/api/wallets/verify` and `github_verified` persistence in `/api/projects/[id]/verify-github`. Without it, those privileged endpoints explicitly return `503 SERVER_CONFIG_REQUIRED` rather than faking verification.
- `GITHUB_TOKEN`: Increases GitHub REST API rate limits for repo ownership checks.
- `SOLANA_RPC_URL`: Read-only Solana RPC endpoint for future on-chain verification enrichment.

### 3. Configure Supabase Auth & Schema
1. Apply all SQL migrations under `supabase/migrations/` (`20261214000100` through `20261214000800`).
2. In your Supabase Dashboard under **Authentication → Providers**, enable **Email** and optionally **GitHub OAuth** (`https://<your-project-ref>.supabase.co/auth/v1/callback`).
3. Allowlist `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/confirm` under **Authentication → URL Configuration**.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment and first-admin promotion SQL.

### 4. Run & Verify
```bash
npm run dev          # Start development server at http://localhost:3000
npx tsc --noEmit     # Strict TypeScript check
npm run lint         # ESLint 9 check
npm test             # Run Vitest unit, security & live Supabase RLS tests
npm run build        # Production Next.js build verification
```

---

## Roadmap & Status Summary

- **Milestones 1–6 (Foundation, Marketplace, Collaborations, Community/Messaging, Assisted Launches, Reputation/Leaderboard):** Implemented and verified via `tsc`, `eslint`, `vitest`, and `next build`.
- **Milestone 7 (Admin & Hardening):** Core `/admin` console, audit logging, rate limits, HTTP headers, and `vitest` unit/security/live-RLS tests (`16/16`) implemented and passing; Playwright E2E browser suite and strict CSP tuning remain (`PT-026` in [TASKS.md](./TASKS.md)).
- **Milestone 8 (Expansion):** AI Matchmaker, Project Health Score, Hackathons, Grants, Organizations, Public API/SDK planned in [ROADMAP.md](./ROADMAP.md).

---

## Contributing & Security

- Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md) before opening pull requests.
- To report security vulnerabilities privately, see [SECURITY.md](./SECURITY.md).
- On-platform user guides and legal policies are served at `/help`, `/privacy`, and `/terms`.
