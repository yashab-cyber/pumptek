# CHANGELOG.md — PumpTek Changelog

All notable changes to PumpTek are documented in this file.

---

## [0.5.8-custom-domain-pumptek-online] - 2026-12-16

### Configured
- **Custom Domain (`pumptek.online`) on Vercel:**
  - Added `pumptek.online` and `www.pumptek.online` (`308` permanent redirect → `pumptek.online`) to Vercel project `prj_JMuZ4Haopub9GxaoGr3lBwmm231l`.
  - Updated Vercel `NEXT_PUBLIC_APP_URL` (`production`/`preview`) to `https://pumptek.online`, configured Hostinger DNS (`A` `@` → `216.198.79.1`, `CNAME` `www` → `8eacd01208fb4bfa.vercel-dns-017.com`), Supabase Auth redirects, and GitHub OAuth URL, verified HTTPS/TLS `200 OK` on `https://pumptek.online`, and updated [README.md](./README.md) & [OPTIONAL.md](./OPTIONAL.md).

---

## [0.5.7-official-x-account] - 2026-12-15

### Added
- **Official PumpTek X Account (`https://x.com/_pumptek`):**
  - Exported `PUMPTEK_X_HANDLE` (`_pumptek`) and `PUMPTEK_X_URL` (`https://x.com/_pumptek`) in [x-account-link.tsx](./components/profiles/x-account-link.tsx).
  - Wired official `@_pumptek` links into [footer.tsx](./components/layout/footer.tsx), the mobile drawer in [navbar-client.tsx](./components/layout/navbar-client.tsx), the [Community Hub](./app/community/page.tsx), OpenGraph/Twitter metadata in [app/layout.tsx](./app/layout.tsx), and [README.md](./README.md) (Shields.io badge, header link strip, and footer).
  - Added mobile responsiveness fixes for Manage Referral in [referral-panel.tsx](./components/dashboard/referral-panel.tsx) (`0.5.6` follow-up) and unit coverage in [branding-x.test.tsx](./tests/unit/branding-x.test.tsx).
  - Added `PT-032` reminder and full Supabase Auth email customization guide (Dashboard templates, Management API `PATCH`, and `Send Email` Auth Hook / Resend) to [OPTIONAL.md](./OPTIONAL.md), [TASKS.md](./TASKS.md), and [ROADMAP.md](./ROADMAP.md).

---

## [0.5.6-follower-xp-and-referrals] - 2026-12-15

### Added
- **Follower Reputation (`+1 XP`) & Referral Program (`+5 XP`):**
  - Applied migration [20261215001500_follower_xp_and_referrals.sql](./supabase/migrations/20261215001500_follower_xp_and_referrals.sql) adding guarded `referral_code` and `referred_by_user_id` columns on `public.users`, the RLS-protected `public.referrals` table, seeded `network-builder` & `referral-connector` achievements, `private.rep_on_user_follow()` trigger (`+1 XP / +1 REP` once per unique active unblocked follower + backfill), `handle_new_user()` + `on_auth_user_confirmed` attribution/completion triggers, and `public.claim_referral` RPC (`+5 XP / +5 REP` + referrer notification once per verified signup); regenerated [types/database.ts](./types/database.ts).
  - Created [lib/validation/referrals.ts](./lib/validation/referrals.ts), [lib/services/referrals.service.ts](./lib/services/referrals.service.ts), `/r/[code]` ([app/r/[code]/route.ts](./app/r/[code]/route.ts)), `/api/referrals` ([app/api/referrals/route.ts](./app/api/referrals/route.ts)), `/api/referrals/lookup` ([app/api/referrals/lookup/route.ts](./app/api/referrals/lookup/route.ts)), and `/api/referrals/claim` ([app/api/referrals/claim/route.ts](./app/api/referrals/claim/route.ts)), and hardened `/api/users/[id]/follow` against blocked/unavailable targets.
  - Updated `REPUTATION_RULES` (`v1.1`) in [reputation.service.ts](./lib/services/reputation.service.ts), wired 30-day referral cookie tracking in [middleware.ts](./lib/supabase/middleware.ts), and integrated referral attribution across `/register`, `/login`, `/auth/callback`, `/auth/confirm`, `/onboarding`, [auth-form.tsx](./components/auth/auth-form.tsx), and [profile-editor.tsx](./components/profiles/profile-editor.tsx).
  - Built [referral-panel.tsx](./components/dashboard/referral-panel.tsx) inside `/dashboard` (`Referrals` tab & Overview invite card), added follower count visibility for self profiles on `/u/[username]`, and documented rules in [help-center.tsx](./components/help/help-center.tsx).
  - Added tests across [referrals.test.tsx](./tests/unit/referrals.test.tsx), [reputation.test.ts](./tests/unit/reputation.test.ts), [api-guards.test.ts](./tests/security/api-guards.test.ts), and [supabase-rls.test.ts](./tests/integration/supabase-rls.test.ts).

