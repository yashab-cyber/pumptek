# PRD.md — PumpTek Product Requirements Document

| Document Property | Value |
| --- | --- |
| Product Name | **PumpTek** (*"Where Technology Meets Crypto."* · *"Build Technology. Launch Culture."*) |
| Document Version | `1.0` |
| Last Updated | `2026-12-14` |
| Platform Scope | Web Application (`Next.js 15 App Router` + `Supabase`) |
| Current Release Stage | Milestones 1–7 Core Implemented; Playwright E2E & Production Ops Hardening (`PT-026`) In Progress |

---

## 1. Executive Summary & Problem Statement

### 1.1 Market Problem
Two active Web3 ecosystems rarely collaborate effectively:
- **Technology Developers** ship real software (AI products, developer tools, APIs, infrastructure, mobile/web apps, cybersecurity utilities, robotics, and open-source codebases) but frequently lack crypto-native community building, narrative positioning, and launch execution.
- **Pump.fun Creators** understand launch dynamics, crypto culture, and grassroots community momentum, yet often lack real, verifiable software products or technical founders behind token concepts.

### 1.2 Product Vision
**PumpTek** connects real technology projects with experienced crypto launch creators around **structured discovery, immutable partnership proposals, non-custodial wallet attribution, and earned contribution reputation**.

### 1.3 Non-Negotiable Product Principles
1. **Non-custodial by design:** Never collect, store, log, or transmit wallet private keys or seed phrases; never custody user funds or execute autonomous token creation/trading.
2. **No financial promises:** PumpTek never markets token appreciation, trading returns, liquidity outcomes, or guaranteed launch success.
3. **Truthful provenance:** Distinguish user-submitted claims (`USER_SUBMITTED`) from cryptographically signed wallets (`WALLET_SIGNED`), GitHub OAuth ownership checks, and independently verified on-chain state (`ONCHAIN_VERIFIED`).
4. **Immutable partnership accountability:** Never mutate mutually reviewed collaboration terms silently; record append-only `agreement_versions` and require per-party consent before public release.
5. **Earned reputation:** Reputation and XP reward shipping software, completing collaborations, delivering milestones, and constructive discussions—never upvotes, paid promotions, or token market activity.

---

## 2. Target User Personas & RBAC Roles

| Role (`primary_role` / `user_roles`) | Core Goals | Key Capabilities |
| --- | --- | --- |
| **Technology Developer** (`DEVELOPER`) | Publish software, showcase proof-of-work, find trustworthy launch partners | Manage developer sub-profile (skills, stack, experience, availability), publish/edit projects across 12 categories, verify GitHub repo ownership, review & approve collaboration proposals, ship tracked milestones |
| **Pump.fun Creator** (`CREATOR`) | Discover vetted technology projects, propose launch partnerships, demonstrate launch history safely | Build creator sub-profile, verify public Solana wallets via signed challenges, discover open projects, submit structured partnership proposals, publish mutually approved assisted token launches |
| **Community Member** (`COMMUNITY`) | Explore real Web3 software builds, discuss products, participate in polls, follow builders | Browse projects/directories/launches/leaderboard, upvote (1 vote per account, 0 XP), bookmark, follow users/projects, join discussions, vote in polls, file abuse reports |
| **Moderator & Admin** (`MODERATOR`, `ADMIN`) | Keep marketplace trustworthy, review disputes/reports, prevent Sybil/spam abuse | Resolve report queues (`admin_resolve_report`), manage account suspensions/verifications, moderate/feature projects, publish announcements, roll back abusive reputation events (`admin_rollback_reputation_event`), inspect `audit_logs` |

*Security invariant:* `MODERATOR` and `ADMIN` privileges cannot be self-assigned during registration or `/onboarding` (enforced by API validation and PostgreSQL triggers).

---

## 3. Scope & Functional Requirements

### FR-1: Home & Discovery (`/`, `/api/health`)
- **FR-1.1:** Public landing page presents PumpTek's dual-community positioning, non-custodial boundaries, active platform announcements, and primary CTAs (`Publish a project`, `Explore marketplace`, `Start collaboration`).
- **FR-1.2:** All statistics (published projects, developers, creators, active/completed collaborations, assisted launches) are queried from live PostgreSQL tables—no hardcoded or fabricated vanity counters.
- **FR-1.3:** Displays Featured, Trending, and Recently Published projects, Featured Developers, Featured Creators, Collaboration Opportunities, Community Discussion highlights, and Leaderboard preview with explicit empty and degraded-service error states.

