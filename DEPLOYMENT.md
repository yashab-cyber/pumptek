# DEPLOYMENT.md — PumpTek Deployment & Supabase Operations Guide

This guide covers configuring Supabase, deploying PumpTek (Next.js 15 App Router), validating environment variables, and verifying runtime health.

---

## 1. Prerequisites

- **Node.js:** `20.9+` with `npm`
- **Supabase Project:** Active project providing PostgreSQL, Auth, Storage, and Realtime *(do **not** provision or run a separate local Postgres database)*
- **Hosting Platform:** Vercel, Docker/Node standalone server (`npm run build && npm run start`), or equivalent Node.js host supporting HTTPS cookies and Next.js middleware

---

## 2. Environment Variables Matrix

Copy `.env.example` to `.env` for local runs or configure variables in your deployment provider dashboard:

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public / Server | **Yes** | Canonical origin (e.g. `https://pumptek.yourdomain.com`, `http://localhost:3000` locally) used for metadataBase & auth callbacks |
| `NEXT_PUBLIC_SUPABASE_URL` | Public / Server | **Yes** | Supabase project HTTPS URL (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public / Server | **Yes** *(or `ANON_KEY`)* | Supabase client publishable key (`sb_publishable_...`) used with `@supabase/ssr` and RLS |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public / Server | Optional fallback | Legacy anon key fallback if `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is omitted |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Recommended | Required only for privileged server updates outside caller RLS: persisting `WALLET_SIGNED` wallet verifications (`/api/wallets/verify`) and `github_verified = true` badges (`/api/projects/[id]/verify-github`). **Never** prefix with `NEXT_PUBLIC_` or commit to Git. |
| `SOLANA_RPC_URL` | Server-only | Optional | Read-only Solana RPC endpoint for future on-chain mint confirmation enrichment |
| `GITHUB_TOKEN` | Server-only | Optional | GitHub Personal/App token raising REST API rate limits during repository verification checks |

---

## 3. Supabase Provisioning Checklist

1. **Apply Database Migrations:**
   Run all chronological SQL files in `supabase/migrations/` (`20261214000100` through `20261214000800`) via Supabase CLI (`supabase db push`) or Supabase MCP (`apply_migration`).
2. **Verify Storage Buckets:**
   Migration `20261214000600` provisions public-read buckets `avatars` (2 MB limit) and `project-media` (5 MB limit) with user-prefixed `storage.objects` write policies.
3. **Verify Realtime Publication:**
   Migration `20261214000500` enables `supabase_realtime` for `public.messages`, `public.notifications`, and `public.collaboration_activities`.
4. **Configure Supabase Auth Providers (`Authentication -> Providers`):**
   - **Email:** Enable Email/Password & Magic Link OTP. Configure custom production SMTP in Supabase so auth emails avoid shared rate limits.
   - **GitHub OAuth:** Create a GitHub OAuth App with Authorization callback URL `https://<project-ref>.supabase.co/auth/v1/callback`, then enter Client ID & Secret into Supabase.
   - **Redirect Allowlist (`Authentication -> URL Configuration`):**
     - Site URL: `https://your-production-domain`
     - Additional Redirect URLs: `https://your-production-domain/auth/callback`, `https://your-production-domain/auth/confirm`
5. **Bootstrap First Administrator (Manual SQL Step):**
   Users cannot self-assign `ADMIN` or `MODERATOR`. To promote a founder account after initial signup, run inside Supabase Studio SQL Editor:
   ```sql
   update public.users
   set primary_role = 'ADMIN'
   where id = '<user-uuid>';

   insert into public.user_roles (user_id, role)
   values ('<user-uuid>', 'ADMIN')
   on conflict (user_id, role) do nothing;
   ```
6. **Optional Performance Advisor Cleanup:**
   In Supabase Studio SQL Editor, split the 5 `FOR ALL` admin/owner policies on `project_categories`, `project_milestones`, `collaboration_milestones`, `feature_flags`, and `platform_announcements` into explicit `INSERT`, `UPDATE`, and `DELETE` policies to eliminate `multiple_permissive_policies` warnings.

---

## 4. Build, Release & Health Verification

Before deploying every release:
```bash
npm ci
npx tsc --noEmit
npm run lint
npm test
npm run build
```

After deployment, verify:
- `GET /api/health` returns HTTP `200` with `"supabase": "connected"` and expected capability flags (`serviceRoleConfigured`, `githubTokenConfigured`, `solanaRpcConfigured`).
- Unauthenticated visitors can load `/`, `/projects`, `/developers`, `/creators`, `/launches`, `/community`, `/leaderboard`, `/help`, `/privacy`, `/terms` without RLS `42501` errors.
- Unauthenticated `POST` requests to `/api/projects`, `/api/collaborations`, `/api/wallets/challenge`, and `/api/admin/*` return `401`.