---

## [0.5.5-clear-notifications] - 2026-12-15

### Added
- **Clear Notifications (Single, Read, and Confirmed Clear All):**
  - Added migration [20261214001400_notifications_delete_policy.sql](./supabase/migrations/20261214001400_notifications_delete_policy.sql) enabling `notifications_delete_own` DELETE RLS policy (`auth.uid() = user_id`) and `REPLICA IDENTITY FULL` on `public.notifications`.
  - Implemented rate-limited `DELETE /api/notifications` in [app/api/notifications/route.ts](./app/api/notifications/route.ts) supporting `{ notificationId }`, `{ clearRead: true }`, and `{ clearAll: true }`.
  - Upgraded [notifications-list.tsx](./components/notifications/notifications-list.tsx) and [navbar-client.tsx](./components/layout/navbar-client.tsx) with per-notification clear buttons, `Clear read`, confirmed `Clear all` dialog, Realtime `DELETE` subscription, and instant navbar unread badge synchronization.
  - Added unit and API security guard tests in [notifications-list.test.tsx](./tests/unit/notifications-list.test.tsx) and [api-guards.test.ts](./tests/security/api-guards.test.ts).

---

## [0.5.4-hero-mascot-responsive-fix] - 2026-12-14

### Fixed
- **Homepage Hero Mascot Responsive Composition ([app/page.tsx](./app/page.tsx)):**
  - Restructured the Hero grid using single-DOM responsive CSS Grid placement (`lg:grid-cols-[1.06fr_0.94fr] lg:grid-rows-[auto_1fr]`) so on desktop (`1024px` / `1440px`+) the PumpTek coding mascot prominently fills `93–96%` of the right hero column centered vertically and horizontally alongside the headline, description, CTAs, and metrics, while relocating the 4-step `Collaboration Protocol` strip into a dedicated full-width band immediately below the hero.
  - Ordered mobile/tablet layout cleanly as Tagline -> Main Headline -> Centered Mascot (`68–74%` container width preserving natural `1331:1181` aspect ratio) -> Description -> CTAs -> Statistics.
- **1024px Navbar Overflow Fix ([navbar-client.tsx](./components/layout/navbar-client.tsx)):**
  - Tightened `lg:` horizontal gap/padding and added `whitespace-nowrap` on navigation links and CTA buttons so all header controls fit inside `1024px` without clipping or horizontal scroll overflow.

---

## [0.5.3-hero-mascot] - 2026-12-14

### Added
- **Homepage Hero Mascot ([app/page.tsx](./app/page.tsx)):** Integrated the coding pill mascot image ([public/images/file_0000000027bc82088ee75c3deb68ff5b.png](./public/images/file_0000000027bc82088ee75c3deb68ff5b.png)) beside/ahead of `"Build technology. Launch culture."` with Next.js `<Image>` optimization, mint radial highlight, and responsive mobile/tablet/desktop sizing.

---

## [0.5.2-messages-links-and-images] - 2026-12-14

