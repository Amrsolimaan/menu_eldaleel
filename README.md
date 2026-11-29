# El-Daleel Public QR Menu (`menu_eldaleel`)

Public customer-facing QR menu web application for El-Daleel POS, hosted at `https://menu.eldaleel.online` on **Cloudflare Workers Static Assets**.

A diner scan never touches Supabase, the Flutter POS app, or the admin dashboard. At runtime the static shell reads published menu snapshots from Cloudflare R2 (`https://data.menu.eldaleel.online`) and sends batched analytics beacons to the `eldaleel-menu` Worker (`POST /b`).

## Architecture

- **Next.js static export** (`output: 'export'`, unoptimized images, no server runtime, no Tailwind).
- **Three strict layers** (`templates → ui → core`, no barrel files):
  - `src/core/` — headless engine: R2 snapshot decoders & loader, History router, i18n (Arabic + configurable `l2`, RTL/LTR), opening hours, Arabic-normalized search, pricing engine, availability (O-7 merged rule), shared cart store, pluggable submitters (WhatsApp + waiter view), beacon v1 batcher, OKLCH brand derivation + WCAG contrast guard, motion tiers (`full | lite | none`), inline `<head>` boot script.
  - `src/ui/` — shared primitives reading only role and base tokens (`src/styles/base.tokens.css`).
  - `src/templates/<id>/` — lazy-loaded templates (`restaurant` shipped in v1; `universal`, `retail`, `boutique` follow). Only the active template's chunk, CSS, sprite and fonts load.
- **Crawler-only link previews (`worker/index.ts` + `wrangler.jsonc`):**
  - Static assets (`/_next/*`, `/fonts/*`, `/icon.svg`, `/robots.txt`) bypass the Worker via `assets.run_worker_first` negative patterns and are served with `Cache-Control: public, max-age=31536000, immutable` (`public/_headers`).
  - Human browsers get a direct pass-through of `out/index.html` (`Cache-Control: public, max-age=0, must-revalidate`).
  - Link-preview crawlers (WhatsApp, Facebook, Telegram, X, Apple, Slack, Discord, LinkedIn, Pinterest) get streaming `HTMLRewriter` Open Graph & Twitter meta tags resolved from the published R2 snapshot (menu root, category, item, custom domains). Drafts and stopped/expired menus never leak menu data.
  - Custom-domain forwarding trusts `X-Menu-Original-Host` only when `X-Menu-Proxy-Secret` matches `PROXY_SECRET` in constant time.

## Local Development

```bash
npm install
npm run dev
```

- Home / live menu routes: `http://localhost:3000/<slug>` (e.g. `/<slug>/item/<itemId>`, `/<slug>/c/<catId>`, `/<slug>?draft=<token>`).
- Dev-only fixture route (excluded from production export): `http://localhost:3000/dev/fixtures?template=restaurant`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js dev server (includes `*.dev.tsx` fixture routes) |
| `npm run build` | Production static export to `out/`, followed automatically by `scripts/check-budgets.mjs` |
| `npm run lint` | ESLint (layer rules, raw color/font ban) + `scripts/check-tokens.mjs` (token/recipe/contrast/font checks) |
| `npm run typecheck` | TypeScript check for the Next.js app |
| `npm run typecheck:worker` | TypeScript check for `worker/index.ts` |
| `npm run fonts` | Regenerate self-hosted subset `.woff2` fonts under `public/fonts/` |
| `npm run deploy` | Build static export, enforce budgets, and deploy via Wrangler |

## Self-Hosted Fonts

Fonts are subsetted locally into `public/fonts/<template>/` with `scripts/subset-fonts.py` (no Google Fonts at runtime). To regenerate font subsets, install FontTools with WOFF2 support first:

```bash
pip install "fonttools[woff]"
npm run fonts
```

## Deployment & Secrets

Deployment targets Cloudflare Workers Static Assets (`wrangler.jsonc`, custom domain `menu.eldaleel.online`).

1. Authenticate Wrangler via `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` environment variables (never commit credentials or secrets to the repository).
2. Build and verify budgets (also fails if `out/dev` leaks into the export):
   ```bash
   npm run build
   ```
3. Deploy the Worker and static assets:
   ```bash
   npx wrangler deploy
   ```
4. Set `PROXY_SECRET` (random 32-byte hex value) on the sender Worker (`eldaleel-menu`) **first**, then on this receiving Worker (`menu-eldaleel`) so custom-host forwarding never breaks in between:
   ```bash
   npx wrangler secret put PROXY_SECRET
   ```

## References

- Execution plan & budgets: `plan_menu_web.md`
- Visual design reference: `design.html` (never shipped; DEMO/DEV/PathGate excluded)
- Project rules: `AGENTS.md`
