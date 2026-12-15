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

> **Reminder (`PT-032` — Future Action):** Supabase confirmation, magic-link, and password-reset emails currently use Supabase's default template/sender because the connected Supabase MCP cannot edit hosted Auth template settings (`mailer_templates_*`). PumpTek's backend ([/auth/confirm](./app/auth/confirm/route.ts), [/auth/callback](./app/auth/callback/route.ts), and Postgres trigger `on_auth_user_confirmed`) is already wired—follow the steps below whenever you are ready to apply PumpTek's branded emails.

### [ ] Custom Supabase Auth Email Templates (`PT-032`)

Choose **one** of the three approaches below:

#### Approach A: Supabase Dashboard UI *(Recommended & Fastest — no extra API keys needed)*
1. Open **Supabase Dashboard (`yvicqioacuctflpxhytu`) → Authentication → URL Configuration** and confirm both callback routes are in **Redirect URLs**:
   - `https://pumptek-rouge.vercel.app/auth/callback*` *(and `http://localhost:3000/auth/callback*` for local dev)*
   - `https://pumptek-rouge.vercel.app/auth/confirm*` *(or your custom domain once configured)*
2. Go to **Authentication → Emails (Templates)** and customize the subjects & HTML bodies below.
   - *Link variable note:* Keep `{{ .ConfirmationURL }}` (preserves `emailRedirectTo` query params such as `?ref=...`), or switch the `href` to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` for direct server-side OTP hash verification via [/auth/confirm](./app/auth/confirm/route.ts) (`on_auth_user_confirmed` awards referral XP cleanly in both cases).
   - *Anti-prefetching note:* If corporate mail scanners (`Safe Links`) consume links automatically, include `{{ .Token }}` (6-digit OTP) in the body as fallback or route via `/auth/confirm`.

1. **Confirm signup**
   - **Subject:** `Confirm your PumpTek account`
   - **Body:**
   ```html
   <div style="margin:0;padding:32px 16px;background-color:#080B12;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F5F7FA;">
     <div style="max-width:540px;margin:0 auto;background-color:#101722;border:1px solid #263243;border-radius:16px;padding:32px;">
       <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#42E6C0;">PUMPTEK</p>
       <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#F5F7FA;">Confirm your email address</h1>
       <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#94A3B8;">
         Welcome to PumpTek — where technology developers and Pump.fun creators collaborate around transparent agreements and earned reputation.
       </p>
       <p style="margin:0 0 24px;">
         <a href="{{ .ConfirmationURL }}" style="display:inline-block;background-color:#42E6C0;color:#080B12;font-size:14px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;">
           Verify &amp; Complete Profile
         </a>
       </p>
       <p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:#94A3B8;">
         Or copy this link into your browser:<br />
         <span style="color:#F5F7FA;word-break:break-all;">{{ .ConfirmationURL }}</span>
       </p>
       <hr style="border:none;border-top:1px solid #263243;margin:24px 0;" />
       <p style="margin:0;font-size:11px;line-height:1.5;color:#94A3B8;">
         Non-custodial platform: PumpTek will never ask for private keys or recovery seed phrases. If you didn&apos;t create an account, you can safely ignore this email.<br />
         Official X: <a href="https://x.com/_pumptek" style="color:#42E6C0;text-decoration:none;">@_pumptek</a>
       </p>
     </div>
   </div>
   ```

2. **Magic Link**
   - **Subject:** `Your PumpTek sign-in link`
   - **Body:**
   ```html
   <div style="margin:0;padding:32px 16px;background-color:#080B12;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F5F7FA;">
     <div style="max-width:540px;margin:0 auto;background-color:#101722;border:1px solid #263243;border-radius:16px;padding:32px;">
       <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#42E6C0;">PUMPTEK</p>
       <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#F5F7FA;">Sign in to PumpTek</h1>
       <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#94A3B8;">
         Use this single-use sign-in link to access your account. It expires shortly.
       </p>
       <p style="margin:0 0 24px;">
         <a href="{{ .ConfirmationURL }}" style="display:inline-block;background-color:#42E6C0;color:#080B12;font-size:14px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;">
           Sign In to PumpTek
         </a>
       </p>
       <hr style="border:none;border-top:1px solid #263243;margin:24px 0;" />
       <p style="margin:0;font-size:11px;line-height:1.5;color:#94A3B8;">
         If you didn&apos;t request this link, you can safely ignore this email. · <a href="https://x.com/_pumptek" style="color:#42E6C0;text-decoration:none;">@_pumptek</a>
       </p>
     </div>
   </div>
   ```

3. **Reset Password & Change Email** *(Optional matching polish)*
   - Update **Reset password** (`{{ .ConfirmationURL }}`, button text `Reset Password`) and **Change email address** (`Confirm {{ .NewEmail }}`) using the same dark card wrapper above.

#### Approach B: One-Command Update via Supabase Management API
1. Generate a scoped Personal Access Token at `https://supabase.com/dashboard/account/tokens`.
2. Export your token and back up current templates:
   ```bash
   export SUPABASE_ACCESS_TOKEN="sbp_..."
   export PROJECT_REF="yvicqioacuctflpxhytu"
   curl -s "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" > auth-config-backup.json
   ```