### Added
- **Direct Message Link & Image Sharing:**
  - Added migration [20261214001300_message_attachments.sql](./supabase/migrations/20261214001300_message_attachments.sql) adding `attachment_url` / `attachment_type` columns on `public.messages` and a private `attachments` Supabase Storage bucket (`public: false`, 5 MB, PNG/JPEG/WebP/GIF) scoped to active conversation participants (`${conversation_id}/${sender_id}/...`); regenerated [types/database.ts](./types/database.ts).
  - Created [lib/validation/media.ts](./lib/validation/media.ts) centralizing magic-byte image checks, conversation-scoped attachment URL/path validation, and safe `http://`/`https://` inline link tokenization (`javascript:`/`data:`/`file:` rejected); reused across [app/api/uploads/media/route.ts](./app/api/uploads/media/route.ts) and new [app/api/conversations/[id]/attachments/route.ts](./app/api/conversations/[id]/attachments/route.ts) (`POST` upload + `GET` participant-authenticated stream).
  - Updated [app/api/conversations/[id]/messages/route.ts](./app/api/conversations/[id]/messages/route.ts), [app/messages/page.tsx](./app/messages/page.tsx), and [messages-client.tsx](./components/messages/messages-client.tsx) to support image attachments (picker + paste), attachment preview + lightbox modal, clickable HTTP(S) link chips, and validated link insertion toolbar.
  - Added unit and security tests in [media-validation.test.ts](./tests/unit/media-validation.test.ts), [messages-client.test.tsx](./tests/unit/messages-client.test.tsx), and [api-guards.test.ts](./tests/security/api-guards.test.ts).

---

## [0.5.1-responsive-messages-ui-tokens] - 2026-12-14

### Fixed
- **Messages Mobile/Tablet Responsiveness & Visual Layout:**
  - Fixed CSS Grid vertical/horizontal clipping in [messages-client.tsx](./components/messages/messages-client.tsx) (`grid-rows-[minmax(0,1fr)]`, `min-w-0` on sidebar/thread panels, `minmax(0,1fr)` desktop columns, `[overflow-wrap:anywhere]` message wrapping, dynamic `100dvh` height sizing, anti-zoom `text-base sm:text-sm` inputs, and compact mobile thread header/composer spacing) and [app/messages/page.tsx](./app/messages/page.tsx).
  - Added mobile viewport height scrolling (`max-h-[calc(100dvh-2rem)] overflow-y-auto`) to [dialog.tsx](./components/ui/dialog.tsx) so modals (`New chat`, confirmations, edits) never clip on short screens.
  - Replaced undefined `bg-surface` / `border-line-strong` classes with configured `bg-panel` / `border-mint/40` tokens and wrapped long notification text in [notifications-list.tsx](./components/notifications/notifications-list.tsx).

---

## [0.5.0-announcements-messages-notifications] - 2026-12-14

### Added & Improved
- **Admin Announcements Lifecycle & Broadcasts:**
  - Added migration [20261214001000_announcements_archive_and_notify.sql](./supabase/migrations/20261214001000_announcements_archive_and_notify.sql) (`updated_at`, `archive_previous_announcements()` trigger moving prior active banners into Announcement Logs when publishing a new live announcement, and `notify_users_on_announcement()` broadcasting `ANNOUNCEMENT` notifications to active users).
  - Implemented `GET`, `POST`, `PATCH`, and `DELETE` endpoints in [app/api/admin/announcements/route.ts](./app/api/admin/announcements/route.ts) with audited log writes, and upgraded [admin-console.tsx](./components/admin/admin-console.tsx) with separate Current Live Announcement vs Announcement Logs sections, Edit dialog, Move to Logs / Make Live toggle, Delete confirmation dialog, and explicit error alerts.
  - Updated [home.service.ts](./lib/services/home.service.ts) and [app/page.tsx](./app/page.tsx) to show only the latest active announcement ordered by `starts_at desc, created_at desc`.
- **Social Direct Messaging Inbox Redesign:**
  - Redesigned [messages-client.tsx](./components/messages/messages-client.tsx), [app/messages/page.tsx](./app/messages/page.tsx), and [app/api/conversations/route.ts](./app/api/conversations/route.ts) into a two-pane social chat layout showing the conversation user list first (`Chats`, avatars, latest message previews, unread dots, live search, `New chat` dialog), opening threads on selection or via `?c=<id>`, supporting mobile back navigation and Enter-to-send, plus unit tests in [messages-client.test.tsx](./tests/unit/messages-client.test.tsx).
