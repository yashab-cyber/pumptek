# ROADMAP.md — PumpTek Product Roadmap

> **Accuracy rule:** Never mark a feature as **Implemented** unless the UI, backend logic, database integration, authorization, and verification checks are complete and verified.

---

## Implemented Features (Verified Starter Baseline)
- Basic Next.js 15 App Router project scaffold with Tailwind CSS.
- Starter public pages (read-only shells): `/`, `/projects`, `/projects/[slug]`, `/collaborate`, `/launches`, `/leaderboard`, `/login`.
- `GET /api/health` basic liveness JSON endpoint.
- Starter `GET/POST /api/projects` prototype (currently targeting legacy Prisma model; requires migration to Supabase + full validation/auth/pagination).

---

## Currently Being Developed (Milestone 1 — Foundation)
- Repository audit & permanent coding-agent documentation (`AGENTS.md`, `GEMINI.md`, `ARCHITECTURE.md`, `DATABASE.md`, `DECISIONS.md`, `TASKS.md`, `SECURITY.md`, `API.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `README.md`).
- Migration from local Prisma/NextAuth starter to **Supabase** (PostgreSQL + Auth + Storage + Realtime + RLS) *(blocked on restoring paused Supabase project `dmobvhevocjpryupnnqk`)*.
- PumpTek dark technical design system (`components/ui/*`), accessible responsive navbar/mobile drawer, error/loading/empty states, ESLint + Vitest + Playwright setup.
- Supabase Auth (GitHub OAuth + Email/Magic Link), user onboarding, unified User + Developer + Creator profiles, and RBAC foundation.
- Live database-backed homepage statistics & empty-state handling.

---

## Planned Features (Milestones 2–7)

### Milestone 2 — Developer Ecosystem
- Complete Project Marketplace CRUD (create, edit, publish/unpublish, soft delete with confirmations, 12 standardized categories, roadmaps/milestones, media uploads via Supabase Storage).
- Unified Search & Discovery (PostgreSQL FTS, category/tech/status/availability filters, sorting, pagination).
- Project interactions: bookmarking, following, authenticated 1-per-account upvoting, project activity logs, reporting.
- Searchable Developer Directory (`/developers`) & Pump Creator Directory (`/creators`).
- GitHub OAuth & repository ownership verification workflow.

### Milestone 3 — Collaboration Engine
- Full proposal submission workflow (developer <-> creator) with structured terms & responsibilities.
- Negotiation & revision loop producing immutable `agreement_versions`.
- Explicit multi-party approval flow and publication privacy toggle.
- Collaboration dashboard (`/collaborations/[id]`) with Overview, Participants, Agreement History, Milestones, Updates, and Activity Timeline.
- Dispute flagging & cancellation workflows.

### Milestone 4 — Community, Messaging & Notifications
- Public community discussions (`/community`) supporting categories, questions, announcements, polls, nested replies, reactions, bookmarks, and mentions.
- Direct 1:1 messaging (`/messages`) powered by Supabase Realtime + user blocking & conversation reporting.
- Real-time notifications (`/notifications`) covering proposals, approvals, messages, comments, follows, milestones, and announcements (with extensible email adapter interface).

### Milestone 5 — Pump.fun Assisted Launch System
- Nonce-based server-verified Solana wallet linking (`wallets`, `wallet_verifications`).
- Creator-approved Launch Directory (`/launches`) and individual Token Launch detail pages (`/launches/[id]`).
- Project-to-token relationships, collaborator approval gating, verification tier badges (`USER_SUBMITTED`, `WALLET_SIGNED`, `ONCHAIN_VERIFIED`, `EXTERNAL_INTEGRATION`), and safe external URL validation.

### Milestone 6 — Global Leaderboard & Reputation
- Idempotent, versioned `reputation_events` ledger & `reputation_scores` projections.
- Achievement badges (`achievements`, `user_achievements`) and level progression.
- 7 leaderboard categories (Top Developers, Top Pump Creators, Top Projects, Top Collaborators, Rising Stars, Community Contributors, Monthly Champions) across Weekly / Monthly / All-Time windows + historical snapshots.
- Ranking explanation UI and anti-abuse/rollback tooling.

### Milestone 7 — Administration, Security & Production Hardening
- Dedicated Admin & Moderator console (`/admin`) with strict server + RLS enforcement.
- Report queue, content moderation, account suspension, profile/project verification, featured curation, category & announcement management, dispute review, feature flags, and immutable `audit_logs`.
- Rate limiting, CSP/HSTS security headers, query-plan tuning, backup/restore runbooks, full E2E & security test suite.

---

## Research-Required Features
- **Official Pump.fun metadata integration:** Evaluate whether any official, publicly documented Pump.fun metadata endpoints or Solana on-chain bonding-curve/Metaplex indexers are reliable without reverse-engineering private APIs.
- **GitHub ownership re-verification cadence:** Design webhook vs periodic OAuth token check strategy for detecting repo transfers/deletions.
- **Solana RPC & Helius/RPC read verification:** Evaluate read-only RPC provider requirements for verifying token mint existence and creator authority on-chain.

---

## Long-Term Opportunities (Milestone 8 — Future Expansion)
- **PumpTek AI Matchmaker:** Explainable matching between projects/developers and creators using stack, category, availability, and verified history (never auto-accepting agreements).
- **PumpTek Project Health Score:** Transparent quality signals (docs, repo activity, demos, verified milestones, maintenance)—strictly decoupled from token price.
- **PumpTek Hackathons:** Team formation, submissions, deadlines, judging criteria, community voting, and badges.
- **PumpTek Grants & Sponsorships:** Verified sponsor listings, eligibility criteria, application tracking (non-custodial initially).
- **PumpTek Public API & SDK:** Scoped API keys, rate-limited `/api/v1/*` endpoints, usage analytics, developer SDK.
- **On-Chain Reputation Attestations:** Optional Solana attestations for verified wallets, completed collaborations, and achievements (zero private PII on-chain).
- **PumpTek Mobile Application:** Native/cross-platform Android & iOS companion focused on messaging, notifications, discovery, and collaboration approvals.
- **PumpTek Organizations:** Multi-member team accounts, shared collaboration inbox, team projects, and org reputation.
