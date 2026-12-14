# OPTIONAL.md — Optional Enhancements, Secrets & Post-Launch Checklist

PumpTek's core platform is deployed and live on Vercel (`https://pumptek-rouge.vercel.app`) backed by Supabase (`yvicqioacuctflpxhytu`) with required public environment variables already configured. Everything in this file is **optional** or **post-launch**, organized so you can enable each piece whenever you are ready.

---

## 1. Optional Server & Integration Credentials

None of these are required for browsing, auth, marketplace publishing, collaborations, messaging, community, reputation, or admin governance. Add them in **Vercel Dashboard → `pumptek` → Settings → Environment Variables** *(and locally in `.env`)* when you want the extra capabilities below.

### [ ] `SUPABASE_SERVICE_ROLE_KEY` *(Server-only · Sensitive)*
- **Where to find it:** Supabase Dashboard (`yvicqioacuctflpxhytu`) → **Project Settings → API → `service_role` / Secret key**.
- **Security rule:** Mark it **Sensitive / Encrypted** in Vercel (`Production`, `Preview`). **Never** prefix with `NEXT_PUBLIC_` or commit to Git.
- **What it unlocks:**
  - Persisting `verification_status = 'WALLET_SIGNED'` in [POST /api/wallets/verify](./app/api/wallets/verify/route.ts) after Ed25519 signature verification.
  - Persisting `github_verified = true` in [POST /api/projects/[id]/verify-github](./app/api/projects/[id]/verify-github/route.ts) after verifying GitHub repo ownership.
  - *(Until configured, both endpoints safely fail with `503 SERVER_CONFIG_REQUIRED` rather than faking verified badges.)*
- **After adding:** Trigger a Vercel redeploy on `main`.

### [ ] `GITHUB_TOKEN` *(Server-only · Optional)*
- **What it unlocks:** Higher GitHub REST API rate limits (`5,000 req/hr` instead of `60 req/hr`) when builders verify repository metadata in `/api/projects/[id]/verify-github`.
- **Scope needed:** Public read-only token (or fine-grained token with zero write permissions).

### [ ] `SOLANA_RPC_URL` *(Server-only · Optional)*
- **What it unlocks:** Configured read-only RPC boundary (`helius`, `quicknode`, `alchemy`, or Solana mainnet RPC) for upgrading eligible launches from `WALLET_SIGNED` to `ONCHAIN_VERIFIED` when on-chain mint confirmation workers are enabled.

---

## 2. Optional Auth, Email & Domain Polish

### [ ] Custom SMTP Provider in Supabase Auth
- **Why:** Supabase's built-in email sender enforces tight hourly/rate limits for transactional magic links and password-reset/confirmation emails.
- **Where:** Supabase Dashboard → **Authentication → Email (SMTP Settings)** (e.g., Resend, Postmark, AWS SES).

### [ ] Vercel Preview Deployment Redirect Allowlist
- **Why:** Lets Git branch Preview URLs test OAuth/Magic Links cleanly without redirecting to production.
- **Where:** Supabase Dashboard → **Authentication → URL Configuration → Redirect URLs** — add:
  ```text
  https://pumptek-*-yashab-alams-projects.vercel.app/auth/callback*
  https://pumptek-*-yashab-alams-projects.vercel.app/auth/confirm*
  ```

### [ ] Custom Domain Setup
When you attach a custom domain (e.g., `https://pumptek.io`):
1. Add the domain in **Vercel Dashboard → `pumptek` → Settings → Domains**.
2. Update `NEXT_PUBLIC_APP_URL` (`Production`) in Vercel to your custom domain and redeploy.
3. Update **Site URL** and **Redirect URLs** in Supabase **Authentication → URL Configuration**.
4. Update the GitHub OAuth App **Homepage URL** in GitHub Developer Settings.

---

## 3. Optional Security Hardening

### [ ] Explicit `Content-Security-Policy` (CSP) Header
- Basic HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) are already active in [next.config.ts](./next.config.ts).
- **Optional upgrade:** Add a `Content-Security-Policy` header permitting `'self'`, `https://yvicqioacuctflpxhytu.supabase.co`, `wss://yvicqioacuctflpxhytu.supabase.co`, and external `https:` image avatars/banners (test `/projects`, `/messages`, `/collaborations/[id]`, and wallet sign-in flows after adding).

### [ ] Distributed Rate Limiter (Multi-Instance Scaling)
- Currently [lib/security/rate-limit.ts](./lib/security/rate-limit.ts) uses an in-memory fixed-window bucket map per serverless instance.
- **Optional upgrade:** Swap the storage adapter to Upstash Redis / Vercel KV once traffic grows across multiple edge/lambda regions.

