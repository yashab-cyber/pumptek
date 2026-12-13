# PumpTek

**Where Technology Meets Crypto.** · *Build Technology. Launch Culture.*

PumpTek is a Web3 developer collaboration ecosystem connecting **technology developers** (building AI tools, software, apps, infrastructure, robotics, and open-source products) with **Pump.fun creators** (bringing launch expertise, culture, and community-building momentum).

> **Important disclaimer:** PumpTek is a collaboration, discovery, and reputation platform. It never guarantees token success, investment returns, or financial outcomes, never collects wallet private keys or seed phrases, and does not autonomously launch or trade tokens.

---

## Why PumpTek Exists

Great technical builders often ship strong products without crypto-native community distribution, while Pump.fun creators frequently lack real software technology behind launches. PumpTek bridges both communities through structured discovery, transparent multi-party collaboration agreements, contribution-earned reputation, and creator-approved launch listings.

---

## Core Platform Capabilities

- **Project Marketplace:** Publish technology projects across 12 categories with tech stacks, demos, repositories, roadmaps, bookmarking, following, and collaboration availability.
- **Collaboration Engine:** Structured proposal submission, revision negotiation, immutable `agreement_versions`, explicit multi-party approval, milestones, and activity timelines.
- **Pump.fun Assisted Launch Directory:** Non-custodial project-to-token launch records with collaborator confirmation gates, Solana wallet signature verification, and explicit provenance labels.
- **Developer & Creator Directories:** Searchable profiles highlighting real skills, verified GitHub ownership, verified wallets, and track records.
- **Reputation & Leaderboards:** Versioned, idempotent XP/reputation scoring earned through genuine contributions—never token volume or paid votes.
- **Community, Messaging & Notifications:** Discussions, polls, comments, real-time 1:1 messaging, notifications, and role-aware personal dashboards.
- **Moderation & Governance:** Report queues, audit logs, account controls, and strict RBAC + PostgreSQL Row Level Security (RLS).

*(See [ROADMAP.md](./ROADMAP.md) and [TASKS.md](./TASKS.md) for current implementation status across Milestones 1–8.)*

---

## Screenshots

*Verified application screenshots will be added to `docs/screenshots/` and linked here as Milestones 1–3 UI workflows are completed and verified.*

---

## Architecture Overview

PumpTek is built as a modular monolith using **Next.js App Router (TypeScript)** and **Supabase**:

- **Frontend:** Next.js 15 App Router, React 19, Tailwind CSS, PumpTek dark design system (`#080B12` base, `#42E6C0` primary accent, `#7589FF` secondary accent), `lucide-react`.
- **Backend & Auth:** Next.js Route Handlers / Server Actions, Zod validation, typed domain services, **Supabase Auth** (GitHub OAuth + Email/Magic Link) via `@supabase/ssr`.
- **Database, Storage & Realtime:** **Supabase PostgreSQL** with Row Level Security (RLS), Full-Text Search, **Supabase Storage** for media uploads, and **Supabase Realtime** for messaging/notifications.

See [ARCHITECTURE.md](./ARCHITECTURE.md) and [DATABASE.md](./DATABASE.md) for full details and Mermaid diagrams.

---

## Installation & Setup

### Prerequisites
- Node.js `20.9+` and `npm`
- An active **Supabase** project (used for PostgreSQL, Auth, Storage, and Realtime — do not run a separate local Postgres daemon)

### Environment Setup

1. Clone or open the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
3. Fill in your Supabase credentials in `.env`:
   - `NEXT_PUBLIC_APP_URL` (e.g., `http://localhost:3000`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, optional — required to persist `WALLET_SIGNED` wallet verifications and verified GitHub repository badges)
   - `SOLANA_RPC_URL` (optional, read-only RPC for on-chain mint verification)
   - `GITHUB_TOKEN` (optional, higher GitHub REST API rate limits for repo verification checks)
4. Configure **GitHub OAuth** and **Email Auth** inside your Supabase Dashboard under **Authentication → Providers**, setting the redirect callback URL to:
   `https://<your-project-ref>.supabase.co/auth/v1/callback`

### Database Setup
- Database schema, RLS policies, triggers, and indexes are maintained as chronological SQL migrations under `supabase/migrations/` and applied to Supabase.
- See [DATABASE.md](./DATABASE.md) for entity definitions and migration rules.

---

## Development & Verification Commands

```bash
npm run dev         # Start local Next.js development server
npx tsc --noEmit    # Run TypeScript strict type-checking
npm run lint        # Run ESLint
npm test            # Run Vitest unit/integration tests
npm run build       # Production build check
```

---

## Testing

PumpTek enforces automated verification before marking features complete:
- **Unit tests:** Reputation math, collaboration state transitions, Zod validators, Ed25519 Solana signature checks.
- **Integration & Security tests:** API contracts, ownership enforcement, IDOR prevention, role-escalation blocks, wallet replay protection.
- **End-to-End tests:** Playwright flows across desktop and mobile viewports.

---

## Deployment

- **Frontend / App Server:** Vercel (or Node container hosting Next.js) with production environment secrets configured.
- **Database / Auth / Storage / Realtime:** Managed Supabase PostgreSQL with RLS enabled on all `public` tables, automated backups, and strict CORS/origin allowlists.

---

## Contributing & Security

- Contributors & autonomous coding agents must read [AGENTS.md](./AGENTS.md) and [CONTRIBUTING.md](./CONTRIBUTING.md).
- To report security vulnerabilities privately, follow [SECURITY.md](./SECURITY.md).

---

## Roadmap

Development is structured across 8 milestones:
1. Foundation & Supabase migration (`Implemented`)
2. Developer Ecosystem (Marketplace CRUD, Search, Directories, GitHub Verification) (`Implemented`)
3. Collaboration Engine (Proposals, Immutable Agreements, Approvals, Milestones) (`Implemented`)
4. Community, Realtime Messaging, Notifications & Role Dashboards (`Implemented`)
5. Pump.fun Assisted Launch System & Nonce-Verified Solana Wallets (`Implemented`)
6. Reputation Ledger, Achievements & Multi-Category Leaderboards (`Implemented`)
7. Administration, Audit Logs, Security Hardening & E2E Tests (`In Progress` — unit/security/RLS tests passing; Playwright E2E suite & CSP hardening remaining)
8. Future Expansion (AI Matchmaker, Health Score, Hackathons, Grants, Public API/SDK, Organizations) (`Planned`)

Track live status in [ROADMAP.md](./ROADMAP.md) and [TASKS.md](./TASKS.md).
