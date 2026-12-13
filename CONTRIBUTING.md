# CONTRIBUTING.md — Contributing to PumpTek

Thank you for building **PumpTek** with us!

---

## 1. Before You Write Code

1. Read [AGENTS.md](./AGENTS.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE.md](./DATABASE.md), and [SECURITY.md](./SECURITY.md).
2. Check [TASKS.md](./TASKS.md) and [ROADMAP.md](./ROADMAP.md) to align with current milestone priorities.
3. Never introduce fake data, decorative stubs, private key prompts, or client-side-only security checks.

---

## 2. Local Development Setup

1. Install Node.js `20.9+` and `npm`.
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
3. Configure your Supabase project URL and publishable/anon key in `.env` (do not run a standalone local Postgres daemon unless explicitly developing against Supabase CLI local stack).
4. Install dependencies:
   ```bash
   npm install
   ```
5. Start development server:
   ```bash
   npm run dev
   ```

---

## 3. Engineering Standards

- **TypeScript:** Strict mode must pass (`npx tsc --noEmit`). Avoid `any` and unsafe casts.
- **Formatting & Linting:** `npm run lint` must pass cleanly.
- **Validation & Security:** Validate every external input with Zod, enforce server-side auth (`supabase.auth.getUser()`), and include RLS policies for any new Supabase tables.
- **UI Consistency:** Reuse primitives in `components/ui/`, follow the dark theme tokens (`#080B12`, `#101722`, `#151F2C`, `#42E6C0`, `#7589FF`), and support mobile viewports.

---

## 4. Commit & Pull Request Guidelines

Use **Conventional Commits**:
- `feat: add collaboration proposal revision flow`
- `fix: enforce participant check on collaboration read`
- `sec: validate Solana signature replay nonce expiry`
- `docs: update API.md for wallet verification endpoints`
- `test: add authorization tests for project deletion`

Every PR must:
1. Keep scope focused and reviewable.
2. Include unit, integration, or security tests covering new logic and failure paths.
3. Update `TASKS.md`, `ROADMAP.md`, `CHANGELOG.md`, `API.md`, and `DATABASE.md` when applicable.
4. Pass `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`.

---

## 5. Security Reporting

Please see [SECURITY.md](./SECURITY.md) for responsible disclosure rules. Do not post exploit details in public issues.