---

## 4. Optional Database Performance Advisor Cleanup

Supabase's Performance Advisor currently notes **5 non-blocking `multiple_permissive_policies`** warnings where `FOR ALL` admin/owner policies overlap `FOR SELECT` policies (skipped in automated MCP runs because `DROP POLICY` triggers interactive destructive confirmation).

You can clean those up anytime inside **Supabase Dashboard → SQL Editor**:

```sql
-- 1. public.project_categories
drop policy if exists project_categories_admin_write on public.project_categories;
create policy project_categories_admin_insert on public.project_categories for insert to authenticated with check ((select private.is_admin()));
create policy project_categories_admin_update on public.project_categories for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy project_categories_admin_delete on public.project_categories for delete to authenticated using ((select private.is_admin()));

-- 2. public.project_milestones
drop policy if exists project_milestones_write_owner on public.project_milestones;
create policy project_milestones_insert_owner on public.project_milestones for insert to authenticated
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())) and (select private.is_active_user()));
create policy project_milestones_update_owner on public.project_milestones for update to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())) or (select private.is_moderator_or_admin()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())) or (select private.is_moderator_or_admin()));
create policy project_milestones_delete_owner on public.project_milestones for delete to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())) or (select private.is_moderator_or_admin()));

-- 3. public.collaboration_milestones
drop policy if exists collaboration_milestones_write_participant on public.collaboration_milestones;
create policy collaboration_milestones_insert_part on public.collaboration_milestones for insert to authenticated
  with check ((select private.is_collaboration_participant(collaboration_id)) and (select private.is_active_user()));
create policy collaboration_milestones_update_part on public.collaboration_milestones for update to authenticated
  using ((select private.is_collaboration_participant(collaboration_id)) and (select private.is_active_user()))
  with check ((select private.is_collaboration_participant(collaboration_id)) and (select private.is_active_user()));
create policy collaboration_milestones_delete_part on public.collaboration_milestones for delete to authenticated
  using ((select private.is_collaboration_participant(collaboration_id)) or (select private.is_moderator_or_admin()));

-- 4. public.feature_flags
drop policy if exists feature_flags_admin_write on public.feature_flags;
create policy feature_flags_admin_insert on public.feature_flags for insert to authenticated with check ((select private.is_admin()));
create policy feature_flags_admin_update on public.feature_flags for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy feature_flags_admin_delete on public.feature_flags for delete to authenticated using ((select private.is_admin()));

-- 5. public.platform_announcements
drop policy if exists platform_announcements_write_admin on public.platform_announcements;
create policy platform_announcements_admin_insert on public.platform_announcements for insert to authenticated with check ((select private.is_admin()));
create policy platform_announcements_admin_update on public.platform_announcements for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy platform_announcements_admin_delete on public.platform_announcements for delete to authenticated using ((select private.is_admin()));
```

---

## 5. Optional QA, CI & Automation

- **[ ] Playwright E2E Browser Suite (`PT-026`):** Add browser tests under `tests/e2e/` covering desktop (`1280×800`) and mobile (`390×844`) user journeys (onboarding, project creation, collaboration approval, direct messaging, wallet challenge).
- **[ ] GitHub Actions CI Workflow:** Run `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` automatically on pull requests to `main`.
- **[ ] Scheduled Background Jobs (`pg_cron` / Supabase Edge Functions):**
  - Daily/weekly inserts into `public.leaderboard_snapshots` for historical rankings.
  - Periodic purge of expired unconsumed `public.wallet_verifications` challenge nonces.
  - Optional GitHub repository re-verification checks.
- **[ ] Verified UI Screenshots:** Capture desktop/mobile screenshots in `docs/screenshots/` and embed them into [README.md](./README.md).

---

## 6. Optional Future Roadmap (`Milestone 8` in `ROADMAP.md`)

| ID | Feature | Notes |
| --- | --- | --- |
| `PT-027` | **PumpTek AI Matchmaker** | Explainable partner suggestions using tech stack, category, availability & reputation (never auto-approves proposals). |
| `PT-028` | **Project Health Score** | Transparent quality index (docs, demo, repo activity, milestones)—strictly decoupled from token price. |
| `PT-029` | **Hackathons, Grants & Organizations** | Team accounts, grant applications, competition judging without modifying core tables. |
| `PT-030` | **Public API (`/api/v1`), SDK & On-Chain Attestations** | Scoped API keys, rate-limited public endpoints, optional zero-PII Solana attestations. |