### FR-2: Project Marketplace (`/projects`, `/projects/new`, `/projects/[slug]`, `/projects/[slug]/edit`)
- **FR-2.1:** Standardized taxonomy covering 12 categories (`Artificial Intelligence`, `Developer Tools`, `Android Applications`, `Web Applications`, `Cybersecurity`, `Infrastructure`, `Open Source`, `APIs`, `Automation`, `Blockchain`, `Robotics`, `Other Technology`).
- **FR-2.2:** Supports full lifecycle statuses (`IDEA`, `PROTOTYPE`, `DEVELOPMENT`, `BETA`, `LIVE`, `MAINTENANCE`, `ARCHIVED`), visibility (`DRAFT`, `PUBLIC`, `UNLISTED`, `ARCHIVED`), moderation status (`APPROVED`, `FLAGGED`, `REMOVED`), and 5 collaboration availability states (`OPEN_TO_PARTNERSHIPS`, `SEEKING_PUMP_CREATOR`, `SEEKING_DEVELOPERS`, `SEEKING_COMMUNITY`, `NOT_AVAILABLE`).
- **FR-2.3:** Supports logo/banner uploads via Supabase Storage (`project-media` bucket, 5 MB limit, `image/png`, `image/jpeg`, `image/webp`) and strict `https:`/`http:` URL validation across repo, demo, docs, and website links.
- **FR-2.4:** Supports PostgreSQL weighted Full-Text Search (`q`), category/tech/status/availability filters, sorting (`recent`, `trending`, `votes`, `collaborations`), and server-side pagination (max 50 per page).
- **FR-2.5:** Supports authenticated 1-per-account upvotes (0 XP), bookmarks, project follows, owner-managed roadmap milestones (`/api/projects/[id]/milestones`), threaded comments, reporting, soft deletion with confirmation dialog, and GitHub repo verification (`/api/projects/[id]/verify-github`).

### FR-3: Developer & Creator Directories (`/developers`, `/creators`, `/u/[username]`)
- **FR-3.1:** Searchable Developer Directory filtering by keyword, skill, tech stack, experience level, availability, and reputation score.
- **FR-3.2:** Searchable Pump.fun Creator Directory filtering by keyword, category focus, availability, and verified wallet presence.
- **FR-3.3:** Unified public user profile page (`/u/[username]`) rendering bio, verified badges, public wallets (only when `is_public = true` and `WALLET_SIGNED`), published projects, public collaborations, achievements, follow/block actions, and message shortcut. Private fields and unverified/private wallets are never exposed.

### FR-4: Collaboration Engine (`/collaborate`, `/collaborations`, `/collaborations/new`, `/collaborations/[id]`)
- **FR-4.1:** Developers and Creators can initiate structured proposals specifying objective, proposed responsibilities, launch strategy, expected contributions, proposed token allocation narrative, revenue-sharing notes, dev/community split, timeline, conditions, and additional terms.
- **FR-4.2:** Clearly labels all proposed off-platform commercial/token terms as `UNVERIFIED_OFF_PLATFORM`; PumpTek never acts as legal counsel or auto-enforces off-platform payouts.
- **FR-4.3:** Every negotiation counter-edit creates a new immutable `agreement_versions` snapshot (`v1`, `v2`, ...) via `submit_agreement_revision` and resets prior signoffs so no party is ever bound to changed terms silently.
- **FR-4.4:** Requires explicit approval (`approve_agreement_version`) from every required participant before status advances to `ACCEPTED`.
- **FR-4.5:** Requires explicit mutual `public_publication_consent` (`set_collaboration_publication_consent`) before `is_public` becomes `true`.
- **FR-4.6:** Supports lifecycle transitions (`DRAFT`, `PENDING`, `UNDER_REVIEW`, `NEGOTIATING`, `ACCEPTED`, `ACTIVE`, `COMPLETED`, `REJECTED`, `CANCELLED`, `DISPUTED`), collaboration milestones, and Supabase Realtime timeline updates.

### FR-5: Non-Custodial Wallet Verification & Assisted Launch System (`/launches`, `/launches/new`, `/launches/[id]`)
- **FR-5.1:** Wallet verification issues a 5-minute single-use nonce challenge (`/api/wallets/challenge`), requires the user to sign the canonical domain-bound message client-side, verifies the Ed25519 signature server-side (`/api/wallets/verify`), and rejects expired or replayed nonces (`409`).
- **FR-5.2:** Token launch listings validate Solana Base58 mint addresses (`32` bytes), restrict URLs to `https://pump.fun/...`, tie launches to a project (and optional collaboration), gate public visibility on `agreement_confirmed = true` and status in `APPROVED_BY_COLLABORATORS | LAUNCHED | GRADUATED`, and display explicit provenance badges (`USER_SUBMITTED`, `WALLET_SIGNED`, `ONCHAIN_VERIFIED`, `EXTERNAL_INTEGRATION`).

