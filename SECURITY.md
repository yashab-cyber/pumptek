# SECURITY.md — PumpTek Security Policy & Architecture Controls

---

## 1. Security Posture

PumpTek connects technology builders and crypto launch creators. Because Web3 ecosystems attract phishing, impersonation, Sybil spam, and wallet-draining attacks, security is treated as a first-class engineering invariant across every layer.

---

## 2. Core Non-Negotiable Rules

1. **Zero Private Key / Seed Phrase Handling:**
   - PumpTek **never** requests, collects, transmits, logs, or stores user wallet private keys or recovery seed phrases.
   - All wallet connections use public keys and standard message-signing prompts (`signMessage`).
2. **Nonce-Based Solana Wallet Verification:**
   - Wallet ownership is verified exclusively via a server-generated, single-use, short-lived cryptographic nonce stored in `wallet_verifications` with explicit domain/user binding.
   - Signatures are verified server-side using Ed25519 against the claimed Solana public key and exact canonical challenge message.
   - Consumed or expired nonces are rejected to prevent replay attacks.
   - Never treat a pasted wallet address in a form field as verified ownership.
3. **Authentication & Session Integrity:**
   - Authentication is handled via **Supabase Auth** (`@supabase/ssr`) with HTTP-only cookies refreshed in Next.js middleware.
   - Server handlers and actions **must** verify identity using `supabase.auth.getUser()`, never trusting client-supplied `userId`, `role`, or session headers.
4. **Role-Based Access Control (RBAC) & Row Level Security (RLS):**
   - Roles (`COMMUNITY`, `DEVELOPER`, `CREATOR`, `MODERATOR`, `ADMIN`) and resource ownership are enforced in **both** the Next.js server layer and PostgreSQL RLS policies.
   - `MODERATOR` and `ADMIN` permissions can only be granted by authorized admins via audited server paths or database migrations—never via user signup or profile forms.
5. **Collaboration Agreement Immutability:**
   - Each proposal revision creates an immutable `agreement_versions` row.
   - No participant may approve terms on behalf of another participant.
   - Approved agreements cannot be edited silently; updates require a new version and renewed mutual approval.
6. **Honest Provenance & Assisted Launch Boundaries:**
   - PumpTek never autonomously creates tokens, executes trades, or custodies assets.
   - Launch records distinguish `USER_SUBMITTED`, `WALLET_SIGNED`, `ONCHAIN_VERIFIED`, and `EXTERNAL_INTEGRATION` provenance tiers.
7. **Input Validation, XSS & SSRF Protections:**
   - Every API input and form submission is validated with **Zod**.
   - External URLs (`githubUrl`, `demoUrl`, `websiteUrl`, `pumpFunUrl`) are restricted to `https:`/`http:` (rejecting `javascript:`, `data:`, `vbscript:`, private-IP SSRF targets for any future server-side fetcher).
   - User-generated text is rendered safely without unsanitized HTML injection.
8. **File Upload Safety (Supabase Storage):**
   - Uploads are constrained by authenticated ownership path prefixes, strict MIME allowlists (`image/png`, `image/jpeg`, `image/webp`), and file-size ceilings enforced by API validation and Storage RLS.
9. **Rate Limiting, Audit Logs & Anti-Abuse:**
   - Rate limiting covers authentication attempts, wallet challenges, messaging, comments, votes, project creation, and report submissions.
   - All privileged administrative/moderation actions (`account_suspend`, `role_change`, `content_remove`, `reputation_rollback`, `dispute_resolve`) write immutable records to `audit_logs`.

---

## 3. Secret Management

- Never commit `.env`, `.env.local`, service role keys, OAuth secrets, or database passwords.
- `SUPABASE_SERVICE_ROLE_KEY` (when configured for privileged server operations) must **never** be prefixed with `NEXT_PUBLIC_` or imported into Client Components.
- Rotate credentials immediately if accidental exposure is suspected.

---

## 4. Dependency Security

- Keep dependencies up to date and avoid unmaintained packages.
- Run `npm audit` and review lockfile updates before release.
- Prefer standard platform APIs and minimal, well-audited libraries (`zod`, `@supabase/ssr`, `@supabase/supabase-js`).

---

## 5. Reporting a Vulnerability (Responsible Disclosure)

If you discover a security vulnerability in PumpTek:

1. **Do not** open a public GitHub issue with exploit details or proof-of-concept payloads.
2. **Do not** test vulnerabilities against other users' accounts, private collaborations, or live production data.
3. Report privately to the maintainers via the repository's private security advisory channel (or designated `security@pumptek` contact configured for deployment), including:
   - Affected endpoint, component, or table/RLS policy.
   - Steps to reproduce and potential impact.
   - Suggested remediation if available.
4. Maintainers will acknowledge receipt, investigate root causes, apply fixes + regression tests, and coordinate disclosure once patched.