- **Comprehensive Event-Driven User Notifications:**
  - Added migrations [20261214001100_comprehensive_user_notifications.sql](./supabase/migrations/20261214001100_comprehensive_user_notifications.sql) and [20261214001200_fix_comment_notify_record_vars.sql](./supabase/migrations/20261214001200_fix_comment_notify_record_vars.sql) adding `notifications_user_created_idx`, block/active-account guards, and triggers across `follows`, `project_follows`, `project_votes`, `comments` (+ `@username` mentions), `discussions`, `reactions`, `project_milestones`, `collaboration_activities` (all types including milestones & progress updates), `token_launches`, `user_achievements`, profile verification/role changes, project moderation/featuring, and report resolutions.
  - Upgraded [notifications-list.tsx](./components/notifications/notifications-list.tsx) with filter tabs (`All`, `Unread`, `Proposals & Collabs`, `Messages`, `Follows & Comments`, `Launches & System`), color-coded type badges, auto-mark-read link opens, Realtime `INSERT` + `UPDATE` syncing, and error handling in [app/api/notifications/route.ts](./app/api/notifications/route.ts); made recent notifications clickable in [dashboard-client.tsx](./components/dashboard/dashboard-client.tsx); added unit tests in [notifications-list.test.tsx](./tests/unit/notifications-list.test.tsx).

---

## [0.4.0-x-accounts] - 2026-12-14

### Added
- **Universal User X (Twitter) Account Linking:**
  - Added migration [20261214000900_user_x_account.sql](./supabase/migrations/20261214000900_user_x_account.sql) adding `x_username`, canonical `x_url`, format constraints, partial lowercase index, and backfill from `creator_profiles.community_links->>'x'`; regenerated [types/database.ts](./types/database.ts).
  - Added strict `parseXAccountInput` & `optionalXAccountSchema` validation in [common.ts](./lib/validation/common.ts) and [profiles.ts](./lib/validation/profiles.ts) accepting `@handle` or `x.com`/`twitter.com` profile URLs while blocking non-X domains and unsafe schemes.
  - Enabled X account editing for all user roles (Community, Developer, Creator) in [profile-editor.tsx](./components/profiles/profile-editor.tsx) and displayed X links via [x-account-link.tsx](./components/profiles/x-account-link.tsx) across `/u/[username]`, `/dashboard`, `/developers`, `/creators`, and `/projects/[slug]`.
  - Added unit tests for X handle/URL parsing & schema guards in [validation.test.ts](./tests/unit/validation.test.ts).

---

## [0.3.1-vercel-optional-readme] - 2026-12-14