### FR-6: Reputation Ledger & Global Leaderboards (`/leaderboard`, `/api/leaderboard`)
- **FR-6.1:** Append-only, idempotent `reputation_events` ledger awards XP/points for verified contributions (`PROJECT_PUBLISHED` +25 once/project, `COLLABORATION_COMPLETED` +50 once/participant, `MILESTONE_COMPLETED` +15 once/milestone, `DISCUSSION_PUBLISHED` +5 capped at 3/day, `COMMENT_PUBLISHED` +2 capped at 5/day).
- **FR-6.2:** Project votes, token market metrics, and paid actions earn `0` XP.
- **FR-6.3:** Leaderboards rank 7 categories (`Top Developers`, `Top Pump Creators`, `Top Projects`, `Top Collaborators`, `Rising Stars`, `Community Contributors`, `Monthly Champions`) across `weekly`, `monthly`, and `all_time` windows with transparent ranking rule explanations.

### FR-7: Community, Direct Messaging, Notifications & Dashboards (`/community`, `/messages`, `/notifications`, `/dashboard`)
- **FR-7.1:** Community threads support categories (`GENERAL`, `PROJECT`, `DEVELOPER`, `PUMP_FUN`, `ANNOUNCEMENT`, `QUESTION`, `POLL`), 1-vote-per-user polls, threaded replies, reactions, bookmarks, and abuse reporting.
- **FR-7.2:** 1:1 Direct Messaging uses `get_or_create_direct_conversation` and Supabase Realtime with read-status tracking and mutual block enforcement (`user_blocks` checked in triggers/RLS).
- **FR-7.3:** Notification Center displays DB-triggered alerts (messages, collaboration activity, comments, system announcements) synced live with the navbar badge.
- **FR-7.4:** Personal `/dashboard` aggregates the authenticated user's projects, collaborations, launches, bookmarked projects, wallets, achievements, reputation breakdown, and profile editor.

### FR-8: Moderation, Governance & Legal/Support Pages (`/admin`, `/help`, `/privacy`, `/terms`)
- **FR-8.1:** Admin & Moderator Console manages flagged reports, account verification/suspension, project featured flags/moderation status, platform banner announcements, reputation event rollbacks, and audit log inspection.
- **FR-8.2:** Dedicated `/privacy`, `/terms`, and searchable `/help` pages explain non-custodial boundaries, off-platform agreement disclaimers, XP mechanics, verification tiers, and user reporting/safety controls.

---

## 4. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| **Security & Defense in Depth** | Server identity always derived from `supabase.auth.getUser()`; PostgreSQL RLS enabled on all `public` tables; rate limiting on auth/wallet/write routes; zero client exposure of `SUPABASE_SERVICE_ROLE_KEY`. |
| **Data Integrity** | Zod schema validation on all inputs (`400 VALIDATION_ERROR` envelope); immutable `agreement_versions` and `reputation_events`; soft deletion (`deleted_at`) for user content. |
| **Performance** | Server-side pagination capped at 50 items/page; indexed FKs and GIN FTS vectors; no N+1 list queries. |
| **Responsiveness & UX** | Mobile-first layouts across desktop, tablet, Android, and iOS; explicit loading skeletons, empty states, error alerts, toast notifications, and destructive confirmation dialogs. |
| **Honest Degraded States** | Optional integrations (`SUPABASE_SERVICE_ROLE_KEY` for persistent GitHub/wallet badges, GitHub OAuth credentials, `SOLANA_RPC_URL`) fail safely with `503 SERVER_CONFIG_REQUIRED` or clear UI notices rather than faking results. |

---

## 5. Out of Scope / Future Expansion (Milestone 8)
- Autonomous token creation, bonding-curve swaps, or custodial treasury management (explicitly excluded).
- Planned modular expansion tracks documented in [ROADMAP.md](./ROADMAP.md): AI Matchmaker (`PT-027`), Project Health Score (`PT-028`), Hackathons/Grants/Organizations (`PT-029`), and Public Developer API + SDK / On-Chain Attestations (`PT-030`).