3. Push updated subjects & templates (`mailer_subjects_confirmation`, `mailer_templates_confirmation_content`, `mailer_subjects_magic_link`, `mailer_templates_magic_link_content`):
   ```bash
   curl -X PATCH "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "mailer_subjects_confirmation": "Confirm your PumpTek account",
       "mailer_templates_confirmation_content": "<div style=\"margin:0;padding:32px 16px;background-color:#080B12;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#F5F7FA;\"><div style=\"max-width:540px;margin:0 auto;background-color:#101722;border:1px solid #263243;border-radius:16px;padding:32px;\"><p style=\"margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#42E6C0;\">PUMPTEK</p><h1 style=\"margin:0 0 12px;font-size:22px;color:#F5F7FA;\">Confirm your email address</h1><p style=\"margin:0 0 24px;font-size:14px;line-height:1.6;color:#94A3B8;\">Welcome to PumpTek — where technology developers and Pump.fun creators collaborate around transparent agreements and earned reputation.</p><p style=\"margin:0 0 24px;\"><a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;background-color:#42E6C0;color:#080B12;font-size:14px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;\">Verify &amp; Complete Profile</a></p><hr style=\"border:none;border-top:1px solid #263243;margin:24px 0;\" /><p style=\"margin:0;font-size:11px;line-height:1.5;color:#94A3B8;\">Non-custodial platform: PumpTek will never ask for private keys or seed phrases. Official X: https://x.com/_pumptek</p></div></div>"
     }'
   ```

#### Approach C: Full React Email Pipeline (`Send Email` Auth Hook + Resend)
1. Create an account + verify your sending domain in **Resend** (disable click/open tracking so verification links are never rewritten) and generate a `RESEND_API_KEY`.
2. Scaffold and deploy a `send-email` Edge Function (`supabase/functions/send-email/index.ts`, verified via `standardwebhooks` + `SEND_EMAIL_HOOK_SECRET`) using Supabase CLI or MCP `deploy_edge_function` + `create_edge_function_secret`.
3. Enable **Supabase Dashboard → Authentication → Hooks → Send Email Hook** pointing to your `send-email` Edge Function URL and paste the generated `SEND_EMAIL_HOOK_SECRET`.

---

### [ ] Custom SMTP Provider in Supabase Auth
- **Why:** Supabase's built-in email sender enforces tight hourly/rate limits for transactional magic links and password-reset/confirmation emails, and sends from a generic `noreply@mail.app.supabase.io` address.
- **Where:** Supabase Dashboard → **Authentication → Email (SMTP Settings)** (e.g., Resend, Postmark, AWS SES — disable external click-tracking so verification tokens stay intact).

### [ ] Vercel Preview Deployment Redirect Allowlist
- **Why:** Lets Git branch Preview URLs test OAuth/Magic Links cleanly without redirecting to production.
- **Where:** Supabase Dashboard → **Authentication → URL Configuration → Redirect URLs** — add:
  ```text
  https://pumptek-*-yashab-alams-projects.vercel.app/auth/callback*
  https://pumptek-*-yashab-alams-projects.vercel.app/auth/confirm*
  ```

### [ ] Custom Domain Setup (`pumptek.online`)
1. **[x] Vercel Project Domains Configured (`prj_JMuZ4Haopub9GxaoGr3lBwmm231l`):**
   - `pumptek.online` added & verified (`primary` apex domain).
   - `www.pumptek.online` added & verified (`308` permanent redirect → `pumptek.online`).
2. **[x] `NEXT_PUBLIC_APP_URL` Updated on Vercel:**
   - Updated Vercel env var `NEXT_PUBLIC_APP_URL` (`Production` / `Preview`) to `https://pumptek.online`.
3. **[ ] Add Hostinger DNS Records (`Domains → pumptek.online → DNS / Nameservers`):**
   - Remove any default Hostinger parking `A`, `AAAA`, or `CNAME` records on `@` and `www`.
   - Add:
     - `A` record | Name: `@` | Points to: `216.198.79.1` | TTL: `3600`
     - `CNAME` record | Name: `www` | Target: `8eacd01208fb4bfa.vercel-dns-017.com` *(or `cname.vercel-dns.com`)* | TTL: `3600`
4. **[ ] Update Supabase Auth URL Configuration (`yvicqioacuctflpxhytu` → Authentication → URL Configuration):**
   - Set **Site URL** to `https://pumptek.online`.
   - Add `https://pumptek.online/auth/callback*` and `https://pumptek.online/auth/confirm*` to **Redirect URLs** *(keep `https://pumptek-rouge.vercel.app/...` while transitioning)*.
5. **[ ] Update GitHub OAuth App Homepage URL:**
   - In GitHub Developer Settings → OAuth Apps → PumpTek, set **Homepage URL** to `https://pumptek.online` *(keep Authorization callback URL as `https://yvicqioacuctflpxhytu.supabase.co/auth/v1/callback`)*.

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
