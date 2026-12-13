# ARCHITECTURE.md — PumpTek System Architecture

---

## 1. Architectural Overview

PumpTek is structured as a **modular monolith** built with **Next.js App Router (TypeScript)** and **Supabase**. This gives strict domain boundaries, rapid iteration, strong end-to-end typing, and zero premature microservice overhead while retaining clear seams for future service extraction (e.g., AI matchmaking, indexing workers, public API gateway).

```mermaid
flowchart TB
  Browser["Web & Mobile Browser\n(Next.js React Client + Supabase Realtime)"]
  Edge["Next.js App Router\n(SSR Pages, Route Handlers, Server Actions, Middleware)"]
  Services["Domain Service Layer\n(Projects, Collaborations, Auth/Wallets, Reputation, Community, Launches, Admin)"]
  SupabaseAuth["Supabase Auth\n(GitHub OAuth, Email/Magic Link, JWT Sessions)"]
  SupabaseDB["Supabase PostgreSQL\n(Tables, RLS Policies, FTS, Triggers, RPCs)"]
  SupabaseRT["Supabase Realtime\n(Messaging, Notifications, Live Activity)"]
  SupabaseStorage["Supabase Storage\n(Avatars, Project Logos/Banners)"]
  External["External Boundaries\n(GitHub API, Solana RPC / Ed25519 Verify, Pump.fun Links)"]

  Browser -->|"HTTPS / Cookies"| Edge
  Browser <-->|"WebSocket (RLS-filtered)"| SupabaseRT
  Edge --> Services
  Services -->|"SSR Auth Client"| SupabaseAuth
  Services -->|"Parameterized Queries / RPCs"| SupabaseDB
  Services -->|"Signed Uploads / Asset URLs"| SupabaseStorage
  Services -.->|"Server-verified integrations"| External
```

---

## 2. Frontend Architecture

- **Rendering strategy:**
  - Public discovery pages (`/`, `/projects`, `/projects/[slug]`, `/developers`, `/creators`, `/launches`, `/leaderboard`, `/community`) use React Server Components (RSC) for fast SEO-friendly initial loads with server-side filtering and pagination.
  - Interactive flows (voting, bookmarking, commenting, project editors, proposal negotiation, wallet signature flow, messaging, admin queues) use tightly scoped Client Components consuming validated Route Handlers / Server Actions.
- **Design system (`components/ui/`):**
  - Token-driven dark technical palette (`#080B12` background, `#101722` surface, `#151F2C` elevated surface, `#42E6C0` primary accent, `#7589FF` secondary accent, `#263243` border).
  - Standardized accessible primitives: `Button`, `Input`, `Textarea`, `Select`, `Card`, `Badge`, `Dialog`, `Table`, `Skeleton`, `EmptyState`, `ErrorState`, `Toast`.
- **Responsive support:** Mobile-first breakpoints supporting desktop, tablet, and Android/iOS mobile browsers (including mobile drawer navigation and accessible touch targets).

---

## 3. Backend Architecture

The backend follows a layered structure inside Next.js:

1. **Transport Layer (`app/api/**` & Server Actions):**
   - Extracts authenticated user via Supabase SSR (`createServerClient`).
   - Applies rate limiting and request body size bounds.
   - Validates input payloads with Zod schemas (`lib/validation/`).
   - Calls typed domain services (`lib/services/`) and returns canonical JSON responses.
2. **Domain Service Layer (`lib/services/`):**
   - `projects.service.ts` — CRUD, slug generation, FTS search, bookmarking, following, moderation visibility.
   - `profiles.service.ts` — Unified user profile + DeveloperProfile + CreatorProfile + role capabilities.
   - `collaborations.service.ts` — Proposal workflow, revision negotiation, immutable `agreement_versions`, multi-party approvals, milestones, timeline activity.
   - `launches.service.ts` — Assisted Pump.fun launch listings, mint/URL validation, collaborator approval enforcement, verification status labeling.
   - `wallets.service.ts` — Nonce generation, Ed25519 signature verification, replay protection.
   - `community.service.ts` — Discussions, nested replies, polls, reactions, reporting.
   - `messaging.service.ts` — 1:1 conversations, participant validation, blocking, read tracking.
   - `notifications.service.ts` — Unified event dispatch (`in_app` now, extensible channel adapters for email/push later).
   - `reputation.service.ts` — Versioned XP rules, idempotent event ledger, anti-abuse checks, leaderboard aggregations, rollback support.
   - `admin.service.ts` — Account moderation, report resolution, dispute review, audit logs, feature flags.
3. **Database Logic (`supabase/migrations/`):**
   - Atomic state transitions & reputation ledger mutations encapsulated in PostgreSQL functions (`SECURITY DEFINER` RPCs where cross-user writes or immutable snapshots require transactional integrity).

---

## 4. Database Design & Security Boundaries

- **Engine:** Supabase PostgreSQL 15+.
- **Identity linkage:** `auth.users` (managed by Supabase Auth) triggers or links `1:1` to `public.users` (`id uuid primary key references auth.users(id)`).
- **Row Level Security (RLS):**
  - Enabled on **every** `public` table.
  - Public read policies expose only published, non-deleted, non-private records (`projects.status != 'DRAFT'`, `visibility = 'PUBLIC'`, public user profiles without private email/wallet flags).
  - Private resources (`collaborations`, `messages`, `notifications`, `wallet_verifications`, `reports`, `audit_logs`) strictly restrict reads/writes to authorized participants or `ADMIN`/`MODERATOR` roles.
