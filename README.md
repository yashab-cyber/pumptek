<div align="center">

<a href="https://pumptek-rouge.vercel.app"><img src="./public/images/file_00000000480c821180d2c3b15de5f1df.png" alt="PumpTek logo" width="120" /></a>

# PumpTek

### **Where Technology Meets Crypto.**
*Build Technology. Launch Culture.*

A full-stack Web3 developer & creator collaboration ecosystem connecting **Technology Developers** shipping real software with **Pump.fun Creators** building crypto communities and launches.

[![Live on Vercel](https://img.shields.io/badge/Live-pumptek--rouge.vercel.app-42E6C0?style=for-the-badge&logo=vercel&logoColor=080B12)](https://pumptek-rouge.vercel.app)
[![Follow @_pumptek on X](https://img.shields.io/badge/X-%40__pumptek-101722?style=for-the-badge&logo=x&logoColor=F5F7FA)](https://x.com/_pumptek)
[![Next.js 15](https://img.shields.io/badge/Next.js-15_App_Router-101722?style=for-the-badge&logo=nextdotjs&logoColor=F5F7FA)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS_%2B_Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=080B12)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-7589FF?style=for-the-badge&logo=typescript&logoColor=F5F7FA)](https://www.typescriptlang.org)

[Explore Live App](https://pumptek-rouge.vercel.app) · [Official X (@_pumptek)](https://x.com/_pumptek) · [Help Center](https://pumptek-rouge.vercel.app/help) · [PRD](./PRD.md) · [TRD](./TRD.md) · [API Reference](./API.md) · [Optional Setup](./OPTIONAL.md)

</div>

---

> ### Non-Custodial & No-Hype Guarantee
> PumpTek is a **collaboration, discovery, and reputation ecosystem**—not a token launchpad bot, custodial wallet, or financial advisor.
> - **Zero private keys or seed phrases** are ever requested, transmitted, or stored.
> - **Zero autonomous token launches or trades** happen on your behalf.
> - **No financial or token-success promises** are ever made; off-platform commercial terms are labeled `UNVERIFIED_OFF_PLATFORM`.
> - PumpTek is operated independently and is **not affiliated with Pump.fun**.

---

## Why PumpTek Exists

| The Gap Today | How PumpTek Solves It |
| --- | --- |
| Software engineers build AI tools, APIs, dev tools, cybersecurity utilities, mobile/web apps, and robotics—but struggle to build Web3 distribution. | **Project Marketplace** & **Collaboration Engine** match builders with community creators around structured proposals and clear role splits. |
| Pump.fun creators understand launches, culture, and momentum—but often lack genuine software technology behind tokens. | **Developer & Creator Directories** highlight verified builds, GitHub ownership checks, Ed25519-signed wallets, and contribution-based reputation. |
| Informal DMs lead to silent term changes or disputes before launch. | **Immutable `agreement_versions`**, per-participant explicit sign-offs, and **mutual `public_publication_consent`** gate every partnership before launch visibility. |

---

## System Architecture

```mermaid
flowchart LR
  Users["Developers, Creators & Community\n(Web & Mobile Next.js UI)"]
  App["Next.js 15 App Router\n(SSR Pages, Zod APIs, RBAC Guards)"]
  Auth["Supabase Auth\n(GitHub OAuth, Email & Magic Link)"]
  DB["Supabase PostgreSQL\n(RLS Policies, GIN FTS, Atomic RPCs)"]
  RT["Supabase Realtime & Storage\n(Live Chat, Alerts, Avatars & Media)"]
  Verify["External Verification Boundaries\n(GitHub REST API · Ed25519 Nonce Check)"]

  Users <-->|"HTTPS / SSR Cookies"| App
  Users <-->|"RLS-Scoped WebSockets"| RT
  App --> Auth
  App --> DB
  App --> RT
  App -.->|"Server-Verified Only"| Verify
```

---

## Core Modules & Routes

| Module | Live Routes | Highlights |
| --- | --- | --- |
| **Discovery & Health** | `/`, `/api/health` | Live PostgreSQL stats, featured/trending/recent projects, active announcements, explicit error & empty states |
| **Project Marketplace** | `/projects`, `/projects/new`, `/projects/[slug]`, `/projects/[slug]/edit` | 12 categories, 7 statuses, 5 availability options, FTS search + pagination, Storage uploads (`2MB`/`5MB`), 1-per-account votes (`0 XP`), bookmarks, follows, milestones, GitHub ownership check |
| **Collaboration Engine** | `/collaborate`, `/collaborations`, `/collaborations/new`, `/collaborations/[id]` | Structured proposals, counter-revisions creating immutable `agreement_versions`, individual participant approvals, mutual publication consent, realtime activity timeline & dispute handling |
| **Directories & Profiles** | `/developers`, `/creators`, `/u/[username]`, `/onboarding` | Role-aware profiles (`DEVELOPER`, `CREATOR`, `COMMUNITY`), skill/stack/experience filters, public-only verified wallets, follow & block actions |
| **Wallets & Launches** | `/launches`, `/launches/new`, `/launches/[id]` | Non-custodial 5-minute nonce challenge, server Ed25519 verification (`409` replay rejection), Base58 Solana mint & `https://pump.fun/...` validation, provenance badges |
| **Reputation & Leaderboard** | `/leaderboard`, `/api/leaderboard` | Append-only idempotent `reputation_events` ledger, daily anti-spam caps, 7 categories across Weekly / Monthly / All-Time windows |
| **Community & Realtime** | `/community`, `/community/[id]`, `/messages`, `/notifications`, `/dashboard` | Discussions, 1-vote polls, reactions, 1:1 realtime direct messaging + blocking, live notification bell, role-aware dashboard |
| **Governance & Support** | `/admin`, `/help`, `/privacy`, `/terms` | Audited moderation console (reports, suspensions, featured curation, announcements, XP rollbacks, `audit_logs`), searchable Help Center, Privacy Policy & Terms of Service |

---

## Trust, Verification & Reputation Model

### Verification Provenance Tiers
PumpTek never labels self-submitted text as verified:

| Badge / Tier | Meaning |
| --- | --- |
| `USER_SUBMITTED` | Submitted by an authenticated project owner or collaborator; no cryptographic or third-party verification yet. |
| `WALLET_SIGNED` | Proven via single-use 5-minute nonce challenge + server-verified Ed25519 Solana signature (`SUPABASE_SERVICE_ROLE_KEY` required to persist). |
| `ONCHAIN_VERIFIED` | Independently verified via read-only Solana RPC state (supported architecture boundary via `SOLANA_RPC_URL`). |
| `EXTERNAL_INTEGRATION` | Reserved for verified external metadata feeds without reverse-engineering private endpoints. |

### Earned Reputation Ledger (`v1.1`)

| Contribution Event | Points / XP | Daily / Scope Limit |
| --- | --- | --- |
| `PROJECT_PUBLISHED` | `+25 XP` | Once per published public project |
| `COLLABORATION_COMPLETED` | `+50 XP` | Once per required participant per completed collaboration |
| `MILESTONE_COMPLETED` | `+15 XP` | Once per completed collaboration milestone |
| `REFERRAL_COMPLETED` | `+5 XP` | Once per verified joined referral |
| `DISCUSSION_PUBLISHED` | `+5 XP` | Capped at `3` per day |
| `COMMENT_PUBLISHED` | `+2 XP` | Capped at `5` per day |
| `FOLLOWER_GAINED` | `+1 XP` | Once per unique follower |

- **Project upvotes earn `0 XP`.** Token volume, market cap, and paid actions **never** inflate reputation.
- Self-referrals, unverified signups, existing accounts, and follow/unfollow toggles **do not** award duplicate XP.
- Administrators can reverse abusive scores via `admin_rollback_reputation_event` with immutable `audit_logs`.

---

## Documentation Hub

| Document | Focus |
| --- | --- |
| [**PRD.md**](./PRD.md) | Product Requirements Document — vision, personas, trust rules, functional & non-functional specs |
| [**TRD.md**](./TRD.md) | Technical Requirements Document — modular monolith internals, `private` Postgres schema, Ed25519 crypto, security controls |
| [**ARCHITECTURE.md**](./ARCHITECTURE.md) | System boundaries, Mermaid architecture & wallet/collaboration state diagrams |
| [**DATABASE.md**](./DATABASE.md) | Supabase schema, 8 applied migrations (`000100`–`000800`), RLS, FTS, Storage, Realtime, Advisor notes |
| [**API.md**](./API.md) | REST endpoints (`app/api/**`), Zod validation envelopes, status codes, rate limits |
| [**DEPLOYMENT.md**](./DEPLOYMENT.md) | Supabase setup, Vercel env matrix, auth allowlists, first-admin SQL bootstrap |
| [**OPTIONAL.md**](./OPTIONAL.md) | Deferred optional secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN`, `SOLANA_RPC_URL`), CSP/SMTP polish, SQL advisor cleanup, Milestone 8 roadmap |
| [**RUNBOOK.md**](./RUNBOOK.md) | Moderation workflow, reputation rollbacks, incident response, troubleshooting |
| [**TESTING.md**](./TESTING.md) | Vitest unit, API security guard & live Supabase RLS tests + QA checklist |
| [**SECURITY.md**](./SECURITY.md) | Security invariants, secret hygiene & responsible disclosure policy |
| [**ROADMAP.md**](./ROADMAP.md) & [**TASKS.md**](./TASKS.md) | Milestone status across Milestones 1–8 and full task backlog (`PT-001`–`PT-031`) |
| [**DECISIONS.md**](./DECISIONS.md) | Architecture Decision Records (`ADR-001` through `ADR-005`) |
| [**AGENTS.md**](./AGENTS.md) & [**GEMINI.md**](./GEMINI.md) | Permanent engineering & autonomous coding-agent guidelines |
| [**CONTRIBUTING.md**](./CONTRIBUTING.md) & [**CHANGELOG.md**](./CHANGELOG.md) | Contribution rules & chronological changelog |

---

## Technology Stack & Repository Layout

- **Framework:** Next.js `15` (App Router, `typedRoutes: true`), React `19`, TypeScript (strict mode)
- **Backend Platform:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`) — PostgreSQL + RLS + GIN FTS + Auth + Storage + Realtime *(no local PostgreSQL server)*
- **Validation & Security:** Zod, `node:crypto` Ed25519 verification, HTTP headers, per-endpoint rate limiting
- **UI & Testing:** Tailwind CSS `3.4`, `lucide-react`, Vitest `5`, React Testing Library, ESLint `9` flat config

```text
pumptek/
├── app/                     # Next.js App Router pages & REST API route handlers (app/api/**)
├── components/              # Design-system primitives (ui/) & interactive domain components
├── lib/
│   ├── security/            # Auth actor resolution, rate limiting, Ed25519 Solana verifier
│   ├── services/            # Server data queries & domain projections
│   ├── supabase/            # SSR, browser, middleware & admin Supabase clients
│   └── validation/          # Zod schemas & URL sanitizers
├── supabase/migrations/     # 8 chronological SQL migrations (000100 through 000800)
├── tests/                   # unit/, security/, and live Supabase RLS boundary integration tests
└── types/database.ts        # Generated Supabase PostgreSQL TypeScript types
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `20.9+` and `npm`
- An active **Supabase** project (PostgreSQL, Auth, Storage, Realtime)

### 2. Install & Configure
```bash
git clone https://github.com/yashab-cyber/pumptek.git
cd pumptek
npm install
cp .env.example .env
```

Set required values in `.env`:
```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_SUPABASE_URL="https://<your-project-ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
```
*(Optional server-only credentials such as `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN`, and `SOLANA_RPC_URL` are documented in [OPTIONAL.md](./OPTIONAL.md) and [DEPLOYMENT.md](./DEPLOYMENT.md).)*

### 3. Run & Verify
```bash
npm run dev          # Start local dev server (http://localhost:3000)
npx tsc --noEmit     # Strict TypeScript check
npm run lint         # ESLint 9 check
npm test             # Unit, UI, security guard & live Supabase RLS tests
npm run build        # Production build check
```

---

## Current Status & Roadmap

- **Live Deployment:** Running at **[pumptek-rouge.vercel.app](https://pumptek-rouge.vercel.app)** (`GET /api/health` returning `200 OK` connected to Supabase).
- **Milestones 1–6 & Core Milestone 7:** Implemented and verified (`tsc`, `eslint`, `vitest` `11/11` files / `41/41` tests, `next build`).
- **Remaining / Optional (`PT-026` & Milestone 8):** Tracked transparently in [OPTIONAL.md](./OPTIONAL.md), [TASKS.md](./TASKS.md), and [ROADMAP.md](./ROADMAP.md).

---

<div align="center">

Built with discipline · Follow [PumpTek on X (@_pumptek)](https://x.com/_pumptek) · Read [AGENTS.md](./AGENTS.md), [CONTRIBUTING.md](./CONTRIBUTING.md), and [SECURITY.md](./SECURITY.md) before contributing.

</div>