### Added & Updated
- Deployed PumpTek to Vercel (`https://pumptek-rouge.vercel.app`, project `prj_JMuZ4Haopub9GxaoGr3lBwmm231l`) wired to Supabase (`yvicqioacuctflpxhytu`) and verified live `HTTP 200` health and page responses.
- Created [OPTIONAL.md](./OPTIONAL.md) documenting optional server credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN`, `SOLANA_RPC_URL`), optional SMTP/custom-domain/CSP/rate-limit upgrades, SQL advisor policy-split cleanup, Playwright E2E backlog, and Milestone 8 features.
- Upgraded [README.md](./README.md) with live deployment links, badges, Mermaid architecture overview, visual capability/reputation tables, and full documentation index.

---

## [0.3.0-docs-legal-help] - 2026-12-14

### Added & Updated
- **Product, Technical & Operations Documentation Suite:**
  - Authored [PRD.md](./PRD.md), [TRD.md](./TRD.md), [DEPLOYMENT.md](./DEPLOYMENT.md), [RUNBOOK.md](./RUNBOOK.md), and [TESTING.md](./TESTING.md).
  - Upgraded [README.md](./README.md) with documentation index, implemented route/capability tables, non-custodial trust/reputation rules, repository structure, and verified quick-start instructions.
- **Privacy, Terms & Help Pages:**
  - Built `/privacy` ([app/privacy/page.tsx](./app/privacy/page.tsx)) detailing authentication, RLS data isolation, Supabase Storage boundaries, and strict non-custodial zero-private-key assurances.
  - Built `/terms` ([app/terms/page.tsx](./app/terms/page.tsx)) detailing non-custodial/no-advice rules, `UNVERIFIED_OFF_PLATFORM` collaboration disclaimers, token launch verification tiers, and fair-conduct rules.
  - Built `/help` ([app/help/page.tsx](./app/help/page.tsx) & [components/help/help-center.tsx](./components/help/help-center.tsx)) featuring searchable/filterable FAQs, quick-start cards, and live `REPUTATION_RULES` reference table.
  - Wired `/help`, `/privacy`, and `/terms` links cleanly across [footer.tsx](./components/layout/footer.tsx), [auth-form.tsx](./components/auth/auth-form.tsx), and [navbar-client.tsx](./components/layout/navbar-client.tsx) mobile navigation, plus unit tests in [help-legal-pages.test.tsx](./tests/unit/help-legal-pages.test.tsx).

---

## [0.2.0-supabase-platform] - 2026-12-14

### Removed
- Removed local PostgreSQL / Prisma / NextAuth starter stubs (`prisma/`, `auth.ts`, `lib/db.ts`, `app/api/auth/`, `components/navbar.tsx`) and uninstalled `prisma`, `@prisma/client`, `next-auth`, `@auth/prisma-adapter` in accordance with `ADR-001`.

### Added & Changed
- **Supabase Platform Integration (`yvicqioacuctflpxhytu`):** Added `@supabase/supabase-js` and `@supabase/ssr` client layers (`lib/supabase/{env,client,server,middleware,admin}.ts`, `middleware.ts`), applied 8 SQL migrations (`20261214000100`–`20261214000800`) covering identity/RBAC, project marketplace, collaboration engine, wallets/launches, community/realtime messaging/notifications, reputation/moderation/storage buckets, covering FK indexes, and `anon` RLS predicate grants; generated `types/database.ts`.
- **Application Modules Implemented (Milestones 1–7 Core):**
  - Design system primitives (`components/ui/*`), dark palette tokens (`#080B12`/`#101722`/`#151F2C`/`#42E6C0`/`#7589FF`), responsive Navbar + mobile drawer.
  - Auth & Profiles (`/login`, `/register`, `/onboarding`, `/u/[username]`, `/api/profiles/me`, `/api/uploads/media`).
  - Project Marketplace & Directories (`/projects/**`, `/developers`, `/creators`, `GET/POST/PATCH/DELETE` CRUD, FTS search, votes, bookmarks, follows, milestones, GitHub API check).
  - Collaboration Engine (`/collaborate`, `/collaborations/**`) with immutable `agreement_versions`, per-party approvals, mutual publication consent, milestones, and realtime timeline updates.
  - Community, Messaging & Notifications (`/community/**`, `/messages`, `/notifications`, `/dashboard`, polls, reactions, user blocking).
  - Non-custodial Solana Wallet Challenge/Ed25519 Verify (`/api/wallets/**`), Launch Directory (`/launches/**`), Idempotent Reputation Ledger + 7-category Leaderboard (`/leaderboard`), and Admin/Moderator Console (`/admin`).
- **Tooling & Verification:** Configured native ESLint 9 flat config (`eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`), Vitest unit/security/live-Supabase RLS integration tests (`tests/unit/*`, `tests/security/*`, `tests/integration/supabase-rls.test.ts`), Next 15.5 top-level `typedRoutes`, and resolved React Hook state-in-effect warnings.

---

## [0.1.0-audit] - 2026-12-14

### Audited
- Inspected initial Next.js 15 / React 19 / TypeScript starter repository (`app/`, `components/`, `lib/`, `prisma/`, `auth.ts`, `package.json`).
- Identified gaps: missing `.env`, missing ESLint configuration, `TS2322` error in `components/navbar.tsx` under `typedRoutes`, starter Prisma/NextAuth stubs requiring migration to Supabase (per user direction), and unimplemented interactive workflows across marketplace, collaborations, directories, community, messaging, launches, reputation, and admin.
- Verified connected Supabase project (`dmobvhevocjpryupnnqk`) is currently paused and awaiting restoration before schema inspection and migrations.

### Added
- Established permanent coding-agent and engineering documentation suite at repository root:
  - `AGENTS.md`, `GEMINI.md`, `ARCHITECTURE.md`, `DATABASE.md`, `ROADMAP.md`, `TASKS.md`, `DECISIONS.md`, `SECURITY.md`, `API.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, and expanded `README.md`.
- Updated `.env.example` for Supabase configuration (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, optional `SOLANA_RPC_URL`).