- **Full-Text Search:** Weighted `tsvector` generated columns + GIN indexes across `projects`, `users`/`developer_profiles`/`creator_profiles`, `discussions`, and `token_launches`.

---

## 5. Authentication & Authorization

### Authentication (Supabase Auth)
- **GitHub OAuth:** Primary developer sign-in & GitHub profile attribution via Supabase Auth OAuth provider.
- **Email / Magic Link / Password:** Supported via Supabase Auth for creators and community members without GitHub.
- **Session handling:** HTTP-only cookie-based SSR sessions via `@supabase/ssr`, refreshed cleanly in Next.js `middleware.ts`.
- **Server identity rule:** Always call `supabase.auth.getUser()` on the server before authorizing any mutation or private read.

### Authorization (RBAC + Ownership + Participation)
- **Platform roles (`user_roles` / `users.role`):**
  - `COMMUNITY` (default member)
  - `DEVELOPER` (can publish projects, manage developer profile, negotiate collaborations)
  - `CREATOR` (can build creator profile, link verified wallet, submit launch proposals)
  - Users can opt into `DEVELOPER` and/or `CREATOR` profiles; **cannot** self-assign `MODERATOR` or `ADMIN`.
  - `MODERATOR` (content moderation, report review)
  - `ADMIN` (full governance, role management, dispute resolution, audit logs, platform config)
- **Ownership & Participation:** Checked in both service layer and Postgres RLS (e.g., only project owner can edit/delete a project; only collaboration participants can read/revise/approve proposals; only an individual participant can sign off on their own approval slot).

---

## 6. Collaboration & Assisted Launch Flows

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PENDING: Submit Proposal
  PENDING --> UNDER_REVIEW: Recipient Opens
  PENDING --> REJECTED: Recipient Declines
  UNDER_REVIEW --> NEGOTIATING: Request Revisions
  NEGOTIATING --> NEGOTIATING: New AgreementVersion
  UNDER_REVIEW --> ACCEPTED: Both Parties Approve Version
  NEGOTIATING --> ACCEPTED: Both Parties Approve Version
  ACCEPTED --> ACTIVE: Kickoff / Milestone Start
  ACTIVE --> COMPLETED: Milestones Verified
  ACTIVE --> DISPUTED: Escalate Dispute
  PENDING --> CANCELLED: Requester Withdraws
  ACTIVE --> CANCELLED: Mutual Cancel
  DISPUTED --> ACTIVE: Admin/Mutual Resolution
  DISPUTED --> CANCELLED: Admin Closure
```

### Solana Wallet Verification Flow

```mermaid
sequenceDiagram
  actor User
  participant UI as PumpTek Web UI
  participant API as /api/wallets/challenge & verify
  participant DB as Supabase (wallet_verifications)

  User->>UI: Click "Verify Solana Wallet"
  UI->>API: POST /api/wallets/challenge { address }
  API->>DB: Insert single-use nonce + expiry (5 min) + userId + address
  API-->>UI: Return canonical message to sign
  UI->>User: Request wallet signature (signMessage)
  User-->>UI: Signed bytes / signature
  UI->>API: POST /api/wallets/verify { nonce, address, signature }
  API->>DB: Fetch unused, unexpired challenge for userId + address
  API->>API: Verify Ed25519 signature against address & message
  API->>DB: Mark challenge consumed; upsert verified wallet record
  API-->>UI: Wallet verified status
```

---

## 7. Realtime, Storage & Background Jobs

- **Realtime:** Supabase Realtime subscriptions (authenticated via user JWT + RLS) power live unread message counters, instant chat delivery in `/messages`, notification bell updates, and live collaboration timeline updates.
- **Storage:** Supabase Storage buckets:
  - `avatars` (max 2MB, `image/png`, `image/jpeg`, `image/webp`)
  - `project-media` (logos/banners, max 5MB, validated image MIME types)
  - Strict path prefixing (`<user_id>/...` or `<project_id>/...`) enforced by Storage RLS policies.
- **Background Jobs:** Asynchronous or scheduled work (weekly/monthly leaderboard snapshots, stale nonce cleanup, GitHub repo re-checks, email notification dispatch) is structured via idempotent domain job functions callable from Supabase Edge Functions / `pg_cron` or scheduled workers without blocking user requests.

---

## 8. External Integrations & Safe Boundaries

- **GitHub:** Uses OAuth identity and public/authenticated GitHub REST API (when configured) to verify repository ownership (`owner/repo` permissions) before awarding verified badges. Never fakes repository verification.
- **Solana / Pump.fun:**
  - Strict address validation (Base58 32-byte public key) and URL allowlisting (`https://pump.fun/...`).
  - Distinct UI & DB provenance states: `USER_SUBMITTED`, `WALLET_SIGNED`, `ONCHAIN_VERIFIED`, `EXTERNAL_INTEGRATION`.
  - Optional read-only Solana RPC mint verification (`SOLANA_RPC_URL`) implemented cleanly behind an adapter boundary with explicit degraded/unverified fallback when not configured.
- **Email Provider:** Notification service includes an adapter interface for future transactional email (`RESEND_API_KEY` / SMTP) while storing in-app notifications natively in Supabase Postgres today.
