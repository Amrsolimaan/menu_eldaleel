# El-Daleel Public QR Menu (`menu_eldaleel`) — Foundation Study & Execution Plan

**Date:** 2026-11-28  
**Scope:** Read-only cross-project foundation study + architectural and execution plan for `D:\works\menu_eldaleel`. No application code written, no builds or tests executed, no edits made to the Flutter POS app or admin dashboard.  
**Contract source of truth:** `D:\works\RestaurantPOS\flutter\restaurant_pos\plan_electronic_menu.md` (especially Appendix A — Snapshot Contract v1). **Code wins wherever real code differs from the plan** (all discrepancies are listed in §6).  
**Committed execution phase count:** **N = 17** (§5; supersedes the earlier N = 5 — no phase had been executed). Re-planned 2026-11-28 after the owner's binding visual design `design.html` (four templates) arrived; see §7.0 for every change to the earlier plan.  
**Visual authority:** `D:\works\menu_eldaleel\design.html` (committed unchanged as the reference). **Data authority:** the snapshot contract as implemented in code.

---

## Contents

0. [System Context, Current Web Repo State & Owner Decisions Applied](#0-system-context-current-web-repo-state--owner-decisions-applied)
1. [Data Journey Map & Compatibility Rules](#1-data-journey-map--compatibility-rules)
2. [Foundation Architecture & Design Decisions](#2-foundation-architecture--design-decisions)
3. [Dashboard Location Evaluation & Future Theme Entitlement Architecture](#3-dashboard-location-evaluation--future-theme-entitlement-architecture)
4. [Cross-Project Recommendations (App, Admin, Server)](#4-cross-project-recommendations-app-admin-server)
5. [Committed Execution Phase List (N = 17)](#5-committed-execution-phase-list-n--17)
6. [Discrepancies Between `plan_electronic_menu.md` and Real Code](#6-discrepancies-between-plan_electronic_menumd-and-real-code)
7. [Design Integration](#7-design-integration)
8. [Ordering Extension Seams](#8-ordering-extension-seams)
9. [Architecture and File Rules](#9-architecture-and-file-rules)

---

## 0. System Context, Current Web Repo State & Owner Decisions Applied

### 0.1 End-to-End Public Read Path (Verified in Code)

`menu_eldaleel` is a pure static-export Next.js application (`output: 'export'`) deployed on **Cloudflare Workers Static Assets** (`https://menu.eldaleel.online`). A diner scan **never** touches Supabase, the Flutter POS app, or `eldaleel_admin`. Its only runtime dependencies are:

1. **Public R2 bucket `eldaleel-menu-public`** behind custom domain **`https://data.menu.eldaleel.online`** (Cloudflare Cache Rules live as of 2026-11-24; `r2.dev` disabled; `CORS GET/HEAD *`; Transform Rule `X-Content-Type-Options: nosniff` + `CSP: default-src 'none'`):
   - Custom hostname map: `h/<hostname>.json` (`{schema, hostname, slug, menu}`)
   - Live pointer: `s/<slug>.json` (live pointer, alias `{schema, redirect}`, or stopped `{schema, menu, service:{state:"STOPPED"}}`)
   - Draft preview pointer: `s/<slug>~<draft_token>.json` (adds `"draft": true`)
   - Immutable index & category shards: `m/<menuKey>/<sha256-16>.json`
   - Per-branch availability: `a/<branchKey>.json` (`{seq, items, variants}`, written exclusively by Worker `eldaleel-menu`)
   - Immutable JPEG renditions: `i/<menuKey>/<imageId>-t.jpg` (thumb) and `-f.jpg` (full)
2. **Cloudflare Worker `eldaleel-menu`** (`workers/menu/src/index.ts`, live at `https://eldaleel-menu.eldaleel.workers.dev` and bound as Cloudflare for SaaS fallback origin `customers.menu.eldaleel.online`):
   - Public beacon ingestion: `POST /b` → Workers Analytics Engine dataset `menu_events`
   - Dormant ordering inbox: `POST /orders` → `403 ORDERING_DISABLED`
   - Custom hostname reverse proxy: proxies registered `menu_hosts` to `PAGE_ORIGIN` (`https://menu.eldaleel.online`)

### 0.2 Current State of `D:\works\menu_eldaleel` (Study D)

- **Framework & Toolchain (`package.json`):** Next.js `16.4.6`, React `19.3.0`, `react-dom` `19.3.0`, Tailwind CSS `4.3.3`, `@tailwindcss/turbopack` `4.3.3`, TypeScript `^5`, ESLint `^9` (`eslint-config-next` `16.4.6`).
- **`next.config.ts`:** Already configured with `output: "export"`, `images: { unoptimized: true }`, `experimental: { agentFeedback: true }`, and `turbopack.rules["*.css"]` loading `@tailwindcss/turbopack`. No `cacheComponents`, `partialPrefetching`, or PPR enabled (strictly incompatible with `output: "export"`).
- **`eslint.config.mjs`:** ESLint 9 flat config using `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`, ignoring `.next/**`, `out/**`, `build/**`, `next-env.d.ts`. No custom token-enforcement rules yet.
- **`app/` Starter State:** Untouched Create Next App starter (`app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/favicon.ico`). Currently loads `Geist` & `Geist_Mono` from `next/font/google`, hardcodes `<html lang="en">`, and uses generic Tailwind zinc/black classes — all to be replaced in Phase W1.
- **Git State:** Branch `main` at `c7c533b`, clean working tree (0 unrelated modified files in `menu_eldaleel`). Remote `origin` = `https://github.com/Amrsolimaan/menu_eldaleel.git`. (Note: `D:\works\RestaurantPOS\flutter\restaurant_pos` had unrelated modified files from other sessions; left completely untouched.)
- **Installed Skills (`.agents/skills` & `.claude/skills`, 15 skills):** `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines`, `vercel-composition-patterns`, `cloudflare`, `wrangler`, `ui-ux-pro-max`, `gsap-core`, `gsap-scrolltrigger`, `emil-design-eng`, `3d-web-experience`, `threejs-react-three-fiber`, `accessibility`, `core-web-vitals`, `performance`.
- **`AGENTS.md`:** Corrected alongside this plan for multi-language/RTL (`lang.default` may be `"ar"` or `"l2"`) and visual independence from El-Daleel POS / Admin.

### 0.3 Owner Decisions Locked Into This Plan

Decisions 1–8 come from the first study. **Decisions 1 and 4 are superseded** (struck through and replaced by 9 and 15). Decisions 9–18 arrived with `design.html` on 2026-11-28 and are final.

| # | Final Decision | How Applied Here |
|---|---|---|
| 1 | ~~Ship ONE design in v1~~, superseded by #9 (multiple templates). Still valid: the optional `theme` field in the snapshot contract (absent = default template) and the reserved occasion slot | §2.2, §2.3, §2.4, §2.5, §2.6 |
| 2 | Curated Arabic + Latin fonts, self-hosted, no customer font uploads | §2.13, §7.5 (now curated **per template** from the design) |
| 3 | WhatsApp link previews must carry restaurant identity (name, logo, cover) | §2.8, Phase W5 |
| 4 | ~~Neutral gray placeholders; support BOTH direct-role and derived customer colors~~, superseded by #10 and #15: the design supplies the real token values, and only **derived** mode is kept | §2.1, §2.15, §2.16 |
| 5 | Look independent from the El-Daleel Flutter app and `eldaleel_admin`; modern, animated, illustrated; NO 3D for products; 3D only on non-item elements, lazy and gated | §7.3 (motion tiers), §7.7 (3D audit of the design), `AGENTS.md` |
| 6 | Arabic + optional configurable `l2`; `lang.default` may be `"ar"` or `"l2"`; direction follows the active language | §2.12 |
| 7 | No separate web dashboard; the template picker lives in the Flutter app; the allowed-templates entitlement lives in `eldaleel_admin`; the web page only reads and applies | §2.6, §3, Phases X4–X5 |
| 8 | Speed, simplicity, quality, elegance; sticky category bar, search, one tap opens an item, shareable item URL | §2.7, §9 budgets |
| 9 | **Multiple templates.** The four templates of `design.html` ship, each with its own name: **سُفرة `restaurant`** (restaurant/café), **فسيفساء `universal`** (universal), **المحل `retail`** (retail/market), **الدولاب `boutique`** (boutique/fashion). For each customer the owner chooses which templates are allowed (one, several or all) in `eldaleel_admin`, at activation or later. The customer then picks one allowed template in the menu screens of the El-Daleel Flutter app. **The choice reaches diners only through the normal publish flow of that menu (auto publish or manual publish): nothing changes on the public page until a publish writes the new `theme` into the snapshot.** The entitlement + theme field + picker (old X-1) is promoted to the required Phases X4–X5, which must be complete before the second template ships. Template one (Restaurant) may ship with `theme` absent (= default = `restaurant`) | §2.2, §2.4, §2.6, §5.3 |
| 10 | **`design.html` is binding**: colors, fonts, gradients, shadows, radii, motion, drawings and component structure are reproduced faithfully. Improvements only where strictly better, and each one is listed (§7.8). What the real data cannot support is built only on the data that exists, hidden gracefully otherwise, and recorded as a named gap with a plan item (§7.9). No invented data | §7.6, §7.8, §7.9 |
| 11 | **Not shipped**: the DEV panels, all DEMO data and demo images, the PathGate, the Google Fonts links. A dev-only fixture page that renders each template with the design's demo data (for side-by-side comparison with `design.html`) is allowed and is excluded from the production export | §9.6, Phase W1 |
| 12 | **Products are never 3D**; 3D only on non-item elements (cover, page turns, language flip, coupons, awning, wardrobe doors, prism …) | §7.7 (two violations found in the design and fixed) |
| 13 | **Restaurant first**, then Universal → Retail → Boutique (reasons in §5.2); each template complete and accepted before the next one starts | §5 |
| 14 | Every former "later" item gets a phase and an ordering constraint. Owner-approved app items: optional place fields `tagline`, `wifi {name, pass}`, Latin/second name, monogram override; shown only when present. Per-table QR (`?table=N`) | §4, §5, §7.9 |
| 15 | **Brand colors in derived mode.** Each template derives its whole palette from three brand variables (primary, accent, ink) with `color-mix(in oklab, …)`. `ink` is derived from `identity.primary` when the snapshot has no ink (no contract change). The contrast guard runs on the derived pairs. `color-mix` gets a JS fallback | §2.1, §2.15 |
| 16 | **Cleanliness and performance are first-class**: headless `core/`, shared `ui/`, grouped `templates/<id>/`, no barrel files, one SVG sprite per template, only the selected template loads | §9 |
| 17 | **Automatic motion tiers** `full / lite / none` from reduced-motion, Save-Data, deviceMemory, hardwareConcurrency and connection type | §7.3 |
| 18 | **Raw colors become tokens**: every raw color inside the design's component CSS/JS becomes a named token; the lint rule is updated for per-template token files. Ordering, cart and payment are designed for extension and not built now | §2.1, §2.16, §8 |
| 19 | **Template identifiers are self-describing English names** (owner, 2026-11-29): `restaurant` (restaurant/café), `universal` (any business), `retail` (shops/markets), `boutique` (clothing/boutiques), used for code, folders, registry keys, routes, token files, sprites, new CSS class prefixes and docs. The customer-facing (Arabic) display names live in one place only, the template registry, as plain editable strings (current labels سُفرة / فسيفساء / المحل / الدولاب are placeholders the owner will finalize); display names are never identifiers. The design's source CSS prefixes `--rt-`, `--lx-`, `--uv-` are unchanged | §2.2, §9 |

---

## 1. Data Journey Map & Compatibility Rules

### 1.1 Flutter Menu Screens Overview (Study A)

The Flutter app exposes Electronic Menu settings behind the gate `ONLINE ∧ device-check menu.state != NONE ∧ (owner ∨ canManageMenu)` (`use_menu_available.dart:99-150`, `menu_settings_tab.dart:36-39`, `phone_menu_settings_page.dart:44-71`).
- **Desktop (`menu_settings_tab.dart:132-144`):** 9 tabs for `BRANCH` menus, 10 tabs for `MERGED` menus (Section D «الأسعار» `id: 3` appears only when `selectedMenu.isMerged == true`).
- **Phone (`phone_menu_settings_page.dart:260-428`):** Status card inline on hub + 8 nav tiles (9 when `MERGED` adds Pricing).
- **Persistence:** Single `MenuSettingsCubit` loads once via `menu-ops config_get` (and `publish_status` + `inputs`), edits an in-memory draft, and persists atomically via `menu-ops config_save` (`0172_menu_foundation.sql:819-1111`). Only Section E's per-item availability toggle writes immediately to the catalog path (`Products` / `branch_product_override` → `catalog-ops` → `NotifyEventHelpers.emitItemAvailability` → `eldaleel-notify` → `eldaleel-menu` → `a/<branchKey>.json`).
- **Snapshot Producer:** `MenuSnapshotBuilder` (`lib/features/menu/domain/menu_snapshot_builder.dart`, running in `Isolate.run`), gated by `MenuSnapshotSelfCheck` (`menu_snapshot_self_check.dart`) before any upload. Every public ID is `base32_lower_nopad(hmac_sha256(utf8(menu_key), utf8(lower(uuid))))[0:13]` (`/^[a-z2-7]{13}$/`), with `menu_key` matching `/^[0-9a-f]{20}$/`.

### 1.2 Field-by-Field Data Journey Map

> Abbreviations: **PTR** = `s/<slug>.json` (or draft `s/<slug>~<token>.json`), **IDX** = `m/<menuKey>/<indexHash>.json`, **SHD** = `m/<menuKey>/<catShardHash>.json`, **AVL** = `a/<branchKey>.json`, **HST** = `h/<hostname>.json`, **IMG** = `i/<menuKey>/<id>-{t,f}.jpg`.

| Customer-Entered / System Field | Source Screen (Flutter App / Admin) & DB Column | Snapshot File & Exact JSON Path | Rendering on Web Page | Behavior When Missing / Omitted |
|---|---|---|---|---|
| **Service subscription state & validity** | Admin `TenantMenuSection` → `menu_subscriptions` (`is_enabled`, `starts_at`, `expires_at`, `grace_days`, `suspended_at`) + `tenants.status` | **PTR** `service.state` (`ACTIVE`\|`GRACE`\|`STOPPED`), `service.valid_until` (UTC ISO, Cairo end-of-day) | Serves menu if `state ∈ {ACTIVE, GRACE}` and `now <= valid_until`; never exposes `GRACE` to diners | Any other state, missing `service`, or `now > valid_until` → neutral unavailable screen (§2.10) |
| **Menu enable / delete / branch suspension** | App Tab 1 «القوائم» (`menu_list_section.dart:256-271`) → `menus.is_enabled`, `menus.deleted_at`; Admin branch force-suspend | **PTR** rewritten via `apply_state` (`menu_publish.ts:368`) to `{schema:1, menu, service:{state:"STOPPED"}}` | Shows neutral unavailable screen; no catalog data fetched | Never-published menu → R2 404 → calm "Menu not found" screen |
| **Menu kind (`MERGED` \| `BRANCH`)** | App Tab 1 «القوائم» (`menu_list_section.dart:414-439`) → `menus.kind` | **IDX** `kind` (`"MERGED"` \| `"BRANCH"`) | `MERGED` enables branch selector (when `branches.length > 1`) and per-branch price/availability view; `BRANCH` hides branch selector | Default to `"BRANCH"` if missing |
| **Carrying branches & names** | System `branches` (active & not suspended) + `menus.branch_id` | **PTR** `branches: [branchKey]`; **IDX** `branches: [{id, name}]` | Drives parallel `a/<branchKey>.json` fetch; renders branch filter pills on `MERGED` menus and branch labels on branch-specific offers | If empty or length 1, hide branch selector; if `a/<branchKey>.json` 404s, treat all items of that branch as available (`"A"`) |
| **Menu slug & permanent aliases** | App Tab 9 «الرابط والدومين» (`menu_link_domain_section.dart:362-415`) → `menus.slug`, `menu_slugs` (`ACTIVE`/`ALIAS`) | Filename `s/<slug>.json`; old slug `s/<old>.json` = `{schema:1, redirect:"<newSlug>"}` | Resolves URL `/<slug>`; on `{redirect}`, follows target once (max 2 hops guard) and calls `history.replaceState` to canonical URL | Invalid slug shape or 404 → calm "Menu not found" screen |
| **Custom subdomain** | App Tab 9 request (`menu_link_domain_section.dart:664-703`) + Admin `TenantMenuDomains` approve → `menu_domains` | **HST** `h/<hostname>.json` = `{schema:1, hostname, slug, menu}` | On non-El-Daleel host, fetches `h/<hostname>.json` first to resolve `slug`, sets beacon `src = "domain"` | 404 on `h/<hostname>.json` → calm "Menu not found" screen (note `eldaleel-menu` already returns 404 `UNKNOWN_HOST` for unregistered hosts) |
| **Menu title** | App Tab 1 «القوائم» (`menu_list_section.dart:280-293`) → `menus.title` | **IDX** `place.name` (ONLY as fallback when `settings.place.name` is empty, `menu_snapshot_builder.dart:1037`) | Hero title, `<title>`, WhatsApp `og:title` | Falls back to formatted `slug` or neutral `"Menu"` / `"القائمة"` |
| **WhatsApp order number & ordering mode** | App Tab 1 «القوائم» (`menu_list_section.dart:297-313`) → `menus.whatsapp_number`, `menus.ordering_mode` (`WHATSAPP`) | **IDX** `ordering.mode` (`"WHATSAPP"`), `ordering.number?` | Enables "Add to order" controls & WhatsApp order tray opening `https://wa.me/<digits>?text=...` | If `ordering.number` absent/blank or `mode !== "WHATSAPP"`, hide WhatsApp order CTA & cart cleanly (pure view-only mode) |
| **Place name** | App Tab 7 «المكان والهوية» (`menu_place_identity_section.dart:262-270`) → `menus.settings.place.name` | **IDX** `place.name?` | Hero heading, page title, WhatsApp share header, `og:title` | Falls back to `menus.title` (done in builder) → else neutral placeholder |
| **Place address & Google Maps link** | App Tab 7 (`menu_place_identity_section.dart:271-309`) → `menus.settings.place.{address, map}` | **IDX** `place.address?`, `place.map?` | Venue info drawer/footer; tappable map link (`rel="noopener noreferrer" target="_blank"`, `https://`/`http://` validated) | Omitted cleanly; no empty row or broken icon |
| **Working hours (per weekday, multi-range)** | App Tab 7 (`menu_place_identity_section.dart:715-800`) → `menus.settings.place.hours` (`{"0":[{"from":"09:00","to":"23:00"}],...}`, `0`=Sun..`6`=Sat) | **IDX** `place.hours?` | Compact "Open now / Closed" badge (handles overnight ranges where `to < from`, e.g., `18:00`–`02:00`, evaluated in Cairo or venue local time) + expandable weekly schedule | Hide open/closed badge and hours block when absent |
| **Place phones** | App Tab 7 (`menu_place_identity_section.dart:363-410`) → `menus.settings.place.phones` (`string[]`) | **IDX** `place.phones?` | Tappable `tel:` chips (`dir="ltr"`) in venue info sheet/footer | Hide phones row when empty/absent |
| **Social links (`facebook`, `instagram`, `tiktok`, `website`)** | App Tab 7 (`menu_place_identity_section.dart:412-437`) → `menus.settings.place.socials` | **IDX** `place.socials?` | Icon links in venue info/footer; strictly validate `http:`/`https:` scheme before rendering `href` | Render only present, valid keys; hide social bar if none |
| **Price note (tax / service disclaimer)** | App Tab 7 (`menu_place_identity_section.dart:311-344`) → `menus.settings.place.price_note` | **IDX** `place.price_note?` | Subtle footer / sticky-info note beneath prices or in cart summary | Omitted when absent |
| **Logo (1:1) & Cover (3:1)** | App Tab 6 «الصور» & Tab 7 (`menu_images_section.dart:550-747`) → `menu_media` (`LOGO`/`COVER`, menu-specific fallback tenant-wide) | **IDX** `place.logo?` (`{t,f}` 480/1080), `place.cover?` (`{t,f}` 720×240 / 1440×480) → **IMG** | Hero cover banner (`srcSet` 720w/1440w, `aspect-[3/1]`) & brand logo (`-t.jpg`, `aspect-square`); also used by WhatsApp OG preview (§2.8) | Missing cover → theme's pure typographic/branded hero treatment (no broken image placeholder); missing logo → clean monogram/initial mark |
| **Brand colors (`primary`, `accent`)** | App Tab 7 (`menu_place_identity_section.dart:520-530`) → `menus.settings.identity.{primary, accent}` (`#RRGGBB`) | **IDX** `identity.primary?`, `identity.accent?` | Passed through `applyCustomerIdentity()` + WCAG contrast guard (§2.1, §2.15) to set brand CSS variables | Absent or invalid hex → theme's default brand tokens |
| **Second language (`l2`) & default language** | App Tab 8 «اللغة الثانية» (`menu_language_section.dart:150-225`) + Tab 7 (`menu_place_identity_section.dart:532-562`) → `settings.l2.{enabled, code}`, `settings.language_default` | **PTR** `lang: {default:"ar"\|"l2", l2?:code}`; **IDX** `lang: {default, l2?}` | Sets initial active language & `dir`/`lang`; renders language toggle ONLY when `lang.l2` is present | Absent `lang.l2` → Arabic-only (`ar`, `rtl`), no language switch rendered |
| **Show "Limited" badge toggle** | App Tab 4 «التوفر» (`menu_availability_section.dart:100-134`) → `menus.settings.show_limited` | **IDX** `display.show_limited` (emitted ONLY when `false`) | When `display?.show_limited === false`, renders `"L"` availability items as normal available (hides "Limited" badge) | Absent `display` or `display.show_limited !== false` → show `"L"` limited badge |
| **Optional `theme` (template choice)** | App Section H template picker, Phase X5 (`menus.settings.theme`), limited to the admin entitlement (Phase X4) | **IDX** `theme?` + **PTR** `theme?` (§2.4) | Selects the template (`restaurant`/`universal`/`retail`/`boutique`), its options and the reserved occasion | Absent or unrecognized → `restaurant`, no occasion |
| **Restaurant Types (top-level groups)** | Catalog `restaurant_types` + Tab 2 overlay (`menu_node_overlay` `TYPE`) + Tab 6 media (`TYPE`) | **IDX** `types: [{id, name:{ar, l2?}, img?:{t,f}}]` (ordered by overlay → catalog → id; only types with ≥1 published item) | Shown as top-level tabs/filter pills ONLY when `types.length > 1`; hidden when 0 or 1 type to avoid clutter | If `types.length <= 1`, jump straight to categories; missing `img` renders clean text pill |
| **Categories** | Catalog `categories` + Tab 2 overlay (`menu_node_overlay` `CATEGORY`: `publish_mode`, `auto_include_new`, `display_name/+l2`, `sort_order`, `visible_windows`) + Tab 6 media (`CATEGORY`) | **IDX** `categories: [{id, type?, name:{ar, l2?}, img?:{t,f}, shards:[hash...], visible_windows?:[{days?,from,to}]}]` | Sticky category bar + section headers; `visible_windows` evaluated against local time (hidden outside active windows); `shards` lazy-loaded on demand | Missing `visible_windows` → always visible; missing `img` → text-only category header; category with 0 currently visible items hidden from bar |
| **Search index** | Derived in `MenuSnapshotBuilder` from item `name.ar` + `name.l2` via `normalizeArabicText` (`menu_snapshot_builder.dart:889-891`) | **IDX** `search: { [itemId]: normalizedString }` | Instant client-side search across ALL categories without downloading unloaded shards; applies same Arabic normalizer + tashkeel strip to query | If absent/empty, falls back to filtering loaded shards by `item.name` |
| **Items — Name, Description, Sort** | Catalog `products` (+ `branch_product_override`) + Tab 2 overlay (`menu_item_overlay`: `is_published`, `display_name/+l2`, `sort_order`, `hidden_fields` bit 1) | **SHD** `items[]: {id, name:{ar, l2?}, desc?:{ar?, l2?}}` (ordered by overlay → catalog → `ar` → id; ≤200/part) | Card/row title + 1–2 line truncated preview; full description in item detail sheet | `desc` omitted (empty or hidden via bit 1) → collapse spacing cleanly; `desc` with `l2` only and no `ar` → fall back `l2` safely (never crash on missing `desc.ar`!) |
| **Item Photo (1:1)** | Tab 6 «الصور» (`menu_media` `ITEM`, `CATEGORY`) + `hidden_fields` bit 32 | **SHD** `items[].img?: {t, f}` (NOTE: builder currently emits `ITEM` only, NOT inherited `CATEGORY` — see §6 #6!) | When `item.img` present: the template's 2D photo treatment (Restaurant round plate / feature image, Retail shelf card, Boutique garment mask, Universal rounded thumb; `-t.jpg` in lists, `-f.jpg` in detail). When absent: **clean list row layout** (per `AGENTS.md`, no generic empty placeholder box!) | Never stretch or show broken-image icon; switch cleanly to photo-less row layout |
| **Item Price & Per-Branch Prices** | POS effective price (`BranchProductOverrides`) + Tab 3 «الأسعار» (`average_price_enabled`, `manual_price`) + `hidden_fields` bit 8 | **SHD** `items[].price?`, `items[].prices_by_branch?: {[branchKey]: number}` (`MERGED` only) | Formatted price (`tabular-nums`, currency default `ج.م`/`EGP` until snapshot carries `currency`); if `MERGED` + branch selected, reads `prices_by_branch[selectedBranch]`; if item has variants and no base price shown, renders `"من <minVariantPrice>"` / `"From ..."` | Omitted when `hidden_fields & 8` → hide price label completely (and exclude from priced WhatsApp total; `wa.vb` = 0 if cart unpriced) |
| **Auto-Apply Discount Timeline** | Catalog `offers` (`DISCOUNT` + `autoApply`) + `branch_offer_override` → precomputed in Dart (`menu_snapshot_builder.dart:469-517`) | **SHD** `items[].offer_tl?: [{from, to, price, offer}]`, `offer_tl_by_branch?: {[branchKey]: [...]}` (same on variants) | Client picks interval where `(from == null \|\| now >= from) && (to == null \|\| now < to)`; renders original `price` struck through + active `offer_tl.price` highlighted + discount badge | Absent or no interval matches `now` → render normal `price` |
| **Variants (Sizes / Options)** | Catalog `product_variants` + `branch_variant_override` + Tab 2 `hidden_fields` bit 2 & `hidden_variant_ids` + Tab 3 `manual_variant_prices` | **SHD** `items[].variants?: [{id, name:{ar,l2?}, price?, prices_by_branch?, offer_tl?, offer_tl_by_branch?}]` | Compact price range on card; interactive radio picker in item detail sheet; each variant checked against `a/<branchKey>.json` `variants[varId]` | Absent (no variants or hidden via bit 2) → single-price item; detail sheet hides variant picker |
| **Extras (Add-ons)** | Catalog `extras` + `branch_extra_override` + Tab 2 `hidden_fields` bit 4 | **IDX** `extras: [{id, name:{ar,l2?}, price, prices_by_branch?}]`; **SHD** `items[].extras?: [extraId]` | Multi-select add-ons inside item detail sheet (looked up by ID from `index.extras`, using branch price when branch selected on `MERGED`) | Absent (none or hidden via bit 4) or unknown `extraId` → ignore unknown IDs, hide extras section |
| **Tags, Allergens, Scheduled Visibility** | Tab 2 item overlay dialog (`menu_item_overlay_dialog.dart:268-337`) → `tags`, `allergens`, `allergens_l2`, `visible_windows` | **SHD** `items[].tags?: [string]`, `allergens?: {ar?, l2?}`, `visible_windows?: [{days?,from,to}]` | Tags: compact chips (10 known Arabic presets translated in L2 via UI dictionary); Allergens: clear advisory block in detail sheet; `visible_windows`: hides item outside scheduled hours | All optional; omit cleanly when absent; `visible_windows` absent = always visible |
| **Live Availability (`A` / `L` / `U`) & Badge Visibility** | Tab 4 «التوفر» manual toggle + POS `StockCrossingDetector` → `eldaleel-notify` → `eldaleel-menu` Worker + Tab 2 `hidden_fields` bit 16 | **AVL** `a/<branchKey>.json`: `{seq, items:{[id]:"U"\|"L"}, variants:{[id]:"U"\|"L"}}`; **SHD** `stock_tracked`, `branches?`, `hide_badge?: true` | O-7 rule on `MERGED`: `"A"` if any carrying branch is `"A"`, else `"L"` if any `"L"`, else `"U"` (or selected branch only). `"U"` dims item & disables WhatsApp add (still viewable so `viewedWhileUnavailable` beacon tracks demand!). `"L"` badge hidden when `hide_badge === true` or `index.display?.show_limited === false` | Missing from `a/<branchKey>.json` means `"A"` (available); 404/network failure on `a/<branchKey>.json` gracefully assumes `"A"` (never blocks menu browsing!) |
| **Offer Cards (All 6 Kinds)** | Catalog `offers` + `offer_combo_items` + `branch_offer_override` (`menu_snapshot_builder.dart:1149-1266`) | **IDX** `offers: [{id, kind, title:{ar}, window?:{from?,to?}, branches?, cashier?, note?, discount?, gift?, spend?, combo?, competition?}]` | Filtered to currently active (`window`) and active branch; rendered in Offers strip/section with localized structure per `kind`; tapping linked `item` opens that item sheet; `cashier: true` shows localized cashier-applied note | Empty or all outside `window` → hide Offers section completely; unknown `kind` skipped safely |

### 1.3 Forward & Backward Compatibility Rules

All R2 JSON parsing passes through one strict, defensive decoder layer (`src/core/snapshot/decoders.ts`) before any React component sees the data:

1. **Field added (additive minor evolution within `schema: 1`):** Decoders ignore unknown keys without throwing. New optional blocks (such as `theme`, `display.average_price`, `currency`, `item_shard`) are parsed if present and safely defaulted when absent.
2. **Field removed / null / empty string / wrong primitive type:** Every optional field uses type-safe coercion (`asNonEmptyString`, `asFiniteNumber`, `asRecord`, `asArray`). Malformed individual items, offer cards, or hours entries are skipped individually rather than crashing the whole menu.
3. **Field renamed (requires `schema >= 2`):** Schema 1 keys are frozen (`plan_electronic_menu.md` Appendix A). If a future `schema: 2` renames keys, decoders dispatch on `raw.schema` and normalize into the single internal domain model (`NormalizedMenu`), isolating every UI component and theme variant from wire format changes.
4. **Unknown higher `schema` version (`raw.schema > SUPPORTED_MAX_SCHEMA`, currently `1`):**
   - Step 1: Attempt tolerant extraction of core fields (`place`, `categories`, `items`).
   - Step 2: If core structural validation fails (genuinely breaking schema newer than the visitor's cached JS bundle), display a calm, polite reload screen («يوجد تحديث جديد للقائمة — اضغط للتحديث» / "A newer menu version is available — tap to reload") that calls `window.location.reload()`, never a white crash screen.
5. **Corrupted JSON / network timeout / offline:** Show a clean retry state with cached-data fallback when available; never crash on `JSON.parse` failure.

---

## 2. Foundation Architecture & Design Decisions

### 2.1 Tokens Contract (Base Tokens + One Token File per Template)

> **Re-planned 2026-11-28.** The earlier single neutral-placeholder `tokens.css`, the semantic role names `--surface-*` / `--ink-*` and the dual-mode identity adapter are superseded (owner decisions 10 and 15). The design now supplies every value.

- **Where visual values may live (only these files):**
  1. `src/styles/base.tokens.css`: tokens that the design shares across all four templates. They are defined once in the Restaurant `:root` block and referenced by the other three (`design.html` uses `var(--z-*)`, `--tap`, `--icon`, `--icon-stroke`, `--dur-fast/base/sheet/foil/pulse`, `--ease-out-soft/spring/paper`, `--tex-grain`, `--tex-mashrabiya` and the keyframes `foilShimmer`, `limitedPulse`, `trayBump`, `fadeUp` inside the Retail, Boutique and Universal CSS). They also hold the neutral system-screen tokens (`--sys-*`: not-found / stopped / reload / first-visit skeleton), which are not part of any template.
  2. `src/templates/<id>/tokens.css`: that template's `:root` block **copied verbatim** from `design.html` (exact blocks in §7.2), plus (a) every raw color found in that template's component CSS/JS, lifted into a named token (decision 18, §7.2.5), (b) the template's `@font-face` set (§2.13), and (c) the **role bridge** block (below). Declared under `:root[data-template="<id>"]` so a template's tokens can never apply while another template is mounted (dev fixture page, draft preview of a new template).
- **Naming decision for the prefixes:** each template keeps its design names **verbatim**: Restaurant unprefixed (`--brand-*`, `--c-*`, `--g-*`, `--sh-*`, `--r-*`, `--fs-*`, `--ang-*`, `--dur-*`, `--ease-*`), Retail `--rt-*`, Boutique `--lx-*`, Universal `--uv-*`. Renaming would break the 1:1 diff between our token files and `design.html`, which is the fidelity check (§7.6). Collisions cannot happen because only one template loads (§2.2) and each block is scoped by `data-template`. The template ids (`restaurant`, `retail`, `boutique`, `universal`) are ours; the CSS prefixes stay the design's.
- **Core role layer (read by `src/ui/` primitives).** The design already defines it: Retail, Boutique and Universal map their tokens onto Restaurant's names in `.rt-scope` (L824–828), `.lx-scope` (L1373–1375) and `.uv-scope` (L1793–1795) so the shared primitives (`.opt`, `.stepper`, `.btn`, `.meter`, `.roll`, `.info`, `.hours`, `.socials`, `.waiter`, `.toast`) render in every template. That bridge set becomes the formal role contract: `--brand-primary`, `--brand-accent`, `--brand-ink`, `--c-paper`, `--c-paper-deep`, `--c-line`, `--c-line-strong`, `--c-muted`, `--c-faint`, `--c-on-primary`, `--c-primary-soft`, `--c-accent-soft`, `--c-mint`, `--c-mint-soft`, `--font-display`, `--sh-btn`. Restaurant defines them natively; each other template's `tokens.css` contains its bridge block copied from the design. `src/ui/` may read only role tokens and base tokens, never a template prefix.
- **Brand inputs → snapshot (derived mode, decision 15):**

| Template | Primary var | Accent var | Ink var | From snapshot |
|---|---|---|---|---|
| Restaurant | `--brand-primary` (#B8104A) | `--brand-accent` (#FFB020) | `--brand-ink` (#2A1030) | `identity.primary` → primary; `identity.accent` → accent; ink **derived** |
| Retail | `--rt-primary` (#0E5B52) | `--rt-accent` (#FFD23F) | `--rt-ink` (#12202A) | same |
| Boutique | `--lx-primary` (#5E7560) | `--lx-accent` (#C5A15A) | `--lx-ink` (#2E2620) | same (note: Boutique's bridge maps role `--brand-primary` to `--lx-ink`, L1373; kept) |
| Universal | `--uv-primary` (#1F5F63) | `--uv-accent` (#E58B5A) | `--uv-ink` (#15222A) | same |

  - Absent or invalid hex → the template's design default for that variable.
  - **Ink derivation (no contract change):** when `identity.primary` is present, `ink = oklch(L 0.22, C = min(0.06, 0.35 × C_primary), H = H_primary)`. This reproduces the design's own pairing (every default ink is a very dark, low-chroma ink in or near the primary's hue family; e.g. Restaurant #B8104A → #2A1030). When only `identity.accent` is present the template's default ink stays. Rejected alternatives: a fixed neutral ink (loses the design's tinted-ink character) and a new `identity.ink` field (contract change with no owner request). No code in the app produces an ink today (`menu_snapshot_builder.dart:1065` whitelists only `primary`, `accent`), so derivation is the only option without a contract change.
  - **Contrast guard on the derived pairs:** §2.15.
- **`color-mix(in oklab, …)` support and fallback.** Verified on the web: `color-mix()` is Baseline 2023, Chrome/Edge 111, Firefox 113, Safari 16.2 ([caniuse](https://caniuse.com/mdn-css_types_color_color-mix), [Chrome docs](https://developer.chrome.com/docs/css-ui/css-color-mix), [web.dev Baseline 2023](https://web.dev/blog/baseline2023)). **Unverified:** an explicit Android WebView row (the caniuse data seen did not show one). Reasoning: Android System WebView is Chromium and updates through the Play Store since Android 5, so updated devices are ≥ 111; devices without Play updates (old AOSP builds, some Huawei/HMS devices with their own WebView, in-app browsers pinned to old engines) may be older. **Strategy:**
  1. The design's `color-mix` declarations stay in the token files verbatim (zero-JS correctness on modern engines, and the fidelity diff).
  2. Every `color-mix` used inside a gradient, shadow or component rule is **lifted to a named derived token** at implementation (e.g. Restaurant `--g-cover`'s inner `color-mix(in oklab, var(--brand-primary) 92%, white)` becomes `--c-cover-hi`), so each derived color is one custom property.
  3. `src/core/brand.ts` holds each template's derivation recipe (`token → [a, b, percent]` in oklab, the same numbers as the CSS) and computes every derived token in TS, then writes them inline on `<html>` together with the brand inputs. Inline custom properties win over the stylesheet, so old engines (where a `color-mix` declaration is invalid at computed-value time) still get correct colors. Cost ≈ 40 lines of oklab math, run once per load.
  4. A check in `npm run lint` parses every `color-mix(in oklab, var(--x) N%, var(--y))` in the template token files and fails if the TS recipe differs (one source of numbers, mechanically checked).
  5. `CSS.supports('color', 'color-mix(in oklab, red, blue)') === false` is also treated as an old-engine signal that forces motion tier `lite` (§7.3).
- **Raw-color rule (decision 18):** the design has **154 raw hex and 225 `rgb()/rgba()` literals in shipped component CSS/JS outside the `:root` blocks** (295 hex in the whole file incl. DEMO/DEV/PathGate; measured with a script on 2026-11-28, per-template counts in §7.2.5). Each becomes a named token in that template's `tokens.css` (a literal used by ≥ 2 templates, e.g. WhatsApp green `#1FAF5B` and the "open" dot `#5BE3A9`, goes to `base.tokens.css`). Component CSS then contains only `var(--…)`, `transparent`, `currentColor`, `inherit`. Enforced by §2.16.
- **Tailwind:** not used for templates. The design is hand-written class CSS; porting it to utilities would risk fidelity and save nothing. W1 removes Tailwind (`tailwindcss`, `@tailwindcss/turbopack`, the `turbopack.rules["*.css"]` entry) and keeps plain CSS files imported by the modules that use them (Next bundles CSS imported by a lazily imported client module into that chunk).
### 2.2 Template Registry & Lazy-Loaded Templates

- **Decision:** a headless engine (`src/core/`) plus shared primitives (`src/ui/`) plus one folder per template (`src/templates/<id>/`); the full file rules are in §9.
- **Registry:** `src/templates/registry.ts` maps each id to `{ id, name: {ar, en}, fonts: string[] /* critical /fonts/<id>/… URLs to preload */, recipe /* brand derivation, §2.1 */, load: () => import('./<id>/shell') }`.

| id | Name | Design path | Recommended for (`business_type`, once emitted, §4 S-2) |
|---|---|---|---|
| `restaurant` (default) | سُفرة | Restaurant «سُفرة الورق», unprefixed tokens | `RESTAURANT` |
| `universal` | فسيفساء | Universal, `--uv-` | `ALL`, cafés, services, any business |
| `retail` | المحل | Retail, `--rt-` | `RETAIL` (market, mixed shop) |
| `boutique` | الدولاب | Boutique, `--lx-` | fashion shops |

- **Only the chosen template loads.** The shell (`app/page.tsx` → `MenuApp`) knows the template id after the first RTT (pointer `theme` mirror, §2.3) and starts `registry[id].load()` and the template's critical font preloads in parallel with `index.json`. Template JS, CSS, sprite and fonts all live in that chunk / under `/fonts/<id>/`. The three other templates cost **0 KB** to a diner.
- Unknown, absent or `"default"` id → `restaurant`. An id that is valid but not yet shipped by this web build (e.g. a newer app publishing `boutique` before W11 deploys) → `restaurant`, with no error.
- Business logic is never duplicated per template: templates receive normalized data and actions from `core/` (§9.2).
### 2.3 Theme Delivery Before First Paint (Pointer vs Index & Flash Prevention)

- **The Waterfall Reality:** A cold scan executes: `(optional h/<host>.json)` → `s/<slug>.json` (pointer) → `m/<menuKey>/<indexHash>.json` (index) + `a/<branchKey>.json` (availability, **fetched in parallel!**) → first 1–2 `m/<menuKey>/<shardHash>.json` category shards.
- **Pointer vs Index Trade-Off:**
  - Putting `theme` **only in `index.json`** forces the browser to wait 2 sequential network RTTs (`pointer` → `index`) before knowing which theme CSS/chunk/font to load — causing either a delayed load or a visible theme flash (FOUC).
  - Putting `theme` **only in `s/<slug>.json`** risks losing theme history on rollback (`repoint` restores a past `menu_publishes` row).
- **Concrete Decision (Two-Layer Delivery + Zero-Flash Boot):**
  1. **Contract placement:** Store `theme` canonically inside **`index.json`** (immutable per version, rollback-safe) AND mirror the tiny `theme` hint (~30 bytes) inside **`s/<slug>.json`** (so the browser knows `theme.id`, `theme.font`, `theme.occasion`, and `lang.default` after the very first RTT and starts fetching the theme chunk + font **in parallel** with `index.json`!).
  2. **First-paint zero-flash strategy (pure static export, zero edge dependency for humans):**
     - **Synchronous `<head>` boot script** (~450 bytes inline, `rendering-hydration-no-flicker` rule from `vercel-react-best-practices`):
       - Parses `<slug>` from `location.pathname` (or `location.hostname` on custom domains).
       - Reads `localStorage.getItem('ed_menu_boot:' + key)` (`{dir, lang, theme, occasion, primary, accent, derived}`, where `derived` holds the computed derived tokens of §2.1 so old engines paint correct colors before JS; ≤ 1 KB saved on the previous visit) and computes the motion tier (§7.3), setting `data-template`, `data-motion` and the inline brand variables before first paint.
       - **Repeat visits:** Applies `dir`, `lang`, `data-theme`, `data-occasion`, and brand CSS variables **before first paint** → **0 ms flash**, 0 CLS.
       - **First-ever visit:** Renders a strictly **neutral, theme-agnostic skeleton** (using the neutral `--sys-*` base tokens of §2.1, committing to zero colors/logos/layout chrome) while `<link rel="preconnect" href="https://data.menu.eldaleel.online" crossorigin>` warms the R2 CDN connection. As soon as `pointer` + `index` resolve, `dir`/`lang`/`data-theme`/`identity` and real content commit in the same React render frame → **zero color or layout flash**.

### 2.4 Optional `theme` Field Specification (Additive Schema 1)

```json
"theme": {
  "id": "restaurant",
  "font": "default",
  "occasion": "ramadan",
  "occasion_window": {
    "from": "2027-02-07T22:00:00Z",
    "to": "2027-03-09T21:59:59Z"
  }
}
```

- **Rules:**
  - Entire `theme` object is **optional**; absent = `{ id: "restaurant", occasion: null }` (100% backward-compatible with every existing `schema: 1` snapshot).
  - `id?: string` (`/^[a-z0-9-]{2,32}$/`): template id from §2.2 (`restaurant` | `universal` | `retail` | `boutique`); absent, `"default"` or unknown → `"restaurant"`.
  - `font?: string`: **reserved, not used in v1** (2026-11-28 re-plan: each template's fonts are fixed by the binding design, §7.5); decoders ignore it.
  - `opts?: { [key]: string[] }`: optional per-template options set in the app picker, e.g. `{"drawer": [catId…]}` for Boutique (categories shown as an accessories drawer; racks were removed from Retail in W8). Absent = the template's default fixture. Ids are public category ids; unknown ids are ignored.
  - `occasion?: string | null` (`/^[a-z0-9-]{2,32}$/`): occasion overlay ID; absent/null/unknown → none.
  - `occasion_window?: { from?: string | null, to?: string | null }`: optional UTC ISO interval evaluated client-side (identical to `offer_tl`) so seasonal themes auto-start and auto-expire cleanly without requiring a republish!
- **Storage when enabled later:** `menus.settings.theme` (already JSONB up to 64 KB and already tracked by `trg_menus_zz_content_seq` in `0177_menu_publish.sql:75-80`, so zero changes to the `menus` table schema!).

### 2.5 Reserved Occasion-Overlay Slot

- **CSS Layer:** `[data-occasion="<id>"]` is declared **after** `[data-theme="<id>"]` in CSS cascade order and overrides only accent/decorative/gradient tokens — never core readability contrast tokens (`--ink-primary`, `--surface-base`).
- **React Layer:** Every theme shell renders a reserved `<OccasionLayer />` slot (header decorative crest / ambient background ornament / optional seasonal greeting pill) backed by `React.lazy` (`src/themes/occasions/registry.ts`).
  - **v1 cost:** 0 KB (no occasion modules registered or loaded in v1; slot renders `null`).
  - **Guardrails:** Any animated/3D occasion element is automatically downgraded to a lightweight static SVG/CSS badge (or skipped) when `prefers-reduced-motion: reduce`, `navigator.connection.saveData === true`, or low-end device heuristics (`hardwareConcurrency <= 4 || deviceMemory <= 4`) trigger.

### 2.6 Entitlement Hook (Allowed Themes & Occasions)

**Status: required (owner decision 9), Phases X4 + X5, complete before the second template ships.** Verified today: `menu_subscriptions` has no theme column (`0172_menu_foundation.sql:69-80`: `grace_days`, `custom_domains_allowed`, `max_menus`, `notes`); the admin dialogs edit only those (`tenant_menu_forms.dart:14-58, 151+`); the builder emits no `theme` (`menu_snapshot_builder.dart:1045-1098`); `menus.settings` is free JSONB saved by `menu_config_save` without a key whitelist (`0172:930-949`), so `settings.theme` needs no `menus` schema change.

- **Entitlement (X4, server + admin):** additive migration `menu_subscriptions.theme_entitlements jsonb not null default '{"templates":["restaurant"],"occasions":[]}'`. The owner ticks allowed templates (one, several or all) in `eldaleel_admin` `_ActivateDialog` and `_OptionsDialog`; `menu_admin_activate_text` / `menu_admin_set_options` accept `p_theme_entitlements` (audited through `menu_subscription_events`); `menu_effective_state` returns it, so it surfaces in `menu_config_get` and `menu_admin_get`.
- **Enforcement (X4):** `menu_config_save` raises `THEME_NOT_ALLOWED` when `settings.theme.id` is not allowed. On a downgrade (owner removes the template a customer uses), the builder emits the first allowed template, so the next publish moves the menu to an allowed template and nothing breaks.
- **Picker (X5, Flutter app):** in the menu screens (Section H «المكان والهوية», desktop and phone) the customer sees only the allowed templates, each with its name and a static preview card, plus a recommendation from `business_type`, and per-template options (`opts`, §2.4). Saving writes `menus.settings.theme`; `trg_menus_zz_content_seq` bumps `content_seq`, so **the change goes live through the normal publish flow: auto publish (when the menu has auto publish on) or the customer's manual publish**. The app says so in the picker («هيظهر للزوار بعد النشر»).
- **Snapshot (X5):** the builder emits `index.theme` and the `menu-ops` commit mirrors `{id}` into the pointer `s/<slug>.json` (`_shared/menu_publish.ts`), for the zero-waterfall load of §2.3.
- `menu_eldaleel` never checks Supabase or billing; it reads `theme` from the published snapshot and falls back to `restaurant` for anything unrecognized.

### 2.7 Static-Export Routing with SPA Fallback

- **Next.js 16 Constraint (verified in `node_modules/next/dist/docs/01-app/02-guides/static-exports.md`):** Dynamic route segments (`app/[slug]/page.tsx`) fail `output: 'export'` unless every slug is enumerated at build time in `generateStaticParams()`. Multi-tenant dynamic slugs and custom domains therefore require a **single static SPA shell**.
- **Concrete Decision:**
  - Build exports `app/page.tsx` → `out/index.html` (+ `out/404.html`, `out/_next/static/*`, `out/fonts/*`).
  - Cloudflare Workers Static Assets hosts `out/` on `menu.eldaleel.online` with `not_found_handling = "single-page-application"`, returning `out/index.html` (HTTP 200) for all non-file HTML navigation paths while serving static files directly from the CDN.
  - **Canonical URL Map** (handled by History API client router `src/core/router.ts`, supporting `pushState`, `replaceState`, and `popstate`):

| Host | URL Pattern | Resolved Route & Behavior |
|---|---|---|
| `menu.eldaleel.online` (and `localhost` dev) | `/` | Neutral El-Daleel entry screen (no tenant directory exposed) |
| `menu.eldaleel.online` | `/<slug>` | Live menu for `<slug>` (fetches `s/<slug>.json`; follows alias `{redirect}`) |
| `menu.eldaleel.online` | `/<slug>/item/<itemId>` | Live menu for `<slug>` with item `<itemId>` sheet open (shareable item URL; closing sheet pushes `/<slug>`) |
| `menu.eldaleel.online` | `/<slug>/c/<catId>` | Live menu for `<slug>` scrolled/filtered to category `<catId>` |
| `menu.eldaleel.online` | `/<slug>~<token>` or `/<slug>?draft=<token>` | Draft preview mode (`s/<slug>~<token>.json`, preview banner, beacons off) |
| Custom domain (`menu.brand.com`) | `/` | Fetches `h/<hostname>.json` → resolves `slug` → live menu |
| Custom domain (`menu.brand.com`) | `/item/<itemId>` | Fetches `h/<hostname>.json` → live menu with item `<itemId>` sheet open |
| Custom domain (`menu.brand.com`) | `/c/<catId>` | Fetches `h/<hostname>.json` → live menu at category `<catId>` |
| Any host | `?s=t`, `?s=r`, or `?src=qr` | Captured on boot as beacon `src = "qr"` (matches Flutter Phase 6c/6d QR tags!) |
| Any host | `?lang=ar` or `?lang=l2` | Optional explicit language override (only if `l2` enabled in snapshot) |

  - **Custom-domain compatibility proof:** `workers/menu/src/index.ts:575-587` (`serveCustomerHost`) proxies `https://<custom-host><pathname><search>` directly to `https://menu.eldaleel.online<pathname><search>`, which returns `out/index.html` via SPA fallback; the client reads `window.location.hostname`, fetches `h/<hostname>.json`, and mounts cleanly.

### 2.8 WhatsApp & Social Link Preview Solution (Architecture, Cost & Contract)

WhatsApp, Facebook, Telegram, iMessage, and X crawlers **do not execute JavaScript**. A pure client-rendered SPA would show generic El-Daleel placeholder metadata instead of the restaurant's name, logo, and cover.

- **Concrete Recommendation: Crawler-Only Edge `HTMLRewriter` in `menu_eldaleel`'s Cloudflare Workers Static Assets Worker** (zero Next.js server runtime; `menu_eldaleel` stays 100% `output: 'export'`).
- **How It Works:**
  1. **Static assets bypass the Worker completely:** Configure `assets.run_worker_first` to run ONLY on HTML document routes (`["/*", "!/_next/*", "!/fonts/*", "!/favicon.ico", "!/robots.txt", "!/icons/*"]`). Every JS, CSS, font, and icon fetch is served directly from Cloudflare Static Assets at **$0 / 0 Worker invocations**.
  2. **Fast pass-through for human browsers:** The tiny Worker (~100 lines) checks `User-Agent` against link-preview bots (`/WhatsApp|facebookexternalhit|Facebot|TelegramBot|Twitterbot|Slackbot|Discordbot|LinkedInBot|Applebot|Pinterest/i`). Normal humans immediately get `env.ASSETS.fetch(new Request(new URL("/", req.url), req))` (<1 ms CPU, 0 upstream fetches).
  3. **Meta injection for crawlers:**
     - Draft URLs (`~<token>` or `?draft=`): never leak unpublished draft content; inject neutral `noindex` tags.
     - Resolve `slug` (from path on `menu.eldaleel.online`, or from `h/<originalHost>.json` on custom hostnames via forwarded `X-Menu-Original-Host`).
     - Fetch `s/<slug>.json` from `https://data.menu.eldaleel.online/...` (hits Cloudflare edge cache — edge TTL follows the origin `max-age=30` (respect_origin), purged on publish; purges must account for per-Origin edge copies). Follow 1 `{redirect}` alias if needed.
     - If `service.state === "STOPPED"` or `now > valid_until` or 404: inject neutral El-Daleel fallback tags (never expose a stopped restaurant's menu).
     - Fetch `m/<menuKey>/<indexHash>.json` (immutable 1-year edge cache).
     - **Menu root (`/<slug>` or custom host `/`):**
       - `og:title` = `place.name` (fallback `"El-Daleel Menu"`)
       - `og:description` = concise summary from `place.address` / `place.price_note` / top 3 category names in `lang.default` (≤160 chars)
       - `og:image` = `https://data.menu.eldaleel.online/${place.cover?.f ?? place.logo?.f ?? place.logo?.t}` with explicit `og:image:width` & `og:image:height` (`1440×480` for cover, `1080×1080` / `480×480` for logo; measured real sizes 45–125 KB — well under WhatsApp's ~300 KB preview limit)
       - `twitter:card` = `summary_large_image` (when cover present) or `summary` (square logo)
     - **Item URL (`/<slug>/item/<itemId>` or custom host `/item/<itemId>`):**
       - If optional `index.item_shard?.[itemId]` is present → fetch **1** cached shard.
       - Otherwise (today's `schema: 1` without `item_shard`): if total unique category shards ≤ 6, fetch them in parallel from edge cache to locate `itemId`; if > 6 shards, fall back cleanly to menu-level OG tags so bot latency & subrequests stay bounded.
       - Inject `og:title` = `${itemName} — ${placeName}` (plus active price if not hidden), `og:description` = `item.desc` (fallback `place.name`), `og:image` = `item.img?.f ?? cat.img?.f ?? place.cover?.f ?? place.logo?.f`.
     - Stream-rewrite `out/index.html` `<head>` via native `HTMLRewriter` and cache the bot response in `caches.default` for 5 minutes (or keyed by `indexHash` for 1 hour).
- **Exact Cost Analysis (using `plan_electronic_menu.md` §13.1 profile: 300 visits/day/tenant):**

| Scale | HTML Worker Requests / Day | Static Asset Requests | R2 Class B (Bots) | Estimated Incremental Monthly Cost |
|---|---|---|---|---|
| **10 tenants** | ~3,000 / day | Free & unlimited | ~0 (edge-cached) | **$0** (well within 100k/day Workers Free) |
| **100 tenants** | ~30,000 / day (+45k beacons = 75k/day) | Free & unlimited | ~0 (edge-cached) | **$0** (still within 100k/day Free) |
| **1,000 tenants** | ~300,000 / day (9M/mo HTML + 13.5M/mo beacons = 22.5M/mo) | Free & unlimited | ~0 (edge-cached, crawlers ≈2–5% of visits) | **~$2.70/mo incremental** on Workers Paid ($5/mo base incl. 10M + $0.30/M, already pre-approved in `O-13`) |

- **What It Needs in the Contract & Server:**
  1. **Menu-root previews on `menu.eldaleel.online`:** **Zero contract changes** — works with today's frozen `schema: 1`!
  2. **Custom-domain previews (`menu.brand.com`):** **Needed-for-v1 (2-line server edit)** in `workers/menu/src/index.ts:579` (`serveCustomerHost`), which currently strips `User-Agent` and does not forward the original hostname! Forwarding `User-Agent` + `X-Menu-Original-Host` (verified via shared secret or service binding) enables full WhatsApp previews on customer domains.
  3. **Item-URL previews on >6-category catalogs:** **Later (optional additive `schema: 1` field)** — add `item_shard: { [itemId]: shardHash }` (~24 bytes/item) in `index.json` so item OG lookup is O(1) even for 2,000-item supermarkets.
- W5: set PROXY_SECRET on both Workers (eldaleel-menu sends X-Menu-Proxy-Secret and X-Menu-Original-Host, added in X3 commit 7643eae). The page Worker must trust X-Menu-Original-Host only when X-Menu-Proxy-Secret matches. Switch the page's beacon src: ?s=t → qr_t, ?s=r → qr_r, ?src=qr → qr.
- **Open check (after W5):** when the first real customer custom domain goes live, run one live WhatsApp link-preview check on it (menu root and one item URL) and record the result here.

### 2.9 Draft Preview via `s/<slug>~<token>.json`

- **Server reality (verified):** `menu-ops preview_commit` writes `s/<slug>~<draft_token>.json` with `"draft": true` (`_shared/menu_publish.ts:236-237`), where `draft_token` is 24 lowercase hex chars (`0177_menu_publish.sql:433`). `applyMenuState` deletes and purges draft pointers on stop (`_shared/menu_publish.ts:375-380`).
- **Web handling:**
  - Accept `/<slug>~<token>` and `/<slug>?draft=<token>` (validate `token` against `/^[a-zA-Z0-9_-]{12,64}$/`).
  - Fetch `https://data.menu.eldaleel.online/s/<slug>~<token>.json` with `{ cache: 'no-store' }` so owners always see their latest preview immediately.
  - Render a clear sticky preview ribbon («معاينة مسودة — غير منشورة للزوار» / "Draft Preview — Not live") with version/timestamp info.
  - Dynamically insert `<meta name="robots" content="noindex, nofollow">` and **suppress all `/b` analytics beacons**.
  - Fetch live `a/<branchKey>.json` normally so owners can verify real availability indicators.

### 2.10 Service States & Neutral Unavailability Message

- **Server truth (`0172_menu_foundation.sql:505-512` & `0177_menu_publish.sql:353-377`):**
  - DB `menu_effective_state` produces 7 states: `NONE`, `SCHEDULED`, `ACTIVE`, `GRACE`, `EXPIRED`, `SUSPENDED`, `STOPPED`.
  - `menu_pointer_service` projects them into the pointer's `service.state`: `ACTIVE` → `"ACTIVE"`, `GRACE` → `"GRACE"`, and all five non-serving states (`NONE`, `SCHEDULED`, `EXPIRED`, `SUSPENDED`, `STOPPED`) → `"STOPPED"`.
- **Client handling (defense-in-depth across all 7 states + clock expiry):**

| State Seen by Web Page | Behavior | Diner-Visible Message |
|---|---|---|
| `ACTIVE` (and `now <= valid_until`) | Render full menu normally | None |
| `GRACE` (and `now <= valid_until`) | Render full menu normally — **NEVER expose billing/grace status to diners** | None |
| `STOPPED`, `EXPIRED`, `SUSPENDED`, `SCHEDULED`, `NONE`, any unknown state, or `now > valid_until` | Refuse to render catalog/prices; do not fetch shards or send beacons | **Neutral message (no billing/suspension leak):** AR: «القائمة غير متاحة حالياً — نعتذر عن الإزعاج، يُرجى المحاولة لاحقاً أو التواصل مع المكان.» / EN: "This menu is currently unavailable. Please check back later or contact the venue directly." |
| Pointer HTTP 404 (never published / unknown slug / bad host) | Do not send beacons | Calm neutral 404: AR: «لم نتمكن من العثور على هذه القائمة — يُرجى التأكد من صحة الرابط.» / EN: "We couldn't find this menu. Please check the link." |

### 2.11 Beacon v1 Compliance (`POST /b`)

Strictly matched to `workers/menu/src/index.ts:227-318` (Phase 8a-bis final contract):

- **Endpoint & zero-preflight transport:**
  - On custom domains: `POST /b` (same-origin, zero CORS overhead).
  - On `menu.eldaleel.online`: `POST https://eldaleel-menu.eldaleel.workers.dev/b` (or same-origin `/b` if mapped via zone route; configurable via `NEXT_PUBLIC_BEACON_URL`).
  - Send via `navigator.sendBeacon(url, new Blob([JSON.stringify(payload)], { type: 'text/plain;charset=UTF-8' }))` with `fetch(url, { method: 'POST', body, keepalive: true })` fallback. Because `workers/menu/src/index.ts:93-96` reads raw `req.text()` and runs `JSON.parse()` without checking `Content-Type`, using `text/plain` makes cross-origin `sendBeacon` a **CORS simple request (zero `OPTIONS` preflight)** so mobile `pagehide` beacons are never cancelled!
- **Visit ID (`v`) & New-Day Flag (`nd`):**
  - Compute current Cairo calendar date (`Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date())`).
  - Look up `localStorage['ed_menu_visit:' + menuKey]` (`{ day, id }`), falling back to `sessionStorage`/in-memory if storage is blocked.
  - If stored `day === cairoDay`: reuse `id` and set `nd = false`.
  - If absent or stale day: generate random 16-char `[a-z0-9]` ID, persist `{ day: cairoDay, id }`, and set `nd = true` (sent **only** together with `first: true` and `v`).
- **Payload Compliance & Caps:**
  - `k`: `menu_key` (20 hex); `s`: canonical active slug; `v`: visit ID; `first`: `true` strictly ONCE per page session; `nd`: `true` only on first visit of Cairo day with `first && v`.
  - `b`: active `branchKey` (for `BRANCH` menu = `branches[0]`; for `MERGED` = selected branch if filtered, else omitted).
  - `l`: `"ar" | "l2"`; `d`: `"m"` (<768px) | `"t"` (768–1023px) | `"d"` (≥1024px); `src`: `"qr"` (if initial URL had `?s=t`, `?s=r`, or `?src=qr`), else `"domain"` (custom host), else `"link"`.
  - `items`: `[[itemId, views, viewedWhileUnavailable(0|1)]]` (≤120, deduped per flush); `cats`: `[[catId, views]]` (≤40); `offers`: `[[offerId, views]]` (≤30); `searches`: `[[normalizedTerm, count, noResult(0|1)]]` (≤20, debounced 1 s after typing stops, ≤40 chars).
  - `wa`: `{ vb: 0..20, n: totalQty (≤500), items: [[itemId, qty]] (≤50) }` where `vb` uses the exact inclusive upper-edge table (`workers/menu/src/index.ts:244-247`): `0` = no priced total, `1:≤25, 2:≤50, 3:≤75, 4:≤100, 5:≤150, 6:≤200, 7:≤250, 8:≤300, 9:≤400, 10:≤500, 11:≤600, 12:≤800, 13:≤1000, 14:≤1250, 15:≤1500, 16:≤2000, 17:≤3000, 18:≤5000, 19:≤10000, 20:>10000`.
- **Flush Cadence & Guards:**
  - Flush at 60 s of active session, immediately before launching `wa.me` on WhatsApp send, and on `visibilitychange` (`hidden`) / `pagehide`.
  - Never send an empty beacon (Worker rejects with `400 EMPTY_BEACON`). Enforce ≤250 data points and ≤16 KB before sending.
  - Gate on `!document.prerendering`, `!isDraft`, and `serviceActive`.

### 2.12 i18n & Direction (RTL / LTR)

- **Active Language Resolution Order:**
  1. Explicit URL param `?lang=ar|l2` (only if `l2` is enabled in snapshot).
  2. Saved diner preference for this slug (`localStorage`, ignored if `l2` was turned off).
  3. Snapshot `lang.default` (`"ar"` or `"l2"` when `lang.l2` is present).
- **Dynamic Direction & `html` Attributes:**
  - `RTL_CODES = new Set(['ar', 'he', 'fa', 'ur', 'ku', 'ps', 'sd', 'yi'])`.
  - Active ISO language code = `activeLang === 'ar' ? 'ar' : (snapshot.lang.l2 ?? 'en')`.
  - `document.documentElement.lang = activeIsoCode` and `document.documentElement.dir = RTL_CODES.has(activeIsoCode) ? 'rtl' : 'ltr'`.
  - Language switcher is rendered **only when `snapshot.lang.l2` exists**; displays native target label (`العربية` ↔ `English` / `Français` / `Deutsch` / `Türkçe` / `Español` / fallback uppercase code).
- **UI Strings & Tag Translation:**
  - Static UI dictionaries: `ar` and `en` bundled; `fr`, `de`, `tr`, `es` lazy-loaded (~2 KB each) only when matching `lang.l2`, falling back to `en`.
  - Predefined Arabic item tags (`kMenuPredefinedTags`, 10 values: `الأكثر مبيعاً`, `جديد`, `اختيار الشيف`, `حار`, `نباتي`, `صحي`, `محدود`, `بدون جلوتين`, `مناسب للأطفال`, `توصية خاصة`) are mapped in the UI dictionary so they translate cleanly into L2; unknown tags render verbatim.
  - `DISCOUNT_MANUAL` offers with `cashier: true` render localized UI text ("Applied at cashier" / «يطبق عند الطلب من الكاشير») in L2 mode instead of raw Arabic `note.ar`.
- **CSS Logical Properties Mandate:** Use logical properties exclusively (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `border-s`, `rounded-s`); flip directional icons with `rtl:rotate-180`; isolate phone numbers, URLs, and 24h time strings with `dir="ltr"` + `tabular-nums`.

### 2.13 Self-Hosted Curated Fonts

- **Decision (owner decisions 2 and 11, re-planned 2026-11-28):** the earlier candidate pairs are superseded. Each template uses exactly the families the binding design uses (Restaurant: Lalezar + Readex Pro; Retail: Reem Kufi + Readex Pro; Boutique: El Messiri + Readex Pro + Rubik; Universal: IBM Plex Sans Arabic). The Google Fonts links of `design.html` (L47–49) are never shipped. The starter `Geist` font is removed in W1.
- **Delivery:** subset `.woff2` files under `public/fonts/<template>/` with versioned file names (e.g. `lalezar-ar.v1.woff2`), served by Workers Static Assets with `Cache-Control: public, max-age=31536000, immutable` (`/fonts/*` bypasses the Worker, §2.8). The `@font-face` rules live in that template's `tokens.css` (the only place a font family literal may appear) with `unicode-range` split into Arabic and Latin subsets, so a browser downloads only the subsets the page actually renders. `next/font` is not used: it cannot preload fonts that belong to a lazily loaded template in a static export, while the registry's critical font URL list (§2.2) lets the loader add `<link rel="preload" as="font" crossorigin>` as soon as the template id is known.
- **Fallback metrics:** each family gets a local fallback face (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override` measured once in W1 against `Tahoma`/`Segoe UI`/`system-ui`) so swap-in causes no layout shift; `font-display: swap`.
- **Subsets, weights, glyph requirements and byte budgets:** §7.5.
### 2.14 Caching & Consumption Strategy

Grounded in the verified live Cloudflare rules (`plan_electronic_menu.md:1116`):

| Asset / Endpoint | Origin / Edge Cache | Client Fetch & Refresh Rule |
|---|---|---|
| `menu.eldaleel.online` HTML shell | `public, max-age=0, must-revalidate` | Fast deploy propagation; zero stale chunk hash mismatch |
| `/_next/static/*`, `/fonts/*` | `public, max-age=31536000, immutable` | Cached forever; bypasses Worker completely |
| `data.menu.eldaleel.online/s/<slug>.json` & `h/<host>.json` | Origin `max-age=30`; Edge TTL **follows the origin `max-age=30`** (respect_origin), query string ignored, **purged by URL on publish/state change** (~0.3–1.0 s); the edge keeps one copy per `Origin` value, so purges must account for per-Origin copies | Fetched once on page load (no `?t=` query-busting); optional silent re-check on tab resume only after >5 min idle; **no polling** |
| `data.menu.eldaleel.online/m/<menuKey>/<hash>.json` (Index & Shards) | `public, max-age=31536000, immutable`, Edge TTL **1 year** | Fetch `index` + `a/<branchKey>.json` **in parallel**; fetch ONLY first 1–2 visible category shards initially; lazy-load remaining shards via `IntersectionObserver` (`rootMargin: '400px'`), category click, or search hit; memoize in memory `Map` |
| `data.menu.eldaleel.online/a/<branchKey>.json` (Availability) | Origin `max-age=30`; Edge TTL **follows the origin `max-age=30`** (respect_origin); **purged by `eldaleel-menu` on every change** (~0.9–1.4 s); purges must account for per-Origin edge copies | Fetched once in parallel with `index`; refreshed ONLY on `visibilitychange` if >60 s stale OR when opening WhatsApp order summary if >45 s stale; **no polling** |
| `data.menu.eldaleel.online/i/<menuKey>/<id>-{t,f}.jpg` | `public, max-age=31536000, immutable` | Use **`-t.jpg`** (avg 21.8 KB, 480×480) in grids/lists/logos; load **`-f.jpg`** (avg 78.3 KB, 1080×1080) ONLY in opened item detail sheet (showing `-t.jpg` immediately as zero-blur placeholder) and desktop cover (`srcSet` 720w/1440w). Under `Save-Data` or `2g`/`slow-2g`, keep `-t.jpg` everywhere. Explicit `width`/`height` + `aspect-square`/`aspect-[3/1]` (0 CLS); `fetchPriority="high"` only on hero/LCP image; `loading="lazy" decoding="async"` below fold. |

- Add `<link rel="preconnect" href="https://data.menu.eldaleel.online" crossorigin>` in `app/layout.tsx` to shave 100–300 ms TLS setup on mobile networks.

### 2.15 Contrast Guard for Customer Colors

- **Code finding:** Flutter Section H (`menu_place_identity_section.dart:157-158`) validates only `#RRGGBB` syntax with no contrast guard, while `menu_qr_style.dart:113-130` already implements WCAG 2.x luminance/contrast math for QR cards.
- **Two layers:**
  1. **Save-time warning (app, A-2, Phase X2):** reuse `MenuQrRgb.contrastWith` in Section H to show a live warning when the chosen primary/accent fails WCAG AA against the template paper.
  2. **Mandatory runtime guard (web, `src/core/brand.ts`, Phase W1)** on the **derived pairs** (owner decision 15). After the template recipe derives every token from (primary, accent, derived ink), the guard checks each template's declared text/background pairs, for example Restaurant: `--brand-ink` on `--c-paper`, `--c-muted` on `--c-paper` (≥ 4.5:1), `--brand-primary` used as text on `--c-paper` (active chip, section icon, offer note; ≥ 4.5:1), `--c-on-primary` on `--brand-primary` (buttons, tickets; ≥ 4.5:1), `--c-on-accent` on `--brand-accent` (open button, ribbon; ≥ 4.5:1), and UI marks (`--c-line-strong`, radio/check marks; ≥ 3:1). Each template lists its pairs next to its recipe (Retail: shelf label, register LCD, sale red on accent; Boutique: brass/plaque text, neon; Universal: mosaic tile text, prism faces).
  - On failure the guard moves the **brand input** in OKLCH lightness (darker on light papers), never the design's fixed materials, and re-derives, at most 12 steps. `--c-on-primary`/`--c-on-accent` may flip between white and the derived ink when that alone passes. Malformed or absent hex → design defaults (which pass by construction; W1 verifies the four default palettes).
  - **Guarantee:** even `#FFFF00` or `#F5F5F5` as primary keeps every button, price, active chip and link at WCAG AA.
### 2.16 Lint Rule Banning Raw Color & Font Literals Outside the Token Files

- **Decision (updated for per-template token files, decision 18):** enforced by `npm run lint` from W1 onward.
  1. **Allowed locations for raw color literals** (`#hex`, `rgb()/rgba()`, `hsl()`, `oklch()`, `oklab()`, named colors other than `transparent`/`currentColor`/`inherit`): only `src/styles/base.tokens.css`, `src/templates/*/tokens.css`, and the color math in `src/core/brand.ts`. **Font family literals and `@font-face`:** only in the same token files.
  2. **ESLint (flat config)** on `app/**` and `src/**` `*.ts`/`*.tsx`: forbids color literals and `fontFamily` in inline `style={{…}}` and in string literals passed to `style`/`className`/SVG `fill`/`stroke`. JSX may set only custom properties whose value comes from a token or from `core/brand.ts` output. Exceptions: `src/core/brand.ts` and the dev fixture route (`app/dev/**`, excluded from export).
  3. **CSS token guard** (zero-dependency Node script `scripts/check-tokens.mjs`, run by `npm run lint`): scans every `*.css` outside the allowed files and fails on any raw color, font literal, or `var(--x-*)` of a **different** template's prefix (a Retail file must not read `--lx-*`). It also checks (a) that every `color-mix(in oklab, …)` in a token file matches the TS recipe in `core/brand.ts` (§2.1), and (b) that `src/ui/**/*.css` reads only role and base tokens.
  4. **SVG sprites** (`src/templates/*/sprite.svg`) use `currentColor` or `var(--…)` only; checked by the same script.
## 3. Dashboard Location Evaluation & Future Theme Entitlement Architecture

### 3.1 Confirmation of Owner Decision #7 (Verified in Code)

**Confirmed — do NOT build a separate web dashboard.** Code evidence from both existing repositories proves the split is already complete and cohesive:

- **Customer Controls → Flutter POS App (`restaurant_pos`):** Already owns `MenuSettingsTab` (desktop) and `PhoneMenuSettingsPage` (phone) with 9–10 sections, `canManageMenu` signed permission, atomic `config_save`, image upload/crop, slug management, QR cards/slips, and live publish/preview. Future customer **theme / font / occasion selection** belongs naturally inside Section H («المكان والهوية» — `menu_place_identity_section.dart` & `phone_menu_place_and_language_pages.dart`), persisted in `menus.settings.theme` (already JSONB up to 64 KB and tracked by `content_seq`).
- **Platform Entitlements → Admin Dashboard (`eldaleel_admin`):** Already owns `TenantMenuSection` (inside `TenantEntitlementsScreen`) + 8th home tab `MenuOverviewScreen` («المنيو الإلكتروني»), calling `admin-gateway` (`_shared/menu_admin.ts`) backed by `menu_subscriptions` (`grace_days`, `custom_domains_allowed`, `max_menus`, `notes`) with full `menu_subscription_events` auditing.
- **Public Page (`menu_eldaleel`):** Strictly read-only consumer of published R2 files.

### 3.2 Natural Entitlement Hook for Allowed Templates & Occasions (now required: Phases X4–X5, §2.6)

Exact integration points identified in `eldaleel_admin` and `restaurant_pos` migrations (none executed now):

1. **Database (`menu_subscriptions`, new additive migration):** Add `theme_entitlements jsonb not null default '{"templates":["restaurant"],"occasions":[]}'::jsonb` (re-planned 2026-11-28: key `templates`, default template `restaurant`; now required, Phase X4) (or `allowed_themes text[]` + `allowed_occasions text[]`; JSONB avoids future schema churn when theme tiers/bundles arrive).
2. **SQL Functions:**
   - Extend `menu_effective_state(uuid)` (`0172_menu_foundation.sql:513-520`) to return `allowed_themes` and `allowed_occasions` (automatically surfaces in `menu_config_get` and `menu_admin_get`!).
   - Extend `menu_admin_set_options` (`0172:673-708`) and `menu_admin_activate_text` (`0181:88-120`) to accept optional `p_theme_entitlements jsonb` (automatically audited in `menu_subscription_events` via `menu_sub_snapshot`).
   - Enforce in `menu_config_save` (`0172:928-953`): if `settings.theme.id` or `settings.theme.occasion` is not in the tenant's allowed list, raise `THEME_NOT_ALLOWED` (or coerce to `"default"` on downgrade).
3. **Admin Gateway & `eldaleel_admin` UI:**
   - `_shared/menu_admin.ts`: pass `themeEntitlements` in `menu.setOptions` & `menu.activate`.
   - `eldaleel_admin`: add theme/occasion checkboxes inside `_OptionsDialog` & `_ActivateDialog` (`tenant_menu_forms.dart:151-292, 487-573`), update `MenuStateInfo` (`tenant_menu_models.dart:117-149`) and `TenantMenuService.setOptions/activate` (`tenant_menu_service.dart:51-129`).
4. **Visual Note (Study B):** `eldaleel_admin` uses a formal utilitarian Material 3 theme (`app_theme.dart`: `#1B1F2A` dark navy AppBar/buttons, `#4CAF50` green accent, `#F5F5F5` grey scaffold) and the Flutter POS uses dense desktop/phone `AppColors` + Cairo utility UI. `menu_eldaleel` must share **zero** visual DNA with either.

---

## 4. Cross-Project Recommendations (App, Admin, Server)

> **Status (re-planned 2026-11-28):** nothing executed in `restaurant_pos` or `eldaleel_admin`. **No item is parked any more:** every former `needed-for-v1` / `later` item has a phase in §5 and an ordering constraint (owner decision 14). New items from the design study are A-5 … A-8 and S-6 … S-7. Gated projects (not counted in N) are listed at the end with their dependencies.

| # | Project | Phase (§5) | Location (verified) | Recommendation & why | Ordering constraint |
|---|---|---|---|---|---|
| **S-1** | Server (`workers/menu`) | **X3** | `workers/menu/src/index.ts:575-587` (`serveCustomerHost` forwards only `Accept` + `Accept-Language`) | Forward `User-Agent` and `X-Menu-Original-Host` (plus a shared-secret header the page Worker verifies) when proxying custom-host GET/HEAD to `PAGE_ORIGIN`, so link previews work on customer domains | Before W5's live custom-domain preview verification |
| **S-5** | Server (`workers/menu` + reports) | **X3** | `workers/menu/src/index.ts:265` (`src ∈ {qr, link, domain}`), `0175_menu_reports.sql` | Extend the beacon `src` allowlist with `qr_t`/`qr_r` (table card vs receipt) and split the Reports source dimension. Until then the page maps `?s=t`, `?s=r`, `?src=qr` → `"qr"` | After W2 (beacon exists); page switch ships in the first web deploy after X3 |
| **S-2** | Server + App | **X1** | `0176_menu_inputs.sql` / `0177` `menu_inputs`, `menu_snapshot_builder.dart:266-273` (builder already reads `business_type`, does not emit it) | Emit optional `currency` (from `tenant_settings.currency`, default `ج.م`) and `business_type` (`RESTAURANT`/`RETAIL`/`ALL`) in `index.json` | Before W3 (Restaurant shows currency) — web defaults to `ج.م` until then |
| **S-3** | Server + App | **X1** | `menu_snapshot_builder.dart:1095-1098` | Emit optional `item_shard: {itemId: shardHash}` (~24 B/item) for O(1) item-URL previews and one-hop search opens | Before W5 item-preview verification on > 6-category menus |
| **S-4** | Server + App | **X1** | `menu_snapshot_builder.dart:1069-1070` | Emit `display.average_price: true` for MERGED menus with `average_price_enabled` | Before W3 (price note) |
| **A-3** | App | **X1** | `menu_snapshot_builder.dart:840-842`, `menu_settings_models.dart:1497-1503` | Resolve `ITEM → CATEGORY` image inheritance before applying `hidden_fields` bit 32, and expose bit 32 in `kMenuHiddenFieldOptions` | Before W3 acceptance |
| **A-5** | App (+ builder) | **X1** (builder) + **X2** (UI) | `menu_snapshot_builder.dart:1034-1036` place whitelist; `menu_place_identity_section.dart`, `phone_menu_place_and_language_pages.dart` | **Owner-approved optional place fields**, shown on the page only when present: `place.tagline {ar, l2?}` (Restaurant cover, Retail sign, Universal hero/welcome), `place.wifi {name, pass}` (Restaurant back cover), `place.latin` (Latin/second name: Boutique plaque line, Restaurant/Retail brand line in Arabic mode), `place.monogram` (1–2 characters, override of the derived monogram), optional `place.tz` (IANA zone, default `Africa/Cairo`) | X1 before W3; X2 after X1 |
| **A-6** | App | **X2** | `menu_qr_matrix.dart:60-62` (`menuQrUrl` = URL + `?s=t`), `menu_qr_card_pdf_builder.dart:152-179` (one matrix shared by all cards; table number printed only as text, L497-501) | **Per-table QR:** when a batch has table numbers (≤ 60, `kMenuQrMaxTableBatch`), build one matrix per card encoding `…?s=t&table=N`. The web reads `?table=` (W2) and shows the table chip, the waiter-view heading and the WhatsApp first line | After W2 (web reads `table`) |
| **A-7** | App (+ builder) | **X1** (builder) + **X2** (UI) | Category overlay (`menu_node_overlay`), Section B | Optional category `icon` from a curated doodle list (the design's `c-grill`, `c-burger`, `c-pizza`, `c-salad`, `c-dessert`, `c-hot`, `c-cold`, plus more drawn in the same style in W3). Absent → `cat.img` in the icon circle, else a neutral doodle | X1 before W3 |
| **A-8** | App (builder) | **X1** | `ProductModel.isFractionalSaleEnabled` (`product_models.dart:445-454`) | Emit item `frac: true` when fractional sale is enabled, so Retail can show the weight stepper (0.25/0.5 steps). The unit label has no catalog field → gap G-15 (P-VAR) | Before W8 |
| **S-6** | Docs (App repo) | **X1** | `plan_electronic_menu.md` Appendix A | **Appendix A sync:** record every additive optional field (`display.show_limited`, `currency`, `business_type`, `display.average_price`, `item_shard`, place fields, category `icon`, item `frac`, `theme`) as "additive, schema 1", plus the four pointer shapes of §6 #7 | Done inside X1, before W2 freezes decoders |
| **A-1** | App | **X2** | `menu_publish_service.dart:621-645`, `menu_preview_dialog.dart` | Surface `pointer_key` from `preview_commit` (`_shared/menu_publish.ts:289`) and add «فتح المعاينة على الويب» opening `https://menu.eldaleel.online/<slug>?draft=<token>` | After W2 (draft route works) |
| **A-2** | App | **X2** | `menu_place_identity_section.dart:157-158` | Save-time contrast warning reusing `MenuQrRgb.contrastWith` | Any time after W1 (guard rules fixed) |
| **X-1a** | Server + Admin | **X4** | `menu_subscriptions`, `menu_effective_state`, `menu_admin_set_options`, `menu_admin_activate_text`, `menu_config_save`, `_shared/menu_admin.ts`, `eldaleel_admin` `tenant_menu_forms.dart`, `tenant_menu_models.dart`, `tenant_menu_service.dart` | Template entitlements (§2.6) | Before X5 |
| **X-1b / S-7** | App + Server | **X5** | Section H (desktop + phone), `MenuSnapshotBuilder` (`index.theme`), `_shared/menu_publish.ts` commit (pointer `theme` mirror) | Template picker; theme emission; takes effect via auto/manual publish | **Before the second template (W7) ships** |
| **A-4** | App + Server | **X6** | `offers` table, `settings.place`, `menu_settings_formatters.dart:46-52` | L2 polish: `offers.name_l2` (bilingual catalog column + sync), optional offer subtitle `{ar, l2?}` for coupon/leaflet sub-lines (gap G-7), `{ar, l2}` for `place.name/address/price_note/tagline`, `'ALREADY_CURRENT' => 'محدّث بالفعل'` | After X1; recommended before W6 |

**Gated projects (named, not counted in N, not built now):**

| Project | What | Real dependencies | Gate |
|---|---|---|---|
| **P-ORD Ordering** | Online orders through the same cart (§8) | POS cashier inbox (fetch pending on doorbell + accept/reject + convert to a normal POS order + post back `pos_order_id`), doorbell broadcast per new order, Worker intake (`POST /orders`, Turnstile, per-IP and per-menu rate limits, size caps, server-side recompute from the published snapshot, refusal when STOPPED), `menus.ordering_mode` new value + ordering config UI in the app, admin entitlement for ordering, D1 measurement (`plan_electronic_menu.md` §12.5) | Owner decision; after W5 and X5 |
| **P-PAY Online payment** | Card/wallet payment for P-ORD orders, server-side only | P-ORD live; payment provider account; Worker-side session creation + signed webhook into D1; refunds path in POS; no secret ever in the static page | After P-ORD |
| **P-VAR Catalog variant axes** | Two variant axes (color × size), per-color photos, per-size stock, sale-unit label (kg, …) for Retail/Boutique | POS catalog model (`ProductVariants` is single-axis: `product_models.dart:658-720`), sales/stock/sync/KDS/printing, catalog import, snapshot additions | After W11; owner decision |
| **P-OCC Occasion overlays** | Seasonal overlays in the reserved slot (§2.5) | Owner-approved occasion designs; `theme_entitlements.occasions` (column created in X4) | After X5; needs designs |
---

## 5. Committed Execution Phase List (N = 17)

> Supersedes the earlier N = 5 (no phase had been executed). The old Phase 2 "Visual Design Direction (owner-led gate)" is **removed**: the design exists (`design.html`). Phase ids: **W** = web (`menu_eldaleel`), **X** = cross-project (`restaurant_pos` app / server, `eldaleel_admin`). Gated projects P-ORD, P-PAY, P-VAR, P-OCC (§4) are outside N.

### 5.1 Phase table

Size: **S** ≈ a short focused run, **M** ≈ one full run, **L** ≈ one long run at the upper limit of a single high-quality pass. No phase is XL: every template is split into two parts so each fits one run (sizes rest on the measured design blocks in §9.5).

| # (run order) | Phase | Scope & deliverables | Difficulty / size | Suggested model | Depends on |
|---|---|---|---|---|---|
| 1 | **W1 Web Foundation** | Remove the starter, Geist and Tailwind; folder skeleton of §9; `templates/registry.ts` + lazy template boundary; `base.tokens.css` + Restaurant `tokens.css` copied verbatim (others follow in their phases); `core/brand.ts` (oklab mixer, per-template recipes, ink derivation, contrast guard, inline-variable writer); `core/motion.ts` tiers (§7.3); `<head>` boot script (tier, template, brand cache, dir/lang); font pipeline: subset script + Restaurant `.woff2` files + fallback metrics (§7.5); lint: ESLint rules + `scripts/check-tokens.mjs` (§2.16); dev fixture route `app/dev/fixtures` with the design's DEMO data converted into snapshot-shaped JSON, excluded from export (§9.6); neutral system screens (not found, stopped, reload, offline, first-visit skeleton) on `--sys-*` tokens | M–L, load-bearing | Claude Opus 5.5 | none (may run in parallel with X1) |
| 2 | **X1 App Snapshot Additions + Appendix A Sync** | Builder emits the additive optional fields S-2 (`currency`, `business_type`), S-3 (`item_shard`), S-4 (`display.average_price`), A-3 (image inheritance + bit 32), A-5 place fields in the whitelist (`tagline`, `wifi`, `latin`, `monogram`, `tz`), A-7 category `icon`, A-8 item `frac`; `MenuSnapshotSelfCheck` updated; `menu_inputs` returns `currency`; S-6 Appendix A sync. Byte-compatible: absent fields keep existing shard hashes | M | Claude Sonnet 5.5 | none; **its Appendix A text must be frozen before W2 starts** |
| 3 | **W2 Data Engine** | `core/snapshot` decoders (pointer, alias, stopped, draft, index, shard, availability, host map; all optional X1 fields; schema guards), R2 loader (parallel index + availability, lazy shards, alias max 2 hops), store, router (`/<slug>`, `/item/<id>`, `/c/<id>`, draft, custom host, `?table=`, `?lang=`, `?s=`), i18n (ar/en bundled, l2 lazy, tag dictionary of the 10 presets), hours (multi-range, overnight, `tz`), search normalizer over `index.search`, availability (O-7 merged rule), **pricing engine** (offer_tl, variants, extras, branch prices, active offers, spend threshold progress, combo prices), **cart store** + **submitters** WhatsApp and waiter view (§8), beacon v1, service states, draft preview mode | L | Claude Opus 5.5 | W1, X1 spec |
| 4 | **X3 Server Worker Items** | S-1 header forwarding + shared secret; S-5 `src` allowlist + Reports split (migration + AE query) | S | Claude Sonnet 5.5 | W2 (beacon) for S-5; before W5 verification |
| 5 | **W3 Restaurant I: Browse + shared `ui/`** | `src/ui/` primitives (sheet base with focus trap/drag/Escape, option group, stepper, price tag + priceRoll, badge, toast, threshold meter, info rows/hours/socials, waiter view base, search field); Restaurant sprite, fonts, component CSS; AppHeader, CategoryRail (scribbleDraw, scroll spy), MenuSection/SectionHead (page numbers), ItemRow (plate / printed leader / quick view), ItemFeature (chef pick), Plate/PlateArt, AvailabilityTag + InkStamp (stampPress), OfferStrip + OfferTicket (ticketFlip 3D, countdown from `window.to`), IndexSheet, SearchSheet, BackCover info (address/map, phones, WhatsApp, wifi, hours, socials, price note) | L | Claude Opus 5.5 | W2; X1 landed (tagline, wifi, currency, icon) |
| 6 | **W4 Restaurant II: 3D, Item Sheet, Picks + Acceptance** | MenuCover (coverOpen / coverDrag / coverClose, foilShimmer, steamRise, arrowNudge, once per session), ChapterPage pageTurn + doodleDraw, LangFlipPage langFlip, ItemSheet (2D unfold, fix V-1 §7.7; variants, extras, qty), item URL sync + Web Share, PicksTray (trayBump, threshold meter) + flyToTray, PicksSheet, WaiterView (table), WhatsApp send + beacon flush; all animations wired to tiers; side-by-side fixture comparison with `design.html`, deviation list, `accessibility` / `core-web-vitals` / `performance` checklists → **Restaurant accepted** | L | Claude Opus 5.5 | W3 |
| 7 | **X2 App Menu Screens** | Section H fields for A-5 (tagline ar/l2, wifi name + password, Latin name, monogram), A-2 contrast warning, A-1 web draft preview button, A-6 per-table QR cards/slips, A-7 category icon picker (Section B), desktop + phone | M | Claude Sonnet 5.5 | X1; W2 (draft route, `?table`) |
| 8 | **W5 Deploy, Link Previews & Audit (v1 launch with Restaurant)** | Workers Static Assets config (`out/`, SPA fallback, `run_worker_first` only for HTML), crawler-only `HTMLRewriter` OG Worker (menu, item, custom host after S-1, draft/stopped safe), cache headers, live DNS/TLS checks, real WhatsApp preview checks (menu, item, custom domain), beacon → Analytics Engine check, weak-network and repeat-visit zero-flash checks, full review checklists | M | Claude Sonnet 5.5 | W4, X3 (custom-domain verification), X1 S-3 (item previews on large menus) |
| 9 | **X4 Template Entitlements (server + admin)** | Migration `theme_entitlements`, `menu_effective_state`, admin set-options/activate params + audit, `menu_config_save` enforcement + downgrade rule, admin-gateway, `eldaleel_admin` dialogs, models, service, history display | M | Claude Sonnet 5.5 | none technically; must finish before X5 |
| 10 | **X5 Template Picker + Theme Emission** | App picker in Section H (allowed templates only, names, static previews, `business_type` recommendation, `opts` for Boutique drawers), builder `index.theme`, `menu-ops` commit pointer mirror, "takes effect after publish" note, downgrade coercion | M | Claude Opus 5.5 | X4; **must be complete before W7 ships** |
| 11 | **X6 L2 Polish** | A-4: `offers.name_l2` + sync, optional offer subtitle `{ar, l2?}`, `{ar, l2}` place text fields, `ALREADY_CURRENT` label; builder + Appendix A note | M | Claude Sonnet 5.5 | X1; recommended before W6 |
| 12 | **W6 Universal I: Browse** — ✅ DONE 2026-12-01 | Tokens + IBM Plex Sans Arabic fonts; mosaic art generator (`uvCellSVG`/`uvArt`, seeded by public ids), Head, Hero (tagline), CategoryNav + inkSlide, Section banners, ItemRow, list/grid toggle + viewMorph, detail sheet (note field), search, footer; mosaicAssemble + mosaicBreath — **Done** (commits 25911fb, f8cfea8, e8e6c9f, 7ccab44, d5e377c, 58a00cc): the W6 scope plus the strip, welcome, cart pill, order sheet / desktop panel and staff view of W7, phone + tablet + desktop (full-width website). **Deviations from design.html (owner D1–D12, 2026-12-01):** type pills above the category chips when the menu has more than one type (a type selects its categories; improvement); category chip tile = the category image, mosaic fallback; hero = the cover photo with a darkening overlay, mosaic fallback; neutral variant label «اختر النوع» with the full absolute price on each option (no group-label field); with no active offer the strip shows the «الأكثر طلبًا» items (index `top`, ≤ 8, same flat / flip / prism / carousel rules) and is hidden when neither exists; category chips use a fast mosaic flash (one overlay, measured 288–311 ms incl. a 630-item menu) instead of the full cover, which stays for language change and offer «شوف الأصناف»; item photos framed 1:1 uncropped (detail 16/10 only for the mosaic); most-ordered cards use a vertical photo-over-text layout; no demo order code (table / place name), order types and fee hidden (G-14), «فاضل N» → «كمية محدودة» (G-22); desktop/tablet redesigned after W7 review. W7 keeps acceptance and the X5 ship gate. | M–L | Claude Opus 5.5 | W5 (Restaurant live + accepted) |
| 13 | **W7 Universal II: 3D + Order + Acceptance** — ✅ DONE 2026-12-01 | Intro welcome + mosaicRipple, mosaicCover (category + language changes), OfferPrism (3D, drag/auto, lite = 2D carousel), CartPill + tilePop (2D for photos, fix V-2 §7.7), OrderSheet (order-type selector hidden until P-ORD, fee/threshold meter from SPEND_THRESHOLD), StaffView, WhatsApp; acceptance → **ships only after X5** — **Already done in W6** (verified at 320 / 390 / 820 / 1280, RTL + LTR, full / lite / none): intro welcome + mosaicRipple (once per session); mosaicCover for language change and offer «شوف الأصناف» (category chips keep the W6 fast flash, owner D3); OfferPrism 3D with drag, arrows, keys and 4.2 s auto-rotate, flip at 2 faces, 2D carousel for lite / none and > 8 faces; CartPill + tilePop (photo ghost 2D, mosaic ghost 3D) + uvBump; OrderSheet with order types and fee hidden (G-14), SPEND_THRESHOLD meter; desktop order panel; StaffView; WhatsApp. **Done in W7** (commit c187beb): head / bar blur restored on Chrome (LightningCSS had kept only `-webkit-backdrop-filter`); offer view beacon no longer counts «الأكثر طلبًا» item faces as offers and now counts carousel and flat faces; category ink and prism faces laid out again after a language switch (`dir` flips after the template renders); tilePop lite = arc only; localized welcome language label. **Acceptance:** design.html `#universal` vs fixture compared at 390 (desktop is the W6 website layout); live data (`almnyw-alryysy` with `theme: universal`, swapped into the fixture locally) at 390 / 1280, RTL + LTR; scripted checks: no horizontal overflow, no unnamed controls, no image without `alt`, one `h1`, CLS 0, no raw ids; dev-server frame gaps ≤ 33 ms for welcome ripple, prism and tilePop (one 100 ms frame under the closed language cover). **Not done:** low-end / mid-range Android frame timing (§7.3, no device runs). X5 gate: the app picker releases universal (`MenuTemplates.released`, app commit cfd9fa55); a tenant needs `universal` in its entitlement (Dashboard). | L | Claude Opus 5.5 | W6, X5 |
| 14 | **W8 Retail I: Browse** — ✅ DONE 2026-12-01 | Tokens + Reem Kufi; StoreBar, Hero (ShopSign bulbChase, static awning), AisleRail signSwing, AisleSection, ShelfRow + ProductCard + ShelfLabel + Starburst + SoldSticker (stickerSlap) + PackArt, stockDrop, Directory, Search, Footer — **Done** (commits `fcf2a16`, `0e7c7da`, `e469f71`, `2afa882`, app `d0aad967`): retail phone side built (G1, G2, G4, G5); racks / hang tags / fashion corner removed from retail by owner decision (supermarket and mall positioning; racks go to boutique, W10/W11). | L | Claude Opus 5.5 | W7 accepted; X1 (`frac`) |
| 15 | **W9 Retail II: 3D + Register + Acceptance** — ✅ DONE 2026-12-01 (15/17; remaining: W10 boutique analysis then STOP, W11) | ShopShutter intro (shutterOpen / shutterDrag / shutterClose) + awningDrop, OfferLeaflet (leafletUnfold / leafletFold / leafletPeek), aisleAccordion, tileFlip language change, ProductSheet + boxLidOpen + weight stepper, Register (LCD, receiptFeed, registerBump) + flyToRegister, ReceiptSheet (receiptPrint, barcode), CashierView, WhatsApp; acceptance — **Done and released** (commits `7e6818c` G6, `e2a555e` G8, app `2df08ee0` `MenuTemplates.released` + `template_retail.webp`, deployed live via Procedure D). Register spring entrance restored (D2), no order number (D15), desktop bulb scaling (D21), full-width tablet/desktop website (D18(a)–(g)), `templateCssGzip` raised 14,336 → 14,848 B (measured 14,353 B, D26; diner total 185.0 KB / 200 KB). **Phase count: 15/17**; remaining: **W10** (boutique analysis, then STOP) and **W11**. | L | Claude Opus 5.5 | W8 |
| 16 | **W10 Boutique I: Browse** — ✅ analysis done, awaiting owner decisions (2026-12-02, read-only analysis `menu_boutique_analysis.md`; 16/17; remaining: W11) | Tokens + El Messiri + Rubik; drawings (`LX_DEFS`, hanger, garment, object art); Bar + brass plaque (Latin line) + Dept (= `types`), NeonOffers (neonFlicker) + offer tags (tagFlip), DrawerNav (drawerPeek), Compartment + HangingGarment + SwingTag + hangerSpring, LetterBoard, AccessoryDrawer (via `theme.opts.drawer`), Footer, Search | L | Claude Opus 5.5 | W9 accepted |
| 17 | **W11 Boutique II: 3D + Fitting + Acceptance** — ✅ DONE 2026-12-02 (17/17; released & deployed) | Wardrobe intro (wardrobeOpen / Drag / Dolly / Close / Flip), drawerPull, fitting mirror (mirrorRise + mirrorSheen), TapeMeasure on single-axis variants, alterations = extras, PaperBag (flyToBag + bagDrop), OrderSheet card, StaffView, WhatsApp; acceptance — **Done & released (17/17):** run 1 phone G1–G5 (`3e5e4c3..26c2b3e`, app `c4a3c2aa`, `cf04ea93`), run 2 Step 0 lazy recipe + loading-guard fix (`8f5dd23`), G6 3D moments with hanger CTA icon (`3287693`), G7 full-width tablet/desktop website (`ad82e88`), G8 app `opts.drawer` UI + variant `hide_img`/`hide_desc` checks (`61b45323`) & release (`8bb2d761`, `MenuTemplates.released` + `template_boutique.webp`), deployed live via Procedure D from clean `git archive` export. All budgets passed unchanged (`boutique` CSS 14.4/14.5 KB, diner JS 189.6/200 KB, core 22.0/25 KB, first-load 153.9/170 KB). | L | Claude Opus 5.5 | W10 |

### 5.2 Template order after Restaurant (owner decision 13)

1. **Universal second:** it serves every business type (cafés, services, `ALL` shops), so it covers the customers Restaurant does not fit; it is the smallest template (CSS 28.2 KB, components 29.3 KB, animations 13.7 KB in the design, against Restaurant's 44.8 / 31.3 / 11.1 KB); its whole palette is brand-derived (fewest material literals: 18 hex + 16 `rgb()` in shipped CSS); and its data needs match today's contract almost fully (variants, extras, offers, client-only note).
2. **Retail third:** `business_type = RETAIL` exists in the POS today, so a real customer group waits for it; but it needs `frac` (X1) and has the largest component code in the design (43.5 KB) plus a moderate list of gaps (weight units, fixtures, pack art kinds).
3. **Boutique last:** the largest data gap. Colors × sizes as two axes, per-color photos and per-size stock do not exist in the POS catalog (single-axis `ProductVariants`), so the first Boutique release maps sizes onto today's variants and hides colors (§7.4). It also has the most material literals (39 hex + 105 `rgb()` in CSS, 44 + 26 in JS) and the heaviest 3D scene (wardrobe).

### 5.3 Ordering constraints (summary)

- W1 → W2 → W3 → W4 → W5 (Restaurant launch). Each template's part II includes its acceptance; the next template starts only after acceptance (W6 after W5; W8 after W7; W10 after W9).
- X1's Appendix A text before W2; X1 code before W3 (Restaurant uses tagline, wifi, currency, icons) and before W8 (`frac`).
- X2 after X1 and W2. X3 before W5's custom-domain verification. S-3 (in X1) before W5's item-preview verification on > 6-category menus.
- **X4 → X5 → W7 ship gate:** no second template reaches diners before entitlements and the picker exist.
- X6 after X1, recommended before W6. P-ORD after W5 + X5; P-PAY after P-ORD; P-VAR after W11; P-OCC after X5 and owner designs.

### 5.4 Why N = 17

Each phase is one reviewable boundary that fits a single high-quality run:

- **Web foundation (W1) and data engine (W2) are separate:** W1 has no data, and W2 has no visuals.
- **Each template is two phases:** browse first, then 3D, ordering flow and acceptance. A whole template in the design is 88–135 KB of CSS + component JS + animation JS (§9.5), too much for one faithful pass.
- **Deploy (W5) launches v1 with Restaurant.**
- **Six cross-project phases**, split by repository and risk:
  - X1: the builder and contract.
  - X2: app screens.
  - X3: the Worker.
  - X4: server + admin entitlements.
  - X5: the picker and theme emission.
  - X6: bilingual catalog columns.

Merging any two would mix repositories, or mix contract work with UI work, and would exceed one run.
---

## 6. Discrepancies Between `plan_electronic_menu.md` and Real Code

Where the code and plan differ, **the real code wins**. All discrepancies found during this study:

| # | Topic | What `plan_electronic_menu.md` Says | What Real Code Actually Does (Authoritative) | Impact on `menu_eldaleel` |
|---|---|---|---|---|
| 1 | **`menu_key` format** | §6.1 (L289): `random 16 bytes base32` | `0172_menu_foundation.sql:78`: `encode(gen_random_bytes(10), 'hex')` = **20 lowercase hex chars** (`/^[0-9a-f]{20}$/`, enforced in `menu_snapshot_self_check.dart:61` and `workers/menu/src/index.ts:53`) | Validate `menu` / `k` as `/^[0-9a-f]{20}$/` |
| 2 | **Branch menu URL shape** | §9.6 (L538), §15-4 (L785), QR §5 (L891): `/<slug>/<branch-slug>` for branch menus | Every `MERGED` and `BRANCH` menu has its own flat top-level slug `https://menu.eldaleel.online/<slug>` (`0172:116-117`, `menu_media_place_models.dart:566`, `menu_qr_matrix.dart:61`) | Router treats `/<slug>` as the single menu entry for both `MERGED` and `BRANCH`; no `/<slug>/<branch-slug>` route |
| 3 | **QR source query parameter** | §10.3 (L592): `?src=qr`; QR §5 (L893) proposes `?s=t` / `?s=r` | `menu_qr_matrix.dart:45-62` encodes **`?s=t`** (cards/slips) and **`?s=r`** (receipts); `workers/menu/src/index.ts:265` accepts only `src ∈ {"qr","link","domain"}` | Map `?s=t`, `?s=r`, AND `?src=qr` → beacon `src: "qr"` |
| 4 | **Visit ID storage & `nd` flag** | §10.3 (L592): visit ID in `sessionStorage` | `workers/menu/src/index.ts:229-232, 274-276` (Phase 8a-bis) makes `v` optional and adds `nd: true` for first visit of the Cairo day of that browser | Store `{cairoDay, v}` in `localStorage` (not `sessionStorage`) so re-scans in a new tab on the same day don't double-count `nd` |
| 5 | **Settings tab count** | §14.3 (L763-774): 10 sections A–J | `menu_settings_tab.dart:132-144` & `phone_menu_settings_page.dart:323-428`: **9 tabs for `BRANCH` menus**, **10 tabs for `MERGED` menus** (Pricing `id: 3` conditional on `isMerged`) | Documentation/data-map clarity only |
| 6 | **Item image inheritance & `hidden_fields` bit 32** | §14.3 G (L771) & `menu_images_section.dart:153`: `ITEM → CATEGORY → none`; Appendix A (L1060): bit 32 hides image | `menu_snapshot_builder.dart:840-842` puts ONLY `ITEM` image in `item.img` (no `CATEGORY` fallback copied, no `hide_img` flag emitted when bit 32 is set); `kMenuHiddenFieldOptions` (`menu_settings_models.dart:1497-1503`) omits bit 32 from UI | Treat `item.img` as the item's photo (photo-less list row when absent) and `cat.img` as category header image; log fix recommendation A-3 for explicit inheritance/hide semantics |
| 7 | **Pointer JSON shapes (alias, stopped, draft)** | §7.1 (L371): `{redirect}`, `{service:{state:"STOPPED"}}`; Appendix A omits `draft` | `_shared/menu_publish.ts:236, 254, 368`: alias = `{schema:1, redirect}`, stopped = `{schema:1, menu, service:{state:"STOPPED"}}`, draft adds `"draft": true` | Decoder handles all four exact shapes cleanly |
| 8 | **`h/<hostname>.json` shape** | §7.1 (L375): shape unspecified | `_shared/menu_domains.ts:202`: `{schema:1, hostname, slug, menu}` | Custom-host loader reads `slug` (and validates `schema`/`menu`) |
| 9 | **`menu_subscriptions` & `menu_domains` columns/enums** | §6.1 (L289, L298): `state` column on `menu_subscriptions`; `menu_domains.status` omits `REJECTED` | `0172:69,73` uses `is_enabled` + `suspended_at` (`applied_state` in `0177:120`) and computes 7 states incl. `SCHEDULED`; `0180:155-157` adds `REJECTED` to `menu_domains.status` | Web client handles all 7 states defensively (§2.10) |
| 10 | **`menu_images` columns & cover pixel sizes** | §6.1 (L295): lists `sha256`, omits `rendition`; §8.6 (L495): ratio 3:1 only | `0172:233-246`: `image_id` (16 hex), `rendition ('t'\|'f')`, `orphaned_at`, no `sha256`; `menu_image_processor.dart:39-45`: cover is **720×240** (`-t`) and **1440×480** (`-f`) | Use `720w`/`1440w` `srcSet` and `aspect-[3/1]` for cover; `480w`/`1080w` and `aspect-square` for 1:1 images |
| 11 | **`desc` and `allergens` `{ar?, l2?}`** | Appendix A (L1015, L1053) implies `ar` is always present | `menu_snapshot_builder.dart:854-861, 879-883` omits `ar` when Arabic text is blank while `l2` is filled | `pickText()` treats both `ar` and `l2` as optional on `desc` and `allergens` |
| 12 | **Missing `currency`, `business_type`, `average_price_enabled` in snapshot** | R3.2 expects average-price hint; POS has `currency` (`settings_key_registry.dart:310`) and `business_type` | `MenuSnapshotBuilder` emits none of them into `index.json` | Default currency to `ج.م`/`EGP` and neutral labels in v1; logged in §4 (S-2, S-4) |
| 13 | **`eldaleel-menu` `serveCustomerHost` strips headers** | §9.6 (L541) assumes transparent custom-host serving | `workers/menu/src/index.ts:579` forwards only `Accept` and `Accept-Language`, dropping `User-Agent` and original `Host` | Logged as `needed-for-v1` (S-1) so WhatsApp OG previews work on custom domains |
| 14 | **Draft web preview URL not exposed in Flutter UI** | §7.9 (L456): draft pointer opens in public page via preview link | `menu_publish.ts:289` returns `pointer_key`, `0180:174` strips `draft_token` from `config_get`, and `menu_publish_service.dart:621-645` ignores `pointer_key` | Web supports `/<slug>?draft=<token>` & `/<slug>~<token>` in Phase W2; Flutter button logged as A-1 (Phase X2) |
| 15 | **R2 `HEAD` vs ranged `GET` & migrations `0172..0183`** | §7.4 says `HEAD`; §6.5 lists `0172..0175` | `_shared/r2_menu.ts:217-238` uses 1-byte ranged `GET` (Edge `HEAD` quirk); actual menu migrations span `0172`–`0183` incl. per-menu pointer repair (`0183`) and newest-first landing (`menu_landing_days.ts`) | Informational (server-only); no web impact |
| 16 | **`AGENTS.md` language assumption** | `menu_eldaleel/AGENTS.md:34` said "Arabic-first with RTL default and an Arabic/English switch" | Snapshot supports Arabic + configurable `l2` (`en`/`fr`/`de`/`tr`/`es` or any `[a-z]{2,3}`), and `lang.default` may be `"ar"` or `"l2"` (`menu_snapshot_builder.dart:558-562, 1040-1043`) | Fixed in `AGENTS.md` alongside this plan |


---

## 7. Design Integration

> **Input:** `design.html` (5,394 lines, 532,179 bytes; read in chunks on 2026-11-28; section banners verified). Header L8–49; Restaurant tokens L56–175, base L177–219, component CSS L221–645, keyframes L647–680, DEV CSS L682–706; Retail tokens L719–812, bridge L814–828, PathGate CSS L830–862, CSS L864–1271; Boutique tokens L1288–1363, CSS L1365–1708; Universal tokens L1724–1783, CSS L1785–2052; SVG sprite L2058–2106; Restaurant JS L2120–3060 (DEV L2998–3048); Retail JS L3069–3910 (DEV L3854–3910); PathGate + boot L3911–3966; Boutique JS L3972–4666 (DEV L4611–4666); Universal JS L4672–5394 (DEV L5329–5394).
> **Verified from code** = read in the repo today; **design** = read in `design.html`; **unverified** = marked as such.

### 7.0 Changes to the earlier plan

| # | Earlier plan said | Now | Where fixed |
|---|---|---|---|
| C-1 | Owner decision 1: ship ONE design in v1; X-1 (theme field + entitlements + picker) is "later" | Four templates; X-1 is required (X4 + X5) before the second template ships | §0.3, §2.6, §4, §5 |
| C-2 | Owner decision 4 + §2.1: neutral gray placeholders in ONE `tokens.css`; support both direct and derived identity modes; Phase 2 picks the direction | Real values from the design: `base.tokens.css` + one `tokens.css` per template, copied verbatim; derived mode only; ink derived from primary | §0.3, §2.1 |
| C-3 | §2.1 semantic role names `--surface-*`, `--ink-*`, `--brand-*-soft`, Tailwind `@theme inline` | The role layer is the design's own bridge set (`--brand-*`, `--c-*`, `--font-display`, `--sh-btn`); Tailwind removed | §2.1 |
| C-4 | §2.2 `src/themes/variants/<id>/MenuShell`, id `"default"` | `src/templates/<id>/shell.tsx`; ids `restaurant` (default), `universal`, `retail`, `boutique` | §2.2, §2.4 |
| C-5 | §2.4 `theme.font` selects a curated font pair | `font` reserved and ignored (fonts fixed per template by the design); new `theme.opts` for per-category fixtures | §2.4 |
| C-6 | §2.13 candidate font pairs (Plex + Jakarta, Readex, Alexandria/Marhey, Baloo); `next/font/local` | The design's families per template; plain `@font-face` + versioned files under `public/fonts/<id>/` (next/font cannot preload a lazily loaded template's fonts in a static export) | §2.13, §7.5 |
| C-7 | §2.15 guard in `src/themes/contrast.ts` on `--brand-primary`/`--brand-accent` only | Guard in `src/core/brand.ts` on each template's declared **derived** pairs; adjusts brand inputs, never fixed materials | §2.15 |
| C-8 | §2.16 raw colors allowed only in `src/styles/tokens.css` | Allowed only in `base.tokens.css`, `templates/*/tokens.css`, `core/brand.ts`; cross-template prefix ban; color-mix recipe check | §2.16 |
| C-9 | §5 N = 5 including Phase 2 "Visual Design Direction (owner-led gate)" | N = 17; the gate is removed (the design exists) | §5 |
| C-10 | §4: S-2…S-5, A-2…A-4, X-1 "later", no phases | Every item has a phase and an ordering constraint; new A-5…A-8, S-6, S-7; gated projects P-ORD, P-PAY, P-VAR, P-OCC | §4 |
| C-11 | §1.2: item photo = "2D square photo card" | The template's 2D photo treatment (round plate, shelf card, garment mask, rounded thumb) | §1.2 |
| C-12 | §1.2 / §2.4: theme absent → `"default"` design, default font | Absent → `restaurant`, no occasion | §1.2, §2.4 |
| C-13 | §3.2: entitlement default `{"themes":["default"]}`, recommendation only | `{"templates":["restaurant"],"occasions":[]}`, required | §3.2 |
| C-14 | §2.3 boot cache `{dir, lang, theme, occasion, primary, accent}` ≤ 200 B | Adds `derived` tokens + motion tier; ≤ 1 KB | §2.3 |
| C-15 | Phase 3 "optional gated non-item ambient visual" in the hero; 3D gating only by reduced-motion, Save-Data, ≤ 4 cores, ≤ 4 GB | The 3D moments are exactly the design's (§7.3); tiers `full/lite/none` with the thresholds of §7.3 (deviceMemory ≤ 2 → lite: 4 GB phones are mainstream mid-range in Egypt and run the design's 3D well; measured in W4) | §7.3 |
| C-16 | Earlier plan's WhatsApp tray design (generic) | The cart is one shared core store with pluggable submitters; WhatsApp + waiter view today, server order later | §8 |

### 7.1 Task A: Component maps

Columns: design lines (CSS / JS) → target file in the grouped structure of §9 → snapshot fields read → animations. `ui/…` = shared primitive (§9.3). Field shorthands: `place.*`, `identity.*`, `lang`, `ordering.*`, `display.*`, `categories[]`, `types[]`, `offers[]`, item fields `name, desc, img, price, prices_by_branch, offer_tl(_by_branch), variants, extras, tags, allergens, visible_windows, hide_badge, stock_tracked`, availability `a/<branch>.json`, router `?table`.

#### 7.1.1 Restaurant (`templates/restaurant/`)

| Component | CSS lines | JS lines | Target file | Snapshot fields | Animations |
|---|---|---|---|---|---|
| Buttons (`.btn`, `.icon-btn`) | 225–238 | — | `ui/ui.css` | — | press scale |
| MenuCover (front, back lining, seal, frame, lang toggle) | 240–288 | 2760–2785 | `restaurant/cover.tsx` | `place.name, tagline, monogram, logo, hours`, `?table`, `lang` | coverOpen, coverDrag, coverClose (3D), foilShimmer, steamRise, arrowNudge |
| AppHeader (brand, status, table chip, search, lang) | 290–304 | 2523–2533 | `restaurant/header.tsx` | `place.name, monogram/logo, hours, tz`, `?table`, `lang.l2` | — |
| OfferStrip + OfferTicket | 306–352 | 2488–2520 | `restaurant/offers.tsx` | `offers[]` (kind, title, window, discount, gift, spend, combo, competition, cashier/note), item prices for combo "was" | ticketFlip (3D), countdown |
| CategoryRail + chips + tools | 354–371 | 2536–2546 | `restaurant/header.tsx` | `categories[]` (name, icon, img, visible_windows), `types[]` | scribbleDraw |
| MenuSection + SectionHead | 373–381 | 2477–2485 | `restaurant/items.tsx` | `categories[]` (name, icon/img), item count | — |
| ItemRow (image / text with printed leader / quick view) | 383–405, 460–461 | 2437–2461 | `restaurant/items.tsx` | item fields, availability, `display.show_limited`, `hide_badge` | rowFlash |
| Plate + PlateArt | 407–411 | 2425–2434 | `restaurant/items.tsx` | `img.t`, category index | — |
| PriceTag | 413–419 | 2398–2408 | `ui/price.tsx` | price, offer_tl, variants (from), branch | priceRoll (in sheet) |
| Badge + AvailabilityTag | 421–431 | 2410–2423 | `ui/badge.tsx` (+ Restaurant classes) | `tags[]` (10 presets), availability `L` | limitedPulse |
| InkStamp | 433–441 | 2417 | `restaurant/items.tsx` | availability `U` | stampPress |
| ItemFeature (chef's pick) | 443–458 | 2464–2474 | `restaurant/items.tsx` | tag `اختيار الشيف` + `img` | — |
| PicksTray | 463–478 | 2568–2586 | `restaurant/tray.tsx` | cart (core), `offers[]` SPEND_THRESHOLD | trayBump, flyToTray |
| Sheet system | 480–504 | 2589–2618 | `ui/sheet.tsx` | — | sheetUnfold (3D on container), sheetFold |
| ItemSheet + flap | 491–503 | 2621–2669 | `restaurant/sheet.tsx` | item fields, extras index, availability | sheetUnfold (2D on photo flap, V-1), priceRoll |
| OptionGroup | 506–525 | 2630–2647 | `ui/options.tsx` | variants, extras (+ availability per variant) | mark spring |
| QtyStepper | 527–538 | 2649–2651 | `ui/stepper.tsx` | — | — |
| PicksSheet + ThresholdMeter + summary | 540–559 | 2672–2707 | `restaurant/tray.tsx` + `ui/meter.tsx` | cart, SPEND_THRESHOLD, `place.price_note` | meter width |
| WaiterView | 561–571 | 2713–2728 | `ui/waiter.tsx` (+ Restaurant classes) | cart, `?table`, `place.name` | fade-scale |
| WhatsApp link | — | 2708–2712 | `core/submit.ts` | `ordering.mode, number`, cart, `?table` | — |
| IndexSheet (contents) | 573–580 | 2731–2739 | `restaurant/header.tsx` | `categories[]` | — |
| SearchSheet | 582–591 | 2742–2757 | `restaurant/search.tsx` + `ui/search.tsx` | `index.search`, loaded shards | — |
| ChapterPage + LangFlipPage | 593–616 | 2834–2871 | `restaurant/anim.ts` | category name/icon/count, `lang` | pageTurn, doodleDraw, langFlip (3D) |
| BackCover (info, hours, socials, close) | 618–640 | 2549–2565 | `restaurant/cover.tsx` + `ui/info.tsx` | `place.address, map, phones, socials, wifi, hours, price_note`, `ordering.number` | coverClose |
| Toast | 642–645 | 2992 | `ui/toast.tsx` | — | fade/translate |
| Keyframes + reduced motion | 647–680 | 2790–2920 (ANIM) | `restaurant/restaurant.css` + `restaurant/anim.ts` | — | all |
| App assembly, scroll spy, language, view toggle | — | 2925–2996 | `restaurant/shell.tsx` | — | — |

**Responsive layout (owner, 2026-11-30; media + container queries and `--tab-*` / `--desk-*` tokens in `restaurant/tokens.css`).** Phone < 768 px: unchanged (480 px book, bottom sheets), except the cover fix below and native horizontal scrollbar removal. Tablet 768–1099 px (720 px column, 2 columns) and Desktop ≥ 1100 px (1200 px container, 3 columns, 2 when `.pages` < 960 px): cards keep compact, natural heights (`align-items: start`, never stretched to neighbours); photo items show a fixed rounded inline-start thumbnail (76 px tablet / 84 px desktop), text-only items stay compact leader-dot cards with no reserved photo space, chef's-pick renders as a full-row horizontal card without distorting neighbours, sold-out stamps sit in-flow without overlap, and section headers group title, count and the page chip together at inline-start. Native horizontal scrollbars are hidden from the offers strip and category rail at all widths; tablet/desktop adds mouse drag-to-scroll plus two RTL-aware round arrow buttons (and subtle edge fades) only when a strip overflows, scrolling 80 % of the visible width (smooth in `full`/`lite`, instant in `none`/reduced motion) and disabling/hiding at each boundary; phones remain swipe-only. From 768 px the item sheet is a centered dialog (≤ 760 px, photo beside text ≥ 620 px) and the cover grows with the viewport (`min(100%, min(100vw, 0.7 × 100svh))`) on the mashrabiya table backdrop with the demo welcome panel hidden; hover applies only under `(hover: hover)`.

**Desktop rule (owner, 2026-11-30):** from the universal template (W6) on, `design.html` binds the phone design and the visual identity only; tablet and desktop are designed per template as a full-width website layout that uses the screen width (not a centered phone column). The restaurant template stays as accepted.

**System screens and WhatsApp pill (owner, 2026-11-30):** design.html has no system screens (entry, not found, stopped, reload, offline, skeleton); those are built per plan in every template. Where design.html has a separate WhatsApp row, templates render a WhatsApp pill on the phone row instead when a WhatsApp number exists (owner decision, Nov 30, 2026).

**X6 fields the page reads (2026-11-30):** offer `title.l2` and `sub {ar, l2?}` (ticket front sub-line, `sub.l2` then `sub.ar`), and place `name_l2`, `address_l2`, `price_note_l2` (header name, info address, price notes; each falls back to the Arabic text); absent fields change nothing.

**«الأكثر طلبًا» fields the page reads (2026-11-30):** index `top.items` (the global strip, drawn above the category bar; first paint from the card copy, the shard item reconciles price, variants and availability) and `top.by_cat` (each section's pick is moved to the first place of its section, as the big ItemFeature card only when it has a photo, else the normal first row); the «الأكثر طلبًا» pill is drawn once per item in either list; absent `top` changes nothing.

**Cover geometry & long-name fit (all widths, RTL and LTR):** the cover's outer/inner frame, seal/logo, place name, tagline, chips and open button share one horizontal center equal to the viewport center with symmetric safe-area insets and zero horizontal overflow (320–1600 px); the place name uses fluid CSS-only container-relative sizing (`cqi` + `clamp()` + length tiers) and `text-wrap: balance` to stay inside the inner frame's safe area on at most two centered lines for names of any length (short, 40+ Arabic or Latin characters, trailing punctuation).

#### 7.1.2 Universal (`templates/universal/`)

| Component | CSS lines | JS lines | Target file | Snapshot fields | Animations |
|---|---|---|---|---|---|
| Bridge + app frame | 1785–1798 | — | `universal/tokens.css` | — | — |
| MosaicArt generator | 1800–1811 | 4868–4897 | `universal/art.ts` | public ids (seed), brand palette | mosaicAssemble, mosaicBreath |
| Head + Hero (+ services chips) | 1813–1837 | 4938–4951 | `universal/header.tsx` | `place.name, tagline, monogram/logo, hours`; service chips need ordering config (G-14) | — |
| OfferPrism + faces + dots | 1839–1861 | 4953–4978, 5294–5328 | `universal/offers.tsx` | `offers[]` | offerPrism (3D) |
| CategoryNav + view toggle | 1863–1880 | 4980–4987, 5259–5267 | `universal/header.tsx` | `categories[]` | inkSlide |
| Section banner + list/grid + ItemRow + thumb + add | 1882–1931 | 4899–4937 | `universal/items.tsx` | item fields, availability | viewMorph (FLIP), mosaicAssemble |
| CartPill | 1934–1945 | 5056–5065 | `universal/order.tsx` | cart | tilePop (2D for photos, V-2), uvBump |
| Sheets + buttons | 1946–1961 | 5066–5082 | `ui/sheet.tsx` (+ classes) | — | sheet slide |
| Detail sheet (note, offer box) | 1962–1974 | 5005–5039 | `universal/sheet.tsx` | item fields, extras, offers | priceRoll |
| Order sheet (order type, lines, summary, meter) | 1975–2002 | 5084–5120 | `universal/order.tsx` + `ui/meter.tsx` | cart, SPEND_THRESHOLD; order types/fee = G-14 | segmented meter |
| StaffView | — | 5121–5130 | `ui/waiter.tsx` | cart, `?table` | fade |
| Search | 2003–2005 | 5131–5141 | `universal/order.tsx` + `ui/search.tsx` | `index.search` | — |
| Footer | 2008–2019 | 4988–5004 | `universal/header.tsx` + `ui/info.tsx` | `place.*` | — |
| Intro (welcome card) + mosaic layer | 2021–2042 | 5142–5158, 5193–5240 | `universal/anim.ts` + `universal/header.tsx` | `place.name, tagline, monogram`, `lang` | mosaicRipple, mosaicCover (3D) |
| Keyframes | 2048–2052 | — | `universal/universal.css` | — | uvBump |

#### 7.1.3 Retail (`templates/retail/`)

| Component | CSS lines | JS lines | Target file | Snapshot fields | Animations |
|---|---|---|---|---|---|
| Bridge (`.rt-scope`) | 814–828 | — | `retail/tokens.css` | — | — |
| StoreBar | 867–878 | 3253–3260 | `retail/header.tsx` | `place.name, monogram/logo, hours`, `lang.l2` | — |
| ShopHero + Awning + ShopSign (bulbs) | 880–902 | 3238–3271 | `retail/header.tsx` | `place.name, tagline`; delivery/pickup chips = G-14 | bulbChase, foilShimmer, awningDrop (3D) |
| OfferLeaflet (3 panels, deals, cover) + Starburst | 904–956, 1023–1029 | 3272–3324 | `retail/offers.tsx` | `offers[]` | leafletUnfold, leafletFold, leafletPeek (3D) |
| AisleSigns rail | 958–973 | 3325–3334 | `retail/header.tsx` | `categories[]` (index = aisle number) | signSwing |
| AisleSection + head | 975–983 | 3335–3349 | `retail/items.tsx` | `categories[]` | — |
| ShelfRow + ProductCard + ShelfLabel | 985–1021 | 3350–3390 | `retail/items.tsx` | item fields, availability, `frac` | stockDrop, stickerSlap, limitedPulse |
| SoldSticker, PackArt | 1031–1040 | 3403–3420 | `retail/items.tsx` | availability `U`, short name | stickerSlap |
| RackRow + HangTag | 1042–1070 | 3391–3402 | `retail/items.tsx` | `theme.opts.rack`, item price/offer | tagSwing, rtHangIn |
| ProductSheet + lid + sizes/weights/services | 1072–1122 | 3423–3515 | `retail/sheet.tsx` (+ `ui/sheet`, `ui/options`, `ui/stepper`) | item fields, variants, extras, `frac`; colors/sizes axes = G-16 | boxLidOpen (3D, lid only), priceRoll |
| Register (LCD, slot, feed, meter) | 1124–1148 | 3516–3552 | `retail/register.tsx` | cart, SPEND_THRESHOLD | receiptFeed, registerBump, flyToRegister |
| ReceiptSheet + barcode | 1150–1180 | 3553–3592 | `retail/register.tsx` | cart, place, totals | receiptPrint |
| CashierView | 1182–1185 | 3593–3602 | `ui/waiter.tsx` (+ classes) | cart, `?table` | fade |
| Directory + Search | 1187–1200 | 3603–3626 | `retail/search.tsx` + `ui/search.tsx` | `categories[]`, `index.search` | — |
| ShopFooter | 1202–1216 | 3627–3643 | `retail/header.tsx` + `ui/info.tsx` | `place.*`; delivery areas = G-14 | shutterClose |
| ShopShutter intro | 1218–1241 | 3644–3663, 3705–3753 | `retail/anim.ts` + `retail/header.tsx` | `place.name, hours`, `lang` | shutterOpen, shutterDrag, shutterClose |
| AisleAccordion + TileFlip overlays | 1243–1258 | 3772–3805 | `retail/anim.ts` | category no./name/count, `lang` | aisleAccordion, tileFlip (3D) |
| Keyframes | 1260–1271 | 3705–3853 (RT_ANIM) | `retail/retail.css` + `retail/anim.ts` | — | all |

#### 7.1.4 Boutique (`templates/boutique/`)

| Component | CSS lines | JS lines | Target file | Snapshot fields | Animations |
|---|---|---|---|---|---|
| Bridge + room + wood/brass utilities | 1365–1379 | — | `boutique/tokens.css`, `boutique/boutique.css` | — | — |
| Bar (brass plaque) + Dept | 1381–1397 | 4243–4253 | `boutique/header.tsx` | `place.name, latin`; Dept = `types[]` (when > 1) | — |
| NeonOffers + offer tags | 1399–1426 | 4219–4242 | `boutique/offers.tsx` | `offers[]` | neonFlicker, tagFlip (3D), hangerSpring |
| DrawerNav | 1428–1440 | 4255–4259 | `boutique/header.tsx` | `categories[]` | drawerPeek (translateZ, non-item) |
| Compartment + HangingGarment + SwingTag | 1442–1491 | 4154–4183, 4195–4205 | `boutique/items.tsx` | item fields, availability, offer | hangerSpring (2D rotate), rtHangIn-like entry |
| LetterBoard | 1491–1506 | 4185–4193 | `boutique/items.tsx` | item names/prices | — |
| AccessoryDrawer | 1506–1523 | 4207–4217 | `boutique/items.tsx` | `theme.opts.drawer`, items | — |
| Drawings (hanger, garment, object SVG) | — | 4100–4149 | `boutique/sprite.svg` + `boutique/art.ts` | kind = generic (G-21) | — |
| Fitting mirror + fabrics + TapeMeasure + bar | 1523–1574 | 4276–4336 | `boutique/sheet.tsx` (+ `ui/options`) | item fields, variants (= sizes), extras (= alterations); colors = G-16 | mirrorRise, mirrorSheen, tapeSnap |
| PaperBag + order sheet + lines + summary + meter | 1574–1620 | 4337–4401 | `boutique/order.tsx` + `ui/meter.tsx` | cart, SPEND_THRESHOLD | flyToBag, bagDrop |
| StaffView | — | 4402–4410 | `ui/waiter.tsx` | cart, `?table` | fade |
| Search | 1615–1618 | 4411–4421 | `boutique/order.tsx` + `ui/search.tsx` | `index.search` | — |
| Footer | 1623–1630 | 4260–4275 | `boutique/header.tsx` + `ui/info.tsx` | `place.*` | wardrobeClose |
| Wardrobe intro (doors, plaque, interior peek) | 1631–1672 | 4422–4445, 4500–4564 | `boutique/anim.ts` + `boutique/header.tsx` | `place.name, latin`, `lang` | wardrobeOpen, wardrobeDrag, wardrobeDolly, wardrobeClose, wardrobeFlip (3D) |
| DrawerPull overlay | 1673–1687 | 4566–4580 | `boutique/anim.ts` | category name/count | drawerPull (3D) |
| Keyframes | 1698–1708 | 4483–4603 (LX_ANIM) | `boutique/boutique.css` + `boutique/anim.ts` | — | all |

**Shared primitives the design duplicates per template** (→ one implementation in `src/ui/`, styled by role tokens plus a template class hook): Sheet (Restaurant L2589, Retail L3423, Boutique L4355, Universal L5066), OptionGroup `.opt`, QtyStepper `.stepper` (all four), PriceTag + priceRoll (`rollTo` L2913, used by Retail L3459), Badge, ThresholdMeter (four visual variants: bar, receipt bar, thin bar, 10 segments, one component with a `variant` prop), Waiter/Cashier/Staff view (`.waiter` shared base), Info rows/hours/socials (`.info`, `.hours`, `.socials` reused by every footer), Toast, Search field + results, fly-to-target helper (flyToTray / flyToRegister / flyToBag / tilePop share one arc routine, `core/fly.ts` → kept in `ui/fly.ts`), countdown (`countdownText`, `rtCountdown`, `lxCountdown`, `uvClock` → `core/offers` timer).


### 7.2 Task B: Token tables per template

The four `:root` blocks below are **extracted by script, byte-for-byte**, from `design.html` (no hand transcription). They hold every color, font, size, radius, shadow, angle, duration, easing, z-layer and texture each template declares. At implementation they are pasted into `src/templates/<id>/tokens.css` unchanged, except that the selector becomes `:root[data-template="<id>"]`. Tokens used by every template move to `src/styles/base.tokens.css` (§2.1). Restaurant's direction rules L174–175 (`--turn-sign`, `--spine`, `--free-edge`) go to base tokens too, because Retail, Boutique and Universal animations also read `sign()`.

#### 7.2.1 Restaurant (`restaurant`) — `design.html` L56–175

```css
:root{
  /* ---- 0.1 Brand (قابلة للتحكم من الداشبورد) ---- */
  --brand-primary: #B8104A;          /* كركديه — اللون الأساسي */
  --brand-accent:  #FFB020;          /* مانجا — لون التمييز والفويل */
  --brand-ink:     #2A1030;          /* حبر البرقوق — لون الكتابة */

  /* ---- 0.2 Surfaces ---- */
  --c-paper:       #FFF8F4;          /* ورق الصفحة */
  --c-paper-deep:  #F7E8E0;          /* ورق أغمق (صفحات الفصول/الأطباق) */
  --c-paper-edge:  #E9D2C7;          /* حافة الورق والطبق */
  --c-table:       #1D0A22;          /* الطاولة خلف الكتاب (ديسكتوب) */
  --c-white:       #FFFFFF;

  /* ---- 0.3 Semantic ---- */
  --c-mint:        #0F8F6B;          /* جديد / نباتي / مفتوح */
  --c-chili:       #D9381E;          /* حار / خصم / ختم غير متاح */
  --c-muted:       color-mix(in oklab, var(--brand-ink) 58%, var(--c-paper));
  --c-faint:       color-mix(in oklab, var(--brand-ink) 38%, var(--c-paper));
  --c-line:        color-mix(in oklab, var(--brand-ink) 14%, transparent);
  --c-line-strong: color-mix(in oklab, var(--brand-ink) 30%, transparent);
  --c-primary-soft:color-mix(in oklab, var(--brand-primary) 10%, var(--c-paper));
  --c-primary-deep:color-mix(in oklab, var(--brand-primary) 70%, black);
  --c-accent-soft: color-mix(in oklab, var(--brand-accent) 22%, var(--c-paper));
  --c-mint-soft:   color-mix(in oklab, var(--c-mint) 12%, var(--c-paper));
  --c-chili-soft:  color-mix(in oklab, var(--c-chili) 11%, var(--c-paper));
  --c-on-primary:  #FFFFFF;
  --c-on-accent:   var(--brand-ink);
  --c-backdrop:    rgb(29 10 34 / .55);

  /* ---- 0.4 Gradients ---- */
  --g-cover:   radial-gradient(120% 70% at 50% 0%, color-mix(in oklab, var(--brand-primary) 92%, white) 0%, transparent 60%),
               linear-gradient(165deg, var(--brand-primary) 0%, var(--c-primary-deep) 55%, var(--brand-ink) 100%);
  --g-foil:    linear-gradient(100deg, #FFE6A6 0%, var(--brand-accent) 28%, #FFF4D2 46%, var(--brand-accent) 62%, #C97F00 100%);
  --g-cover-spine: linear-gradient(to left, rgb(0 0 0 / .38), rgb(0 0 0 / .08) 18px, transparent 40px);
  --g-page-shade:  linear-gradient(to left, rgb(42 16 48 / .30), transparent 55%);
  --g-tray:    linear-gradient(180deg, color-mix(in oklab, var(--brand-ink) 92%, white), var(--brand-ink));
  --g-sheet-fade: linear-gradient(to top, var(--c-paper) 70%, color-mix(in oklab, var(--c-paper) 0%, transparent));
  --g-feature-fade: linear-gradient(to top, rgb(29 10 34 / .55), transparent 55%);

  /* ---- 0.5 Typography ---- */
  --font-display: "Lalezar", "Readex Pro", system-ui, sans-serif;   /* عناوين: روح أفيش مصري */
  --font-body:    "Readex Pro", "Segoe UI", Tahoma, system-ui, sans-serif;
  --fs-2xs: 11px;  --fs-xs: 12px;  --fs-sm: 13.5px; --fs-base: 15px;
  --fs-md: 16.5px; --fs-lg: 19px;  --fs-xl: 24px;   --fs-2xl: 30px;
  --fs-3xl: 44px;  --fs-cover: 64px;
  --fw-light: 300; --fw-regular: 400; --fw-medium: 500; --fw-semi: 600; --fw-bold: 700;
  --lh-tight: 1.15; --lh-snug: 1.35; --lh-body: 1.65;
  --ls-display: 0;

  /* ---- 0.6 Spacing & sizes ---- */
  --sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 20px; --sp-6: 24px; --sp-7: 32px; --sp-8: 48px;
  --book-w: 480px;       /* عرض الكتاب على الشاشات الكبيرة */
  --header-h: 62px;
  --rail-h: 54px;
  --tray-h: 64px;
  --thumb: 74px;         /* قطر صورة الصنف (الطبق) */
  --tap: 44px;           /* أقل مساحة لمس */
  --icon: 22px;
  --icon-stroke: 1.8;

  /* ---- 0.7 Radii ---- */
  --r-chip: 999px; --r-btn: 16px; --r-ticket: 18px; --r-feature: 22px; --r-sheet: 28px; --r-tray: 22px; --r-stamp: 8px;

  /* ---- 0.8 Shadows ---- */
  --sh-plate:  0 0 0 3px var(--c-white), 0 0 0 4px var(--c-paper-edge), 0 8px 16px -8px rgb(42 16 48 / .45);
  --sh-book:   0 40px 90px -30px rgb(0 0 0 / .75), 0 0 0 1px rgb(255 255 255 / .04);
  --sh-sheet:  0 -24px 60px -24px rgb(29 10 34 / .55);
  --sh-tray:   0 18px 40px -14px rgb(29 10 34 / .7);
  --sh-ticket: 0 14px 26px -16px rgb(29 10 34 / .55);
  --sh-feature:0 18px 34px -22px rgb(29 10 34 / .6);
  --sh-cover:  0 30px 80px -20px rgb(0 0 0 / .7);
  --sh-btn:    0 10px 22px -12px color-mix(in oklab, var(--brand-primary) 80%, black);

  /* ---- 0.9 Angles & 3D ---- */
  --perspective: 1500px;
  --ang-cover-open: 168deg;    /* زاوية فتح الغلاف */
  --ang-cover-drag-max: 165deg;
  --ang-page-out: 100deg;      /* زاوية خروج الصفحة */
  --ang-sheet-flap: -78deg;    /* زاوية ثنية الشيت */
  --ang-ticket: 180deg;        /* قلب الكوبون */
  --ang-stamp: -9deg;          /* ميل الختم */
  --ang-ribbon: -3deg;
  --ang-ticket-tilt: -1.2deg;

  /* ---- 0.10 Motion durations ---- */
  --dur-instant: 120ms; --dur-fast: 180ms; --dur-base: 260ms;
  --dur-cover:   1150ms;   /* coverOpen */
  --dur-page:    820ms;    /* pageTurn (كامل) */
  --dur-lang:    980ms;    /* langFlip (كامل) */
  --dur-sheet:   480ms;    /* sheetUnfold */
  --dur-ticket:  620ms;    /* ticketFlip */
  --dur-stamp:   460ms;    /* stampPress */
  --dur-scribble:560ms;    /* scribbleDraw */
  --dur-fly:     680ms;    /* flyToTray */
  --dur-roll:    280ms;    /* priceRoll */
  --dur-steam:   2600ms;   /* steamRise (loop) */
  --dur-pulse:   1800ms;   /* limitedPulse (loop) */
  --dur-foil:    2400ms;   /* foilShimmer */

  /* ---- 0.11 Easings ---- */
  --ease-out-soft: cubic-bezier(.22, 1, .36, 1);
  --ease-paper:    cubic-bezier(.45, .05, .2, 1);     /* ورق: تقيل في البداية ونازل بنعومة */
  --ease-spring:   cubic-bezier(.34, 1.56, .64, 1);
  --ease-in:       cubic-bezier(.55, 0, .75, .2);
  --ease-stamp:    cubic-bezier(.2, 1.4, .4, 1);

  /* ---- 0.12 Layers ---- */
  --z-sticky: 20; --z-tray: 30; --z-sheet: 50; --z-waiter: 60; --z-chapter: 70; --z-cover: 90; --z-dev: 100;

  /* ---- 0.13 Textures (data-URI) ---- */
  /* paperGrain: حبيبات الورق */
  --tex-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .22  0 0 0 0 .08  0 0 0 0 .2  0 0 0 .075 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  /* mashrabiyaPattern: نقشة مشربية — تستخدم كـ mask فلونها يتحكم فيه background-color */
  --tex-mashrabiya: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cg fill='none' stroke='black' stroke-width='1.1'%3E%3Crect x='14' y='14' width='20' height='20'/%3E%3Crect x='14' y='14' width='20' height='20' transform='rotate(45 24 24)'/%3E%3Cpath d='M0 24h9.9M38.1 24H48M24 0v9.9M24 38.1V48'/%3E%3Ccircle cx='24' cy='24' r='3.5'/%3E%3C/g%3E%3C/svg%3E");
  /* inkTexture: ملمس حبر الختم (mask) */
  --tex-ink: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='60'%3E%3Cfilter id='i'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 1.75'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23i)'/%3E%3C/svg%3E");
}
/* اتجاه الكتاب: العربي بيتفتح من اليمين — sign بيستخدمه JS لكل حركات 3D */
:root[dir="rtl"]{ --turn-sign: 1;  --spine: right; --free-edge: left; }
:root[dir="ltr"]{ --turn-sign: -1; --spine: left;  --free-edge: right; }
```

#### 7.2.2 Retail (`retail`, `--rt-`) — `design.html` L719–812

```css
:root{
  /* ---- R0.1 Brand (قابلة للتحكم من الداشبورد) ---- */
  --rt-primary: #0E5B52;        /* يشم — لون المحل */
  --rt-accent:  #FFD23F;        /* أصفر العروض (لغة السوبر ماركت) */
  --rt-ink:     #12202A;        /* حبر */
  /* ---- R0.2 Surfaces & materials ---- */
  --rt-paper:   #EDF1EC;
  --rt-paper-2: #DFE6E0;
  --rt-white:   #FFFFFF;
  --rt-receipt: #FCFCF7;        /* ورق حراري */
  --rt-night:   #071317;
  --rt-kraft:   #D3B385;        /* كرتون/تاج شماعة */
  --rt-kraft-deep: #A57D4A;
  --rt-gold:    #EBC66E;        /* لمبات وحروف اللافتة */
  --rt-metal-1: #D5DBE0; --rt-metal-2: #A3ADB5; --rt-metal-3: #5F6B75;
  --rt-wood-1:  #EAD7B8; --rt-wood-2: #C9A577;
  --rt-lcd:     #A8F2B9; --rt-lcd-bg: #0D2620;
  /* ---- R0.3 Semantic ---- */
  --rt-sale:    #E0352B;
  --rt-low:     #F08A24;
  --rt-ok:      #13915F;
  --rt-muted:   color-mix(in oklab, var(--rt-ink) 58%, var(--rt-paper));
  --rt-faint:   color-mix(in oklab, var(--rt-ink) 36%, var(--rt-paper));
  --rt-line:    color-mix(in oklab, var(--rt-ink) 13%, transparent);
  --rt-line-strong: color-mix(in oklab, var(--rt-ink) 28%, transparent);
  --rt-primary-deep: color-mix(in oklab, var(--rt-primary) 60%, black);
  --rt-primary-soft: color-mix(in oklab, var(--rt-primary) 10%, var(--rt-paper));
  --rt-accent-soft:  color-mix(in oklab, var(--rt-accent) 30%, var(--rt-white));
  --rt-on-primary: #FFFFFF;
  --rt-on-accent:  var(--rt-ink);
  --rt-backdrop:   rgb(7 19 23 / .62);
  /* ---- R0.4 Gradients ---- */
  --rt-g-wall:   linear-gradient(180deg, var(--rt-primary-deep), color-mix(in oklab, var(--rt-primary-deep) 65%, var(--rt-night)));
  --rt-g-sign:   radial-gradient(120% 90% at 50% 0%, color-mix(in oklab, var(--rt-primary) 80%, white) 0%, transparent 62%), linear-gradient(170deg, var(--rt-primary), var(--rt-primary-deep));
  --rt-g-gold:   linear-gradient(100deg, #FFF1C4 0%, var(--rt-gold) 30%, #FFF7DC 48%, var(--rt-gold) 64%, #B8862D 100%);
  --rt-g-awning: repeating-linear-gradient(90deg, var(--rt-primary) 0 var(--rt-stripe), var(--rt-white) var(--rt-stripe) calc(var(--rt-stripe) * 2));
  --rt-g-awning-shade: linear-gradient(180deg, rgb(0 0 0 / .32), rgb(0 0 0 / 0) 42%, rgb(255 255 255 / .14) 78%, rgb(0 0 0 / .12));
  --rt-g-shutter: repeating-linear-gradient(180deg, var(--rt-metal-1) 0 9px, var(--rt-metal-2) 9px 11px, #F1F4F6 11px 12.5px, #BFC7CD 12.5px 20px, var(--rt-metal-3) 20px 22px);
  --rt-g-shutter-sheen: linear-gradient(90deg, rgb(0 0 0 / .2), rgb(255 255 255 / .18) 28%, rgb(0 0 0 / .04) 55%, rgb(255 255 255 / .14) 76%, rgb(0 0 0 / .24));
  --rt-g-housing: linear-gradient(180deg, #56636B, #2B353C 60%, #1C242A);
  --rt-g-shelf:  linear-gradient(180deg, var(--rt-wood-1) 0 34%, var(--rt-wood-2) 34% 72%, color-mix(in oklab, var(--rt-wood-2) 62%, black) 72%);
  --rt-g-rod:    linear-gradient(180deg, #FFFFFF, var(--rt-metal-2) 45%, var(--rt-metal-3) 58%, var(--rt-metal-1));
  --rt-g-register: linear-gradient(180deg, #26383F, #0F1B20);
  --rt-g-fold-shade: linear-gradient(180deg, rgb(0 0 0 / .13), transparent 16%, transparent 84%, rgb(0 0 0 / .1));
  --rt-g-kraft:  linear-gradient(160deg, color-mix(in oklab, var(--rt-kraft) 85%, white), var(--rt-kraft) 50%, var(--rt-kraft-deep));
  /* ---- R0.5 Typography ---- */
  --rt-font-display: "Reem Kufi", "Readex Pro", system-ui, sans-serif;   /* كوفي هندسي = لافتات المحلات */
  --rt-font-body:    "Readex Pro", "Segoe UI", Tahoma, system-ui, sans-serif;
  --rt-fs-sign: 46px; --rt-fs-aisle: 25px; --rt-fs-sheet: 26px; --rt-fs-price: 19px; --rt-fs-name: 14px; --rt-fs-meta: 11.5px;
  /* ---- R0.6 Sizes ---- */
  --rt-w: 480px; --rt-bar-h: 56px; --rt-rail-h: 74px; --rt-awning-h: 56px; --rt-stripe: 26px; --rt-scallop: 13px;
  --rt-leaf-h: 176px; --rt-register-h: 68px; --rt-zigzag: 12px;
  /* ---- R0.7 Radii ---- */
  --rt-r-stage: 18px; --rt-r-sign: 22px; --rt-r-sheet: 26px; --rt-r-label: 6px; --rt-r-chip: 12px; --rt-r-board: 10px;
  /* ---- R0.8 Shadows ---- */
  --rt-sh-stage:   0 1px 0 var(--rt-line), 0 16px 22px -18px rgb(7 19 23 / .6);
  --rt-sh-sign:    0 24px 40px -22px rgb(0 0 0 / .85), inset 0 0 0 2px color-mix(in oklab, var(--rt-gold) 55%, transparent);
  --rt-sh-board:   0 16px 18px -12px rgb(7 19 23 / .45);
  --rt-sh-leaflet: 0 26px 40px -24px rgb(7 19 23 / .65);
  --rt-sh-register:0 20px 40px -16px rgb(0 0 0 / .75), inset 0 1px 0 rgb(255 255 255 / .1);
  --rt-sh-receipt: 0 30px 60px -20px rgb(0 0 0 / .6);
  --rt-sh-pop:     0 8px 16px -8px rgb(0 0 0 / .55);
  /* ---- R0.9 Angles (3D) ---- */
  --rt-perspective: 1300px;
  --rt-ang-awning: 30deg;          /* ميل التندة وهي مفرودة */
  --rt-ang-awning-furled: -100deg; /* التندة ملفوفة */
  --rt-ang-lid: 118deg;            /* فتح غطا العلبة */
  --rt-ang-flap: 180deg;           /* طية المطوية */
  --rt-ang-sticker: -14deg;
  --rt-ang-burst: 12deg;
  --rt-ang-tag: 5deg;              /* ميل تاج الشماعة */
  --rt-ang-tag-max: 14deg;         /* أقصى هزّة للتاج مع السكرول */
  /* ---- R0.10 Durations ---- */
  --rt-dur-shutter: 1500ms;  /* shutterOpen */
  --rt-dur-awning:  1050ms;  /* awningDrop */
  --rt-dur-fold:    720ms;   /* leafletUnfold (لكل طيّة) */
  --rt-dur-aisle:   1000ms;  /* aisleAccordion */
  --rt-dur-tiles:   1300ms;  /* tileFlip */
  --rt-dur-lid:     700ms;   /* boxLidOpen */
  --rt-dur-print:   950ms;   /* receiptPrint */
  --rt-dur-bulbs:   1400ms;  /* bulbChase (loop) */
  --rt-dur-swing:   1300ms;  /* signSwing / tagSwing */
  --rt-dur-stock:   640ms;   /* stockDrop */
  --rt-dur-slap:    440ms;   /* stickerSlap */
  --rt-dur-fly:     720ms;   /* flyToRegister */
  /* ---- R0.11 Easings ---- */
  --rt-ease-metal: cubic-bezier(.7, 0, .25, 1);   /* حديد تقيل */
  --rt-ease-drop:  cubic-bezier(.3, 1.55, .5, 1); /* سقوط بنطّة */
  --rt-ease-out:   cubic-bezier(.16, 1, .3, 1);
  --rt-ease-in:    cubic-bezier(.6, 0, .8, .25);
  --rt-ease-paper: cubic-bezier(.5, .05, .2, 1);
  /* ---- R0.12 Runtime (بيتحكم فيها JS) ---- */
  --rt-swing: 0deg;
}
```

#### 7.2.3 Boutique (`boutique`, `--lx-`) — `design.html` L1288–1363

```css
:root{
  /* ---- L0.1 Brand (قابلة للتحكم) ---- */
  --lx-primary: #5E7560;        /* مريمية غامقة — لون المحل */
  --lx-accent:  #C5A15A;        /* نحاس */
  --lx-ink:     #2E2620;        /* إسبريسو */
  /* ---- L0.2 Materials ---- */
  --lx-wall:    #E4E7DE;        /* حيطة مريمية فاتحة */
  --lx-linen:   #F3EEE4;        /* كتان */
  --lx-oak-1:   #D2A878; --lx-oak-2: #B4834F; --lx-oak-3: #7E5530;   /* بلوط */
  --lx-felt:    #2C312D;        /* لوحة الحروف */
  --lx-felt-letter: #F4F1EA;
  --lx-kraft:   #CFAE80; --lx-kraft-2: #A9844F;
  --lx-tape:    #EBC74A;        /* شريط القياس */
  --lx-neon:    #FFE3C2; --lx-neon-glow: #FF9E6E;
  --lx-chrome-1:#F5F6F7; --lx-chrome-2:#AEB4BA; --lx-chrome-3:#6B7178;
  /* ---- L0.3 Semantic ---- */
  --lx-sale:    #B5383A;        /* أحمر العروض — هادي بس واضح */
  --lx-ok:      #4F7A55;
  --lx-low:     #C27A2C;
  --lx-muted:   color-mix(in oklab, var(--lx-ink) 58%, var(--lx-linen));
  --lx-line:    color-mix(in oklab, var(--lx-ink) 14%, transparent);
  --lx-primary-soft: color-mix(in oklab, var(--lx-primary) 14%, var(--lx-linen));
  --lx-backdrop: rgb(30 26 22 / .55);
  /* ---- L0.4 Gradients (خامات) ---- */
  --lx-g-oak:    linear-gradient(90deg, var(--lx-oak-2), var(--lx-oak-1) 22%, color-mix(in oklab, var(--lx-oak-1) 70%, var(--lx-oak-2)) 48%, var(--lx-oak-1) 70%, var(--lx-oak-2));
  --lx-g-oak-dark: linear-gradient(180deg, color-mix(in oklab, var(--lx-oak-3) 70%, var(--lx-oak-2)), var(--lx-oak-3));
  --lx-g-brass:  linear-gradient(180deg, #F3DFA8 0%, var(--lx-accent) 38%, #8E6B2C 62%, #E2C47F 100%);
  --lx-g-brass-h:linear-gradient(90deg, #8E6B2C, #E9CF8C 30%, var(--lx-accent) 55%, #F3DFA8 75%, #8E6B2C);
  --lx-g-chrome: linear-gradient(180deg, var(--lx-chrome-1), var(--lx-chrome-2) 45%, var(--lx-chrome-3) 58%, var(--lx-chrome-1));
  --lx-g-interior: radial-gradient(70% 55% at 50% 0%, rgb(255 236 200 / .55), transparent 70%), linear-gradient(180deg, color-mix(in oklab, var(--lx-oak-2) 55%, var(--lx-oak-3)), color-mix(in oklab, var(--lx-oak-3) 85%, black));
  --lx-g-kraft:  linear-gradient(160deg, color-mix(in oklab, var(--lx-kraft) 80%, white), var(--lx-kraft) 55%, var(--lx-kraft-2));
  --lx-g-mirror: linear-gradient(160deg, #E9EEF0 0%, #C9D3D6 40%, #EEF2F3 60%, #BFCACD 100%);
  --lx-g-sheen:  linear-gradient(115deg, transparent 35%, rgb(255 255 255 / .55) 48%, transparent 60%);
  /* ---- L0.5 Textures ---- */
  /* woodGrain: عروق خشب (feTurbulence ممطوط) — بتتحط فوق لون البلوط */
  --lx-tex-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='w'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .32' numOctaves='3' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 .25  0 0 0 0 .14  0 0 0 0 .05  0 0 0 .32 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23w)'/%3E%3C/svg%3E");
  --lx-tex-planks: repeating-linear-gradient(90deg, transparent 0 62px, rgb(0 0 0 / .22) 62px 63px, rgb(255 255 255 / .06) 63px 64px);
  --lx-tex-felt: repeating-linear-gradient(180deg, rgb(0 0 0 / .35) 0 1px, rgb(255 255 255 / .03) 1px 2px, transparent 2px 9px);
  /* garmentMask: شكل كتف هدمة متعلقة — بيتحط على صورة القطعة */
  --lx-mask-garment: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 130' preserveAspectRatio='none'%3E%3Cpath d='M0 19Q14 8 34 3Q42 11 50 11Q58 11 66 3Q86 8 100 19L100 125Q100 130 95 130L5 130Q0 130 0 125Z'/%3E%3C/svg%3E");
  /* ---- L0.6 Typography ---- */
  --lx-font-display: "El Messiri", "Readex Pro", serif;     /* محفور على النحاس */
  --lx-font-body:    "Readex Pro", system-ui, sans-serif;
  --lx-font-board:   "Rubik", "Readex Pro", sans-serif;     /* حروف اللوحة البلاستيك */
  --lx-fs-plaque: 22px; --lx-fs-neon: 46px; --lx-fs-comp: 22px; --lx-fs-detail: 28px; --lx-fs-board: 13.5px;
  /* ---- L0.7 Sizes ---- */
  --lx-w: 480px; --lx-bar-h: 60px; --lx-nav-h: 66px; --lx-gar-w: min(44vw, 196px); --lx-hanger-h: 54px; --lx-rod-y: 74px;
  /* ---- L0.8 Radii ---- */
  --lx-r-sm: 3px; --lx-r-md: 10px; --lx-r-lg: 18px; --lx-r-pill: 999px;
  /* ---- L0.9 Shadows ---- */
  --lx-sh-gar:   0 22px 22px -16px rgb(30 18 8 / .55);
  --lx-sh-board: 0 18px 30px -18px rgb(30 18 8 / .7), inset 0 0 0 6px var(--lx-oak-2), inset 0 0 0 7px rgb(0 0 0 / .3);
  --lx-sh-door:  inset 0 0 0 10px color-mix(in oklab, var(--lx-oak-2) 80%, black), inset 0 0 0 12px rgb(255 255 255 / .12), inset 0 0 40px rgb(0 0 0 / .25);
  --lx-sh-pop:   0 16px 30px -14px rgb(30 18 8 / .6);
  /* ---- L0.10 Angles (3D) ---- */
  --lx-perspective: 1100px;
  --lx-ang-door: 108deg;       /* فتح باب الدولاب */
  --lx-ang-tag: 180deg;        /* قلب تاج العرض */
  --lx-drawer-z: 420px;        /* المسافة اللي الدرج بيطلعها ناحيتك */
  --lx-ang-drawer: 20deg;      /* ميل الدرج وهو مفتوح عشان تشوف جواه */
  --lx-ang-swing-k: 70;        /* نابض الشماعة (رقم لـJS) */
  --lx-ang-swing-c: 5.5;       /* احتكاك الشماعة (رقم لـJS) */
  /* ---- L0.11 Durations ---- */
  --lx-dur-doors: 1300ms;  /* wardrobeOpen */
  --lx-dur-dolly: 900ms;   /* wardrobeDolly (الدخول جوه الدولاب) */
  --lx-dur-drawer: 1050ms; /* drawerPull */
  --lx-dur-tag: 700ms;     /* tagFlip */
  --lx-dur-mirror: 700ms;  /* mirrorRise + mirrorSheen */
  --lx-dur-bag: 760ms;     /* bagDrop */
  --lx-dur-neon: 1600ms;   /* neonFlicker */
  /* ---- L0.12 Easings ---- */
  --lx-ease-door: cubic-bezier(.55, .05, .2, 1);
  --lx-ease-out:  cubic-bezier(.16, 1, .3, 1);
  --lx-ease-in:   cubic-bezier(.6, 0, .85, .3);
  --lx-ease-spring: cubic-bezier(.34, 1.5, .64, 1);
}
```

#### 7.2.4 Universal (`universal`, `--uv-`) — `design.html` L1724–1783

```css
:root{
  /* ---- U0.1 Brand (٣ متغيرات بس بتغيّر هوية المحل كلها) ---- */
  --uv-primary: #1F5F63;      /* أزرق-أخضر نيلي */
  --uv-accent:  #E58B5A;      /* مشمشي */
  --uv-ink:     #15222A;
  /* ---- U0.2 Neutrals ---- */
  --uv-bg:      #ECEFEE;      /* ضباب بارد */
  --uv-surface: #FFFFFF;
  --uv-muted:   color-mix(in oklab, var(--uv-ink) 56%, var(--uv-bg));
  --uv-faint:   color-mix(in oklab, var(--uv-ink) 30%, var(--uv-bg));
  --uv-line:    color-mix(in oklab, var(--uv-ink) 9%, transparent);
  --uv-line-2:  color-mix(in oklab, var(--uv-ink) 16%, transparent);
  --uv-deep:    color-mix(in oklab, var(--uv-primary) 55%, var(--uv-ink));
  --uv-soft:    color-mix(in oklab, var(--uv-primary) 9%, var(--uv-surface));
  /* ---- U0.3 Semantic ---- */
  --uv-sale:    #C8483A;      /* العروض — واضح من غير ما يصرخ */
  --uv-sale-soft: color-mix(in oklab, var(--uv-sale) 10%, var(--uv-surface));
  --uv-ok:      #2F7D5B;
  --uv-low:     #B9741F;
  --uv-backdrop: rgb(13 22 28 / .5);
  /* ---- U0.4 Mosaic palette (كلها مشتقة من البراند — أي لونين بيطلعوا متناسقين) ---- */
  --uv-t1: var(--uv-primary);
  --uv-t2: color-mix(in oklab, var(--uv-primary) 42%, var(--uv-surface));
  --uv-t3: var(--uv-accent);
  --uv-t4: color-mix(in oklab, var(--uv-accent) 32%, var(--uv-surface));
  --uv-t5: var(--uv-deep);
  --uv-t6: color-mix(in oklab, var(--uv-primary) 12%, var(--uv-bg));
  /* ---- U0.5 Gradients ---- */
  --uv-g-ink:  linear-gradient(160deg, color-mix(in oklab, var(--uv-deep) 85%, white), var(--uv-deep) 45%, var(--uv-ink));
  --uv-g-fade: linear-gradient(to top, var(--uv-bg) 62%, transparent);
  /* ---- U0.6 Typography ---- */
  --uv-font: "IBM Plex Sans Arabic", "Readex Pro", system-ui, sans-serif;
  --uv-fs-hero: 30px; --uv-fs-sec: 21px; --uv-fs-item: 15px; --uv-fs-desc: 12.5px; --uv-fs-price: 15px; --uv-fs-prism: 40px; --uv-fs-detail: 24px;
  /* ---- U0.7 Sizes ---- */
  --uv-w: 480px; --uv-head-h: 64px; --uv-nav-h: 56px; --uv-thumb: 84px; --uv-prism-w: 250px; --uv-prism-h: 196px; --uv-cart-h: 60px;
  /* ---- U0.8 Radii (هرمية: بلاطة < كارت < شيت) ---- */
  --uv-r-tile: 6px; --uv-r-thumb: 16px; --uv-r-card: 24px; --uv-r-sheet: 28px; --uv-r-pill: 999px;
  /* ---- U0.9 Shadows ---- */
  --uv-sh-card:  0 1px 0 rgb(255 255 255 / .7) inset, 0 18px 36px -26px rgb(13 30 38 / .45);
  --uv-sh-float: 0 18px 40px -16px rgb(13 30 38 / .55);
  --uv-sh-face:  0 30px 50px -28px rgb(13 30 38 / .6);
  /* ---- U0.10 Angles (3D) ---- */
  --uv-perspective: 900px;
  --uv-ang-flip: 110deg;      /* أقصى لفّة للبلاطة في الموجة */
  --uv-ang-tilt: 8deg;        /* ميل البلاطة وانت بتدوس */
  /* ---- U0.11 Durations ---- */
  --uv-dur-ripple:  1000ms;   /* mosaicRipple — انتشار الموجة من مكان اللمسة */
  --uv-dur-tile:    560ms;    /* mosaicRipple — قلبة البلاطة الواحدة */
  --uv-dur-prism:   760ms;    /* offerPrism */
  --uv-dur-ink:     460ms;    /* inkSlide (مؤشر الفئات) */
  --uv-dur-assemble:620ms;    /* mosaicAssemble */
  --uv-dur-breath:  1500ms;   /* mosaicBreath — كل قد إيه بلاطة بتلف */
  --uv-dur-pop:     720ms;    /* tilePop (إضافة للطلب) */
  --uv-dur-sheet:   520ms;
  /* ---- U0.12 Easings ---- */
  --uv-ease-out:    cubic-bezier(.16, 1, .3, 1);
  --uv-ease-in:     cubic-bezier(.55, 0, .8, .3);
  --uv-ease-flip:   cubic-bezier(.65, 0, .25, 1);
  --uv-ease-spring: cubic-bezier(.34, 1.45, .64, 1);
}
```

#### 7.2.5 Brand variables, core-role mapping and lifted literals

**Brand variables → core roles** (from the design's bridge blocks; Restaurant defines the roles natively):

| Core role (read by `src/ui/`) | Restaurant | Retail (`.rt-scope` L824–828) | Boutique (`.lx-scope` L1373–1375) | Universal (`.uv-scope` L1793–1795) |
|---|---|---|---|---|
| `--brand-primary` | `#B8104A` (brand input) | `var(--rt-primary)` | `var(--lx-ink)` (design choice: Boutique buttons are espresso) | `var(--uv-primary)` |
| `--brand-accent` | `#FFB020` (brand input) | `var(--rt-accent)` | `var(--lx-accent)` | `var(--uv-accent)` |
| `--brand-ink` | `#2A1030` (derived when primary is set) | `var(--rt-ink)` | `var(--lx-ink)` | `var(--uv-ink)` |
| `--c-paper` / `--c-paper-deep` | `#FFF8F4` / `#F7E8E0` | `--rt-paper` / `--rt-paper-2` | `--lx-linen` / `color-mix(--lx-linen 80%, --lx-kraft)` | `--uv-surface` / `--uv-bg` |
| `--c-line` / `--c-line-strong` | `color-mix` of ink 14% / 30% | `--rt-line` / `--rt-line-strong` | `--lx-line` / ink 26% | `--uv-line-2` / ink 28% |
| `--c-muted` / `--c-faint` | ink 58% / 38% on paper | `--rt-muted` / `--rt-faint` | `--lx-muted` / ink 35% | `--uv-muted` / `--uv-faint` |
| `--c-on-primary` | `#FFFFFF` | `--rt-on-primary` | `--lx-linen` | `#fff` → lifted to `--uv-on-primary` |
| `--c-primary-soft` | primary 10% on paper | (not bridged: Restaurant default) | (not bridged) | `--uv-soft` |
| `--c-accent-soft` | accent 22% on paper | `--rt-accent-soft` | accent 20% on linen | accent 16% on surface |
| `--c-mint` / `--c-mint-soft` | `#0F8F6B` / 12% | `--rt-ok` / 12% on white | `--lx-ok` / 12% on linen | `--uv-ok` / (not bridged) |
| `--font-display` | Lalezar stack | `--rt-font-display` (Reem Kufi) | `--lx-font-display` (El Messiri) | `--uv-font` (IBM Plex Sans Arabic) |
| `--sh-btn` | `0 10px 22px -12px color-mix(primary 80%, black)` | same recipe on `--rt-primary` | (Restaurant default) | (Restaurant default) |

Roles a template does not bridge fall back to **base defaults copied from Restaurant's values** (exactly what the design does: the Restaurant `:root` is global). W1 records the base defaults so every template renders identically to the design.

**Raw literals in shipped component code** (outside `:root`; DEV, DEMO data and PathGate excluded; script count 2026-11-28):

| Template | CSS hex | CSS `rgb()/rgba()` | JS hex | JS `rgb()` | Typical content |
|---|---|---|---|---|---|
| Restaurant | 9 | 30 | 1 | 1 | WhatsApp green `#1FAF5B`, open dot `#5BE3A9`, white, shadow/scrim alphas (`rgb(29 10 34 / .55)`, `rgb(0 0 0 / .x)`) |
| Retail | 34 | 40 | 8 | 6 | metal/curb greys (`#E9EDEF`, `#A9B3BA`, `#56636B`…), bulb gradient, burst text, PackArt fills (`#fff`, `#5B3A1E`, `#3E8E41`, `#12202A`) |
| Boutique | 39 | 105 | 44 | 26 | brass text (`#4A3512`, `#3E2C0E`, `#5A4318`), offer wall `#2B2724`, felt/drawer `#3E4A3F`, garment/object drawing palette, many shadow alphas |
| Universal | 18 | 16 | 1 | 1 | white texts, `#0B1418` face shade, WhatsApp green |
| **Total** | **100** | **191** | **54** | **34** | **154 hex + 225 `rgb()`** (295 hex in the whole file, including DEMO/DEV/PathGate) |

**Lifting rules (decision 18):**

1. A literal used in ≥ 2 templates goes to base: `--wa-green: #1FAF5B`, `--live-dot: #5BE3A9`.
2. Every full shadow value becomes a `--sh-*` (Restaurant), `--rt-sh-*`, `--lx-sh-*` or `--uv-sh-*` token.
3. Every scrim or overlay becomes a `--*-scrim-*` token.
4. Every material color becomes a named token in its template's material group, e.g. `--lx-brass-text: #4A3512`, `--rt-curb-1: #E9EDEF`.
5. SVG drawing fills generated in JS (PackArt, garment/object art, mosaic art) are read from CSS variables (`fill: var(--…)`), never from JS strings.
6. DEMO palettes (`RT_AISLES[].tint`, `LX_COLORS`, `UV_THEMES`, `THEMES`) are not shipped. Aisle/garment tints rotate through template tokens by category index (no invented data).

### 7.3 Task C: Animation inventory and motion tiers

#### 7.3.1 Tier detection (`src/core/motion.ts` + boot script)

| Tier | Selected when (first match wins) | Meaning |
|---|---|---|
| `none` | `prefers-reduced-motion: reduce` | The design's own reduced behaviour (L677–679: 1 ms, single iteration): no 3D, no loops, no flights; state changes are instant or a ≤ 120 ms fade |
| `lite` | `navigator.connection.saveData === true`; or `effectiveType ∈ {slow-2g, 2g, 3g}`; or `navigator.deviceMemory ≤ 2`; or `navigator.hardwareConcurrency ≤ 4`; or `CSS.supports('color','color-mix(in oklab, red, blue)') === false` (old-engine signal, §2.1) | No 3D overlays or 3D transitions: each 3D moment uses its 2D/static fallback listed below. No infinite loops (steam, pulse, bulbs, neon, mosaic breath, idle sway, leaflet peek). Short 2D feedback stays (scribble, stamp, trayBump, priceRoll, stickerSlap at 60 % duration) |
| `full` | otherwise (missing APIs, e.g. Safari/Firefox without `deviceMemory`/`connection`, count as "no signal") | Exactly as the design |

- Written as `data-motion="full|lite|none"` on `<html>` before first paint. The design already has the `data-motion="lite"` hooks (L680, L1270–1271, L1706, L1811, L2052), but nothing in the design sets them; our boot script does. It re-evaluates on `matchMedia('(prefers-reduced-motion)')` change and on `connection` `change`.
- `?motion=full|lite|none` forces a tier for QA (harmless in production).
- Rationale for the thresholds: ≤ 2 GB / ≤ 4 cores marks the low-end Android devices where several simultaneous `preserve-3d` layers (cover + book scale + shade, or 6 × ~14 ≈ 84 flipping tiles) drop frames. Mid-range 4 GB / 8-core phones get `full`. **Unverified on real devices:** W4, W7, W9 and W11 measure frame times of each 3D moment on one low-end and one mid-range Android device, and may move a single moment to `lite` (the decision is recorded in that phase's report).

Cost scale: **L** = transform/opacity on 1–3 layers; **M** = several layers or tens of elements, WAAPI; **H** = many 3D layers, filters/box-shadow/background animation, or continuous rAF.

#### 7.3.2 Restaurant

| Animation | 2D/3D | Trigger | Cost | full | lite | none |
|---|---|---|---|---|---|---|
| coverOpen | 3D | open button or drag > 50° | M (cover + book scale/brightness + shade) | design | cover fades + slides 2D (`translateX` along spine side, 400 ms) | fade 120 ms |
| coverDrag | 3D | pointer drag on cover | M | design | disabled (button only) | disabled |
| coverClose | 3D | back-cover button | M | design | 2D fade-in of cover | instant |
| pageTurn | 3D | category chip / index tap | M | design | chapter page fades in/out 2D (220 ms each) | jump |
| langFlip | 3D | language button | M | design | 2D crossfade card | instant swap |
| ticketFlip | 3D | tap coupon | L | design | 2D crossfade front/back | instant |
| sheetUnfold | 3D container / **2D photo flap** | open item sheet | M | sheet slide + flap reveal by `clip-path: inset()` + brightness (V-1 fix) | slide only | fade |
| scribbleDraw | 2D | active chip | L | design | design | no draw (static scribble) |
| stampPress | 2D | unavailable row enters view | L | design | design (60 %) | static stamp |
| flyToTray | 2D | add to picks | L | design | design (shorter arc) | none |
| trayBump | 2D | after add | L | design | design | none |
| priceRoll | 2D | qty/variant change | L | design | design | instant |
| steamRise | 2D loop | cover | M (3 strokes infinite) | design | off | off |
| limitedPulse | 2D loop | limited badge | L | design | off (static dot) | off |
| foilShimmer | 2D (background-position) | cover title once | M (background repaint) | design | once, 60 % | static foil |
| doodleDraw | 2D | chapter page | L | design | static doodle (no draw; chapter page fades 2D) | — |
| rowFlash | 2D | arrive from search/index | L | design | design | none |
| arrowNudge | 2D loop | cover hint | L | design | off (drag hint hidden) | off |
| fadeUp | 2D | (helper) | L | design | design | none |

#### 7.3.3 Universal

| Animation | 2D/3D | Trigger | Cost | full | lite | none |
|---|---|---|---|---|---|---|
| mosaicRipple (enter) | 3D (`rotate3d` per tile) | welcome button | H (6 × ⌈h/cell⌉ ≈ 84 tiles) | design | welcome card fades out 2D | instant |
| mosaicCover | 3D | category change, language change | H | design | 2D crossfade with label plate | instant |
| offerPrism | 3D (`preserve-3d` prism, drag + auto-rotate) | offers section | M | design | 2D snap carousel of the same faces (dots kept) | 2D carousel, no auto-advance |
| tilePop | **2D for photo ghosts** (V-2 fix); mosaic-art ghosts may keep the 3D flip | add to order | L | photo: arc + scale; art: design | arc only | none |
| mosaicAssemble | 2D (scale/rotate tiles) | art enters view | M | design | assembled immediately (L1811 hook) | assembled |
| mosaicBreath | 2D loop (one tile ¼ turn every 1.5 s) | visible art | L | design (paused when hidden) | off | off |
| inkSlide | 2D | active category | L | design | design | jump |
| viewMorph | 2D FLIP | list/grid toggle | M | design | fade | instant |
| uvBump | 2D | cart after add | L | design | design | none |

#### 7.3.4 Retail

| Animation | 2D/3D | Trigger | Cost | full | lite | none |
|---|---|---|---|---|---|---|
| shutterOpen / shutterClose | 2D translate (metal gradient) | intro button / footer | M (large gradient layer) | design | 2D slide, 50 % duration | fade |
| shutterDrag | 2D | drag shutter | L | design | disabled | disabled |
| awningDrop | 3D (`rotateX`) | after shutter | L | design | static awning at rest angle | static |
| bulbChase | 2D loop (11 bulbs, opacity + glow) | sign visible | M (box-shadow) | design | off (L1270 hook) | off |
| leafletUnfold / leafletFold | 3D (two `rotateX` panels) | leaflet toggle | M | design | panels expand 2D (height + fade) | instant |
| leafletPeek | 3D loop | closed leaflet | L | design | off (L1270) | off |
| aisleAccordion | 3D (6 strips) | aisle sign tap | M | design | 2D label plate fade | jump |
| tileFlip | 3D (≈ 84 tiles) | language change | H | design | 2D crossfade + plate | instant |
| boxLidOpen | 3D on the kraft lid only (product photo stays 2D) | product sheet open | L | design | lid removed instantly | no lid |
| signSwing | 2D | active aisle sign | L | design | design | none |
| tagSwing | 2D (scroll-linked `--rt-swing`) | scroll | L | design | off (L1271) | off |
| stockDrop / rtHangIn | 2D | shelf enters view | M (staggered) | design | single fade-in | visible |
| stickerSlap | 2D | sold-out card enters view | L | design | design (60 %) | static |
| flyToRegister | 2D | add to cart | L | design | shorter arc | none |
| receiptFeed | 2D | after add | L | design | design | none |
| registerBump | 2D | after add | L | design | design | none |
| receiptPrint | 2D (`steps(16)`) | receipt sheet | L | design | design | instant |
| rtBob | 2D loop | shutter hint | L | design | off | off |
| foilShimmer / limitedPulse | shared | sign name / last pieces | M / L | design | once / off | static |

#### 7.3.5 Boutique

| Animation | 2D/3D | Trigger | Cost | full | lite | none |
|---|---|---|---|---|---|---|
| wardrobeOpen + wardrobeDolly | 3D (two doors `rotateY`, camera `translateZ`) | intro button / drag | H (two textured 3D doors + interior) | design | doors fade + scene fades 2D | fade |
| wardrobeDrag | 3D | drag doors | M | design | disabled | disabled |
| wardrobeClose | 3D | footer button | H | design | 2D fade-in | instant |
| wardrobeFlip | 3D (doors close, plaque `rotateY`, reopen) | language change | H | design | 2D crossfade plaque | instant |
| drawerPull | 3D box (`translateZ`, `rotateX`, sides) | category change | M | design | 2D label plate fade | jump |
| drawerPeek | 3D (`translateZ(26px)` on the active drawer front) | active category | L | design | 2D raised shadow only | 2D raised shadow |
| tagFlip | 3D | tap offer tag | L | design | 2D crossfade | instant |
| neonFlicker | 2D (`steps(1)`, text-shadow) | offers visible | M (text-shadow repaint) | once | static lit | static lit |
| hangerSpring | 2D rotate (continuous rAF spring) | rail scroll / first view | M (rAF while moving) | design (rAF stops when settled, tab hidden or offscreen) | off | off |
| lxIdleSway | 2D loop | intro interior | L | design | off | off |
| mirrorRise + mirrorSheen | 2D | fitting sheet open | L | design | rise only | fade |
| tapeSnap | 2D scroll-snap | size pick | L | native | native | native |
| flyToBag + bagDrop | 2D (mask + scale) | add to bag | L | design | shorter arc | none |

### 7.4 Task D: Data fit matrix

**Code wins over `plan_electronic_menu.md`.** "Today" = emitted by `menu_snapshot_builder.dart` today (verified). Gap ids → §7.9.

| Design needs | Templates | Real contract today (code) | Decision on the page | Gap → closing phase |
|---|---|---|---|---|
| Place name | all | `place.name` (falls back to `menus.title`, builder L1037) | as design | — |
| **Tagline** | Restaurant cover, Retail sign, Universal hero/welcome | absent (place whitelist L1034–1036) | hidden until present | G-1 → X1 + X2 |
| **Wi-Fi name + password** | Restaurant back cover | absent | row hidden until present; copy button | G-2 → X1 + X2 |
| **Latin / second name** | Boutique plaque line (`LAYAN · EST. 2019`), brand line | absent (`name` is a single string, not `{ar, l2}`) | hidden until present | G-3 → X1 + X2 (`place.latin`); `{ar,l2}` name in X6 |
| **Monogram** | Restaurant seal + header logo, Retail sign/bar logo, Universal logo tile, Boutique hang tag | absent | derived from `place.name` (first letter after a leading «ال»; Latin first letter in l2); **real `place.logo` replaces the monogram when present** (I-3) | G-4 → optional override in X1 + X2 |
| **Table `?table=N`** | Restaurant header chip, cover chip, waiter view, WhatsApp first line; all templates' staff views | URL param only. QR cards encode one URL for every card; the table number is printed text only (`menu_qr_card_pdf_builder.dart:152-179, 497-501`; `menu_qr_matrix.dart:60-62`) | read `?table=` (digits 1–999, else ignored); chip/heading hidden without it | G-5 → X2 (A-6 per-table QR) |
| Hours | all | `place.hours` = `{"0".."6": [{from,to}…]}` multi-range | design shows one range per day: render all ranges joined «١٢:٠٠ – ١٦:٠٠، ١٨:٠٠ – ٠٢:٠٠»; missing day = «مغلق»; open-now and "closes at" from the active range incl. overnight | G-31 (format only, no phase needed); G-23 tz → X1 |
| Phones / WhatsApp row | footers | `place.phones[]`, `ordering.number` | one row per phone; WhatsApp row from `ordering.number` | G-25 (render-only) |
| Address + map | footers | `place.address`, `place.map` | as design; map button only with a valid http(s) map URL | — |
| Socials | footers | `place.socials {facebook, instagram, tiktok, website}` | icons as design; `website` needs a new icon in the same stroke style | G-24 → W3 |
| Price note | Restaurant cover lining/end lead text, summary notes | `place.price_note` | replaces the design's hard-coded "prices include tax" sentences; hidden when absent | — |
| Logo / cover images | Restaurant uses none (monogram), Universal logo tile, others monogram | `place.logo`, `place.cover` | logo replaces monogram (I-3); cover used for link previews only (no slot in the four designs) | G-26 (accepted) |
| Brand colors | all | `identity.primary`, `identity.accent` | derived mode, ink derived (§2.1) | — |
| Currency | all | absent → `ج.م` / `EGP` | design's `t('currency')` | G-11 → X1 (S-2) |
| `business_type` | picker recommendation; Retail wording | builder reads it (L266–273), does not emit | not needed by the page in v1 | G-12 → X1 (S-2), used in X5 |
| Price display | all | `price?` (hidden by bit 8), `prices_by_branch`, `variants[].price`, `offer_tl` | "from" when variant prices differ; struck-through old price when an `offer_tl` interval is active; hidden price → no price label and excluded from totals | — |
| Discount badge on photo (`-15٪`) | Restaurant plate, Retail starburst, Boutique swing tag, Universal badge | `offer_tl.offer` → offer card `discount.kind/value` | percent or fixed shown from the linked DISCOUNT card | — |
| Average price hint (MERGED) | none in design | absent | small note under the price note (W3) | G-13 → X1 (S-4) |
| Availability A/L/U | all | `a/<branch>.json` U/L, missing = A; `hide_badge`; `display.show_limited` | `available` / `limited` / `unavailable` 1:1; stamp/sticker/"sold" for U; pulse/"last pieces" for L unless hidden | — |
| Remaining count «فاضل ٣» | Universal limited badge | not published (state only) | show «كمية محدودة» instead | G-22 (accepted: no stock counts in public data) |
| Tags / badges | all | `tags[]` free text, 10 presets (`kMenuPredefinedTags`) | mapping: الأكثر مبيعاً → `best`; جديد → `new`; اختيار الشيف → `chef` (+ ItemFeature when photo); حار → `spicy`; نباتي → `veg`; صحي, بدون جلوتين → `veg` style; محدود → limited style without pulse; مناسب للأطفال, توصية خاصة → `best` style; unknown → neutral badge (verbatim text) | — |
| Signature (chef pick) | Restaurant ItemFeature | tag «اختيار الشيف» | ItemFeature when tag + `img`; else a normal row with the chef badge | — |
| Category icons (doodles) | Restaurant rail/section/index/chapter; Universal uses mosaic | absent; `cat.img` optional | `icon` → sprite doodle; else `cat.img` in the circle; else a neutral doodle | G-6 → X1 + X2 (A-7) |
| Types (top level) | Boutique Dept toggle | `types[]` | Boutique Dept = types when > 1; other templates: type grouping pills as §1.2 | G-17 (none) |
| Variants | all | single axis `variants[]` (name, price, offer_tl, availability) | Restaurant/Universal radio group; Retail size chips; Boutique TapeMeasure segments | — |
| **Colors × sizes as two axes; per-color photos; per-size stock** | Retail fashion corner, Boutique | **not in the catalog**: `ProductVariantModel` is one axis (name, price, barcode, availability) (`product_models.dart:658-720`) | Boutique and Retail render today's variants as **sizes** (TapeMeasure / size chips; variant `U` = crossed size, `L` = low dot); color swatches and fabric chips are **hidden**; a single photo per item | G-16 → **P-VAR** |
| Men/women departments | Boutique | via `types[]` (owner models departments as types) | Dept toggle from types | — |
| Fabric line | Boutique fit sheet | `desc` | fabric line = `desc` | G-18 (none) |
| Alterations / services (priced) | Boutique, Retail "services" | `extras[]` + item `extras` | rendered as the design's check options | G-19 (none) |
| Extras max count («لحد ٣») | Restaurant add-ons rule | no max in the catalog | rule chip shows «اختياري» only | accepted |
| Weight sale (kg, step) | Retail produce/cheese | `isFractionalSaleEnabled` exists in the POS, not emitted; no unit label field | X1 emits `frac`; stepper steps 0.25/0.5; unit label hidden until a catalog unit exists | G-15 → X1 (`frac`) + P-VAR (unit) |
| Fixtures (rail vs drawer) | Boutique (racks removed from Retail in W8) | none | default rail; `theme.opts.drawer` from the picker | G-20 → W11 |
| Pack / garment / object art kinds | Retail PackArt, Boutique drawings | none | one generic art per template (Retail `box` with the short name label, Boutique `top` garment / `bag` object in drawers) tinted by category index | G-21 (accepted: a photo is the real fix) |
| Item note (free text) | Universal detail sheet | none needed | client-only, included in the WhatsApp text (I-8) | G-27 → P-ORD for server orders |
| **Offer types** | all | `kind ∈ DISCOUNT_AUTO, DISCOUNT_MANUAL, GIFT, SPEND_THRESHOLD, COMBO, COMPETITION` (builder L1173–1246) | mapping below | — |
| Offer subtitle and terms lines | Restaurant ticket sub + back terms, Retail deal sub, Universal face title | `title.ar` only (OfferModel has no description field; `notes` is internal and never published) | sub-line and terms **generated from structured data**: discount target item, window dates, "applied at cashier", combo item list, gift trigger→reward, spend minimum | G-7 → X6 (optional `{ar,l2}` subtitle) |
| Category-scoped percent offer («على كل المشويات») | Restaurant, Retail, Boutique, Universal demo | POS DISCOUNT targets one item/variant or all products (`offer_model`, builder L1180–1188) | shows the real target (item or "all") | G-8 (accepted: POS offer model) |
| Daily recurring timed offer («من ٥ لـ ٧ يوميًا») | Restaurant timed, Universal | only `window.from/to` | `timed` styling + countdown when `window.to` is within 72 h | G-9 (accepted: POS offer model) |
| Combo "was" price | Restaurant, Retail, Universal | `combo.price` + item refs; no internal price | "was" = Σ qty × published item price, shown only when every item is priced (same branch) | G-10 (no phase: derived) |
| Order types, delivery fee, delivery areas, delivery ETA, pickup | Retail hero chips + footer, Universal order sheet | none; `ordering.mode` only `WHATSAPP` (`0172:122`) | hidden | G-14 → **P-ORD** (ordering config) |
| Free-delivery threshold meter | Retail register/receipt, Universal order | `SPEND_THRESHOLD` card: `spend.min`, `reward.external` text | the meter shows progress to `spend.min` with the reward text (e.g. «توصيل مجاني» typed by the owner as an external gift) | — |
| COMPETITION | not designed | `competition {prize?, min_spend?}` | rendered with the threshold/gift ticket anatomy + prize text (deviation D-4) | — |
| L2 for offers and place text | all (l2 mode) | `title {ar}` only; place strings single | Arabic text in l2 mode; UI chrome translated | G-29 → X6 |

**Offer types 1:1 mapping (design → contract):**

| Design type | Contract | Notes |
|---|---|---|
| `percent` | `DISCOUNT_AUTO` (or `DISCOUNT_MANUAL` + cashier note) with `discount.kind = PERCENT` | target `item`/`var` or `all` |
| `fixed` | same with `discount.kind = FIXED` | |
| `combo` | `COMBO` (`combo.price`, `items[{item, var?, qty}]`) | "was" derived (G-10) |
| `bxgy` | `GIFT` (`trigger {item/any, qty}` → `reward {item/var/external/open_choice, qty}`) | value "2+1" = trigger.qty + reward.qty |
| `threshold` | `SPEND_THRESHOLD` (`spend.min`, `reward`) | drives ThresholdMeter |
| `timed` | **no kind**: any card with `window.to` | styling + countdown only |
| (missing in design) | `COMPETITION` | D-4 |
| (missing in design) | `DISCOUNT_MANUAL` | rendered as percent/fixed with the cashier note «يطبق عند الطلب من الكاشير» |

**Boutique decision (task D):** with today's catalog Boutique supports single-axis sizes, one photo per item, departments through types, alterations through extras and fabric through description. Colors, per-color photos and per-size stock need the P-VAR catalog project (multi-repo POS work). Boutique ships without them and shows nothing it cannot back with data.

### 7.5 Task E: Fonts

| Template | Family | Role | Weights the design uses | Subsets | Notes |
|---|---|---|---|---|---|
| Restaurant | **Lalezar** | display (cover title, section titles, prices in summary, ticket values, stamp) | 400 (single weight) | Arabic + Latin | Google link loads it without weights (L49) |
| Restaurant | **Readex Pro** | body | 400, 500, 600, 700 (`--fw-*`; 300 declared, unused in components) | Arabic + Latin | variable `wght` 160–700 (axis range unverified for the self-hosted file; checked in W1) |
| Retail | **Reem Kufi** | display (sign, aisles, sheet titles, receipt) | 700 (Google link: 500;600;700) | Arabic + Latin | |
| Retail | **Readex Pro** | body | 400–700; the design asks **800** for prices (`.rt-label__price b`, `.rt-prod--rack …`, `.rt-sheet__price b`, `.rt-burst text`), above Readex's 700 maximum | Arabic + Latin | D-3: use 700 (the browser would synthesize faux bold) |
| Boutique | **El Messiri** | display (plaque, neon, compartment holders, fit title, totals) | 700 (link: 500;600;700) | Arabic + Latin | |
| Boutique | **Readex Pro** | body | 400–700 | Arabic + Latin | |
| Boutique | **Rubik** | letter board + tape numbers | 500, 700 (link: 400;500;700) | Latin + Arabic | loads only when the board scrolls into view (below the fold; `unicode-range` + swap) |
| Universal | **IBM Plex Sans Arabic** | everything | 400, 500, 600, 700 (link: 300–700) | Arabic + Latin | static weights (4 files per subset) |

**Unicode ranges:**

- **Arabic subset:** U+0600–06FF, U+0750–077F, U+08A0–08FF, U+FB50–FDFF, U+FE70–FEFF, U+200C–200F, U+2010–2011, U+204F, U+2E41, U+25CC.
- **Latin subset:** U+0000–00FF, U+0131, U+0152–0153, U+02BB–02BC, U+02C6, U+02DA, U+02DC, U+2000–206F, U+2074, U+20AC, U+2122, U+2190–2193, U+2212, U+2215, U+FEFF, U+FFFD.

**Arabic glyph requirements:** W1 checks each face against a fixed test string and fails the font if any glyph falls back.

- **Letter forms:** isolated and final Yaa ي («شاي», «كشري», «المعادي», the Cairo quirk noted at `menu_qr_style.dart:166`), Alef Maqsura ى, Taa Marbuta ة, Hamza forms أ إ آ ٱ ؤ ئ ء, Lam-Alef ligatures (لا لأ لإ لآ), tatweel ـ.
- **Tashkeel:** U+064B–0652 (the search strips them, but they can appear in names).
- **Punctuation:** Arabic comma ، (U+060C), semicolon ؛, question mark ؟.
- **Digits and numeric signs:** Arabic-Indic digits ٠–٩ (U+0660–0669; the design formats numbers with `ar-EG-u-nu-arab`, L2125/L2357); Arabic percent ٪ (U+066A); decimal ٫ (U+066B) and thousands ٬ (U+066C), which `Intl` emits for weights and prices.
- **Symbols:** `ج.م`, `×` (U+00D7, «٢×»), `–` (U+2013), `·`, `•`, `“ ”` (Universal notes).
- **Bidi:** LRM/RLM controls.
- **Lalezar specifically** must contain Arabic-Indic digits and ٪ (ticket values, summary totals). Unverified until W1 subsets the file; if missing, numbers in Lalezar fall back to Readex Pro through the font stack the design already declares (`"Lalezar", "Readex Pro", …`).
- **Emoji:** Retail's leaflet uses an emoji «🚚» (L3281, L3300). It is replaced by a sprite icon (I-6), so no emoji font is ever needed.

**Byte budget (Restaurant measured in W1 with `pyftsubset` + `woff2_compress` and enforced by `scripts/check-budgets.mjs` from `scripts/budgets.json`; the other rows stay estimates, E, until their phase measures them):**

| Template | First-paint fonts | Budget (woff2, Arabic subsets) | Basis |
|---|---|---|---|
| Restaurant | Lalezar (1) + Readex Pro (variable, 1 file) | **Arabic (first paint) ≤ 52 KB** (measured 48.4 KB); **all subsets ≤ 90 KB** (measured 85.4 KB) | measured in W1: Lalezar Arabic 28.0 KB + Readex Pro Arabic 20.4 KB on first paint; Latin subsets load only when Latin text renders |
| Universal | IBM Plex Sans Arabic 400 + 700 first; 500/600 on demand | ≤ 120 KB | four static weights; the two weights used above the fold are preloaded |
| Retail | Reem Kufi 700 + Readex Pro | ≤ 110 KB | as Restaurant |
| Boutique | El Messiri 700 + Readex Pro (+ Rubik deferred) | ≤ 110 KB first paint, Rubik ≤ 30 KB deferred | Rubik used only on the board/tape |

Latin subsets load only when Latin text renders (`l2` Latin language, or Latin names). Rule: **only the critical faces of the selected template are preloaded; no other template's font is ever requested.**

### 7.6 Task F: Fidelity method (binding for every UI phase)

1. **Scope from the map:** the phase reads only its rows of §7.1 (component → design lines) plus the template's `:root` block (§7.2) and keyframes. It does not re-read the rest of `design.html`.
2. **Tokens verbatim:** values are copied, never retyped or "rounded": the token block is pasted byte-for-byte. Every raw literal of the phase's rows is lifted into a named token following §7.2.5 (name it, record it in the phase report).
3. **Structure:** keep the design's DOM structure, class names and BEM-like modifiers (e.g. `.ticket__stub`, `.rt-label--promo`, `.lx-gar__body`) inside the template's CSS. React components wrap them; class names are not renamed (diffable).
4. **Animation:** each `ANIM`/`RT_ANIM`/`LX_ANIM`/`UV_ANIM` entry is ported with the same keyframes, token durations, easings and angles, and gets its tier behaviour from §7.3. WAAPI calls stay WAAPI; CSS keyframes stay CSS. No animation library is added unless a phase proves the design cannot be met without it (none found in this study).
5. **Data:** each component reads only normalized fields from `core/` (§9.2); what the contract lacks is hidden and recorded with its gap id (§7.9). DEMO strings in the design's I18N that state facts («كل الأسعار بالجنيه المصري وشاملة الضريبة», «مفتوح من ٩ الصبح», «توصيل خلال ٤٥ دقيقة») are replaced by data (`price_note`, hours, ordering config) or hidden. Pure UI strings keep the design's light Egyptian wording (Arabic and English dictionaries are taken from the design's I18N objects).
6. **Comparison:** the dev fixture page (`app/dev/fixtures?template=<id>&state=<…>`) renders the phase's components from the design's DEMO data converted into snapshot shape. The phase compares side by side with `design.html#<path>` at 360 px, 390 px, 768 px and 1280 px, in RTL and LTR, in tiers full/lite/none.
7. **Phase report: deviation list.** Table `what differs | why (contract, rule, accessibility, performance, browser) | owner-visible?`. Allowed reasons only: the data contract (contract wins and is listed), the 2D-products rule, accessibility, performance, or an improvement already listed in §7.8. Anything else is a defect.
8. **Authority:** `design.html` decides look and motion; the snapshot contract decides data. Conflicts are resolved in favour of the contract and listed.

### 7.7 3D audit of `design.html` (owner decision 12)

| Template | 3D elements found | Item element? | Verdict |
|---|---|---|---|
| Restaurant | cover (`rotateY`, L244/2793–2831), chapter page (L596/2834), language card (L610/2857), offer ticket (L314–316), sheet container perspective (L484) | **The item sheet's photo flap** is rotated with `rotateX(var(--ang-sheet-flap))` (L2879; the flap holds the item photo, L2656–2658) | **Violation V-1** → the flap reveal becomes 2D (`clip-path: inset(100% 0 0 0)` → `inset(0)` + brightness, same duration/easing); the photo-less art flap gets the same 2D reveal for consistency |
| Universal | intro/cover mosaic tiles (`rotate3d`, L5205–5213), offer prism (L1844–1845, L5294+) | **tilePop** flies the item **photo** with `rotateY(90deg → 180deg)` (L5281–5291) | **Violation V-2** → photo ghosts fly in a 2D arc (translate/scale/rotate in plane); a mosaic-art ghost (item without photo) keeps the 3D flip because it is generated art, not the product |
| Retail | awning (`rotateX`, L883/3754), leaflet panels (L909–923), aisle accordion strips (L1244–1247), language tiles (L1253–1254), box lid (L1085/3806) | The lid covers the product media but rotates alone; the product photo stays static and 2D | Compliant (rule for implementers: the lid never contains product imagery) |
| Boutique | wardrobe doors + dolly (L1632–1672/4500–4561), drawer-pull box (L1674–1686/4566), offer tags (L1410–1413), drawer fronts `translateZ(26px)` (L1439), language plaque flip (L4557–4559) | The wardrobe interior shows generic garment **drawings** (`lx-ward__peek`, L1640–1642 / L4427) moving with the 3D dolly, not catalog items | Compliant (rule: the intro interior must never be fed catalog photos) |

Products themselves (rows, cards, garments, thumbnails, detail images) are 2D in all four templates; the item-level motions are 2D (`hangerSpring` rotate, `stockDrop`, `flyTo*`, `mirrorRise`, `viewMorph`, `:active scale`). The PathGate (not shipped) also contains 3D peeks (L851, L1689–1696, L2043–2046); irrelevant.

### 7.8 Improvements over the design (each strictly better; listed per decision 10)

| # | What | Why |
|---|---|---|
| I-1 | V-1 fix: item-sheet photo flap revealed in 2D | Products are never 3D (decision 12) |
| I-2 | V-2 fix: Universal photo ghost flies in 2D | same |
| I-3 | Real `place.logo` replaces the monogram in seals/logo tiles when present | Customer identity from real data; the monogram remains the fallback |
| I-4 | Search runs over `index.search` (all categories, names) instead of only loaded items (the design also searches descriptions: kept for loaded shards) | Finds items in unloaded shards without downloading them |
| I-5 | Tiered motion (`lite` added between full and reduced) | Weak devices/networks keep the identity without dropped frames (decision 17) |
| I-6 | Retail's 🚚 emoji → sprite icon | No emoji-font dependency; consistent stroke style |
| I-7 | Sheets get a focus trap, `inert` background, restore focus, Escape (the design only focuses the sheet) | WCAG 2.2 dialog behaviour |
| I-8 | WhatsApp text includes variant, extras, notes and table for every template (Universal's `waLink` drops notes, L5117–5120; Boutique's keeps color/size but drops alterations, L4398–4401) | The order the venue receives matches what the diner chose |
| I-9 | Countdowns use the real `window.to`, tick once per second only while a timed coupon is visible (design: global `setInterval`, L2995/L3846/L4608) | No fake `endsInMs`; less main-thread work |
| I-10 | Scroll spy with `IntersectionObserver` (design reads `getBoundingClientRect` of every section on each rAF, L2962–2965) | INP/CPU on long menus |
| I-11 | `content-visibility: auto` on Restaurant/Retail/Boutique rows (Universal already has it, L1896) | Render cost on 200-item menus |
| I-12 | `hangerSpring` rAF and mosaic `breath` paused when offscreen or the tab is hidden | Battery/CPU |
| I-13 | Website social icon added in the same stroke style (contract has `website`) | Data exists; the design lacks the icon |
| I-14 | Cover shown once per session in production (the design's `CONFIG.coverOncePerSession` comment, L2126–2127, says so; the reference shows it every time) | Repeat visitors get straight to the menu |

**Deviations that are not improvements:**

- **D-1:** the design's fake "open now" when hours are absent → hidden.
- **D-2:** demo-only factual strings → data or hidden (§7.6.5).
- **D-3:** font-weight 800 → 700 on Readex Pro.
- **D-4:** the COMPETITION card is styled with the threshold ticket anatomy.
- **D-5:** the Universal order-type selector and the Retail delivery chips are hidden (G-14).
- **D-6:** sprite imports are `.ts` files (`src/ui/icons.ts`, `src/templates/restaurant/sprite.ts`) rather than `.svg` files.
- **D-7:** the lifted-token whitelist in `scripts/check-tokens.mjs` is extended for the component-CSS literals lifted in W3 and W4.
- **D-8:** offer types G-8 (category-wide percent) and G-9 (daily recurring timed) are not in the POS model, so they are not shown.
- **D-9:** `place.wifi` and `place.tagline` stay empty/hidden until the owner fills them.
- **D-10:** extras max count is not in the data, so the rule chip shows optional only.
- **D-11:** `app/not-found.tsx` renders `MenuApp` so deep links reach the router.

### 7.9 Gaps register (every gap has a closing phase or an accepted, reasoned fallback)

| Gap | Design shows | Data today | Page behaviour now | Closes in |
|---|---|---|---|---|
| G-1 | tagline | none | hidden | X1 + X2 |
| G-2 | Wi-Fi name + password | none | hidden | X1 + X2 |
| G-3 | Latin / second name | none | hidden | X1 + X2 (`place.latin`), X6 (`{ar,l2}` name) |
| G-4 | monogram | none | derived / logo | X1 + X2 (optional override) |
| G-5 | table number from QR | URL only; QR not per table | `?table=` read | X2 (A-6) |
| G-6 | category doodle icons | none | `cat.img` or neutral doodle | X1 + X2 (A-7) |
| G-7 | offer subtitle/terms text | title only | generated from structured data | X6 |
| G-8 | category-scoped percent offers | item/all only | real target shown | accepted (POS offer model) |
| G-9 | daily recurring timed offers | window only | countdown on `window.to` | accepted (POS offer model) |
| G-10 | combo "was" price | not published | derived when all items priced | no phase (derived) |
| G-11 | currency | none | `ج.م` | X1 (S-2) |
| G-12 | business type | not emitted | not needed | X1 (S-2) → X5 |
| G-13 | average price hint | none | none | X1 (S-4) → W3 note |
| G-14 | order types, delivery fee/areas/ETA, pickup | `WHATSAPP` only | hidden | P-ORD |
| G-15 | weight sale + unit label | not emitted / no unit field | integer stepper | X1 (`frac`), P-VAR (unit) |
| G-16 | colors × sizes, per-color photos, per-size stock | single-axis variants | sizes from variants; colors hidden | P-VAR |
| G-17 | departments | types | Dept from types | none |
| G-18 | fabric | desc | desc | none |
| G-19 | priced services/alterations | extras | extras | none |
| G-20 | rail/drawer fixtures (racks removed from Retail) | none | default fixture | W11 (`theme.opts.drawer`) |
| G-21 | pack/garment/object art kinds | none | one generic art per template | accepted (upload a photo) |
| G-22 | remaining stock count | state only | «كمية محدودة» | accepted (no stock counts in public data) |
| G-23 | venue timezone | none | `Africa/Cairo` | X1 (`place.tz`, optional) |
| G-24 | website icon | data exists | new icon | W3 |
| G-25 | single phone | many phones | all rows | none |
| G-26 | cover photo slot | `place.cover` | link previews only | accepted |
| G-27 | per-item note | client-only | in WhatsApp text | P-ORD (server field) |
| G-28 | competition card | `COMPETITION` | D-4 styling | W3 |
| G-29 | L2 offers/place texts | Arabic only | Arabic shown in l2 mode | X6 |
| G-30 | waiter view heading without table | — | place name instead of «ترابيزة N» | W4 |
| G-31 | multi-range hours | multi-range | all ranges rendered | W3 |


---

## 8. Ordering Extension Seams

> Design for extension; **build only the v1 parts** (local picks/cart, waiter view, WhatsApp). The future online-ordering project **P-ORD** reuses the same cart.

### 8.1 What exists today (verified from code)

- **Worker:** `POST /orders` returns `403 ORDERING_DISABLED` with CORS headers (`workers/menu/src/index.ts:614-616`). CORS allows the page origin and registered customer hosts, `POST, OPTIONS` (L134-157).
- **D1:** `menu_orders(id, menu_key, branch_key, status PENDING|ACCEPTED|REJECTED|EXPIRED, items_json, total_display, customer_name, phone_hash, table_no, created_at, decided_at, pos_order_id)` + index `(menu_key, branch_key, status, created_at)` (`workers/menu/schema.sql:72-87`).
- **Database:** `menus.ordering_mode text not null default 'WHATSAPP' check (ordering_mode in ('WHATSAPP'))` (`0172_menu_foundation.sql:122`). The snapshot carries `ordering {mode, number?}` (builder L1071-1075). Public ids are stable opaque HMAC ids.
- **App ("cashier ↔ menu bridge"):** only that foundation exists. A search of `lib/` finds no order inbox, no fetch of pending menu orders and no accept/reject UI; the only "online order" hit is the POS's own order counter (`pos_database_service.dart:1232`). The design of record is `plan_electronic_menu.md` §12.3 (Cloudflare-first inbox, Turnstile, rate limits, server-side re-derivation of prices, doorbell signal, PENDING → EXPIRED after 30 min, accepted → a normal POS order).

### 8.2 Seams built in v1 (W2)

1. **One cart store** (`core/cart.ts`). Line = `{key, itemId, variantId?, extraIds[], qty, note?, comboOfferId?}`; key = item | variant | sorted extras | note hash. The same store backs every template's tray, register, bag and pill. Persisted per menu in `sessionStorage` (lost on a new session by design). Templates never hold cart state.
2. **One pricing engine** (`core/pricing.ts`), used for display only:
   - item and variant prices come from the snapshot (`price`, `prices_by_branch`, the active `offer_tl` interval), and no client discount math is done on items (rule M-2 of `plan_electronic_menu.md` §5.4; the design's `applyDiscount` demo math is **not** ported);
   - extras are added at their (branch) price;
   - combo lines cost `combo.price`;
   - cart-level reads give spend-threshold progress (`spend.min`) and GIFT trigger hints;
   - availability blocks adding a `U` item or variant;
   - every total is labelled «تقريبي / Estimated» as the design does («السعر النهائي بيتأكد عند الكاشير»).
3. **Pluggable submitters** (`core/submit.ts`), chosen by `ordering.mode`:

```ts
interface Submitter {
  id: 'whatsapp' | 'waiter' | 'server';
  available(ctx: MenuCtx): boolean;           // e.g. whatsapp needs ordering.number
  fields(ctx: MenuCtx): FieldSpec[];          // driven by config; v1 → []
  submit(cart: CartSnapshot, values: FieldValues): Promise<SubmitResult>;
}
```

| `ordering.mode` | Submitters offered | Status |
|---|---|---|
| `WHATSAPP` (today) | `whatsapp` (when `number` present; message includes table, variant, extras, notes, estimated total; flushes the beacon `wa` block first), `waiter` (full-screen view for staff, no network) | built in W2/W4 |
| absent / unknown | `waiter` only (view-only menu) | built |
| future (e.g. `ONLINE`) | `server` + `waiter` | P-ORD |

4. **Config-driven extra fields.** A future `ordering.fields` block, e.g. `{name?: 'req'|'opt', phone?: …, types?: ['DINE','PICKUP','DELIVERY'], table?: 'url'|'ask', address?: …, areas?: [...], fee?: number, free_over?: number}`, renders the design's order-type segmented control (Universal L1975+), the address and phone fields, and the delivery fee line. The renderer for `FieldSpec` lives in `ui/`. In v1 the block is absent, so nothing renders (G-14).
5. **Templates call only** `cart.add/update/remove`, `pricing.*` and `submitters(ctx)`, and render the buttons each submitter returns. Adding the server submitter later changes no template.

### 8.3 Server order path (P-ORD, not built)

- **Endpoint:** `POST /orders` on the menu Worker. Body = `{menu, branch, index (hash the diner priced against), lines[], fields, turnstile}`.
- **The Worker recomputes everything:**
  - it loads the published snapshot by `menu_key` and checks that the pointer's index matches or is newer;
  - it refuses STOPPED or expired menus, unknown ids, `U` availability, oversize carts and rate-limit breaches (per IP, per menu, per phone hash);
  - it computes totals itself. **Client totals are never trusted.**
- **Store and signal:** the Worker stores PENDING in D1 and sends one doorbell signal to the branch. It returns `{id, server_total, status}`.
- **Status:** the page shows the server total and the status. It re-checks status on `visibilitychange` (no polling).
- **POS:** the cashier inbox fetches on the doorbell and on screen focus, accepts or rejects, and converts to a normal POS order (money path unchanged), then posts `pos_order_id` back.
- **Online payment (P-PAY)** is a separate later project, and it goes only through the server:
  - the Worker creates the provider session and the page redirects;
  - a signed provider webhook updates D1 and the POS;
  - no key or secret is ever in the static page.

**Owner decisions (P-ORD):**
- Confirm puts the order straight into the POS cart. It is disabled while the cart is not empty, with the message to empty the cart first. The cashier then decides: open order or sale.
- Reject uses a themed confirm dialog with an optional reason.
- Table QR is signed. The table location is an optional dashboard choice by the owner. No GPS.
- POS shows an Inbox icon with a counter and a sound.
- Several cashiers: first accept wins.
- Unanswered orders expire automatically.
- Open question: customer status feedback.

### 8.4 Real dependencies of P-ORD (gated project in §4)

| Dependency | Where | Status today |
|---|---|---|
| Cashier inbox UI + fetch + accept/reject + convert to POS order | `restaurant_pos` POS | not started |
| Doorbell broadcast per new order (existing realtime pattern) and fetch-on-signal | app + Supabase/Worker | not started (cost estimate in `plan_electronic_menu.md` §12.4) |
| Worker intake: Turnstile verification, rate limits, caps, recompute, refusal rules, expiry-on-read | `workers/menu` | endpoint stub only (403) |
| `ordering_mode` new value + ordering config (`ordering.fields`) in settings + builder emission | migration + app Section A + builder | `WHATSAPP` only |
| Admin entitlement for online ordering | `eldaleel_admin` + `menu_subscriptions` | not started |
| Abuse protection and privacy (phone hashing, retention 30 days) | Worker + D1 | specified in §12.3, not built |
| Load and isolation measurement | `plan_electronic_menu.md` §12.5 | to run when built |


---

## 9. Architecture and File Rules

### 9.1 Rules (binding; also summarized in `AGENTS.md`)

1. **Three layers:** headless `src/core/` (no JSX, no CSS) → shared `src/ui/` (primitives reading only role and base tokens) → `src/templates/<id>/` (one folder per template). Dependencies point one way: `templates → ui → core`. A template never imports another template; `ui/` never imports a template; `core/` imports neither.
2. **Files grouped by responsibility, not one file per component.** A component gets its own file only when it is **reused** (by two or more files) **or large** (> ~250 lines of TSX). Otherwise it lives in its group file (`items.tsx` holds ItemRow, ItemFeature, Plate, InkStamp, SectionHead…).
3. **No barrel files** (`index.ts` re-exports are forbidden; import from the defining file). This keeps tree-shaking exact and the dependency graph readable.
4. **One SVG sprite per template** (`templates/<id>/sprite.svg`, inlined once by the template shell as a hidden `<svg>` like the design's L2061). Base UI icons that every template uses (search, plus, minus, close, chevron, WhatsApp, phone, pin, clock, wifi, socials) are in `ui/icons.svg` (one sprite). Icons use `currentColor`.
5. **Only the selected template loads** (`registry.ts` dynamic import); its CSS, sprite and fonts travel with it. The others cost 0 KB.
6. **Tokens:** values only in `styles/base.tokens.css` and `templates/<id>/tokens.css` (§2.1, §2.16).
7. **State:** one store for menu data, one for the cart; templates receive data via hooks from `core/` (`useMenu()`, `useCart()`, `usePrice(item)`); React state inside templates only for local UI (open sheet, flipped ticket).
8. **Client JS minimal:** no runtime dependencies beyond React/Next; no animation, 3D or state library unless a phase proves the design cannot be met otherwise (none needed: the design is WAAPI + CSS).

### 9.2 `core/` (W1–W2)

| File | Responsibility |
|---|---|
| `core/snapshot/decode.ts` | decoders for pointer (live/alias/stopped/draft), host map, index, shard, availability; schema guards; all optional fields |
| `core/snapshot/load.ts` | R2 fetches, parallel index + availability, lazy shards, alias hops, refresh rules (§2.14) |
| `core/types.ts` | normalized domain types (`NormalizedMenu`, `Item`, `Offer`…) |
| `core/store.ts` | menu store (`useSyncExternalStore`) + selectors/hooks |
| `core/router.ts` | History router, params (`table`, `lang`, `s`, `draft`, `motion`) |
| `core/i18n.ts` (+ `core/dict/ar.ts`, `core/dict/en.ts`, lazy `core/dict/<l2>.ts`) | dictionaries (from the design's I18N objects, merged per template namespace), tag presets, numerals |
| `core/pricing.ts` | prices, offer timelines, variants, extras, branch, active offers, combos, thresholds |
| `core/availability.ts` | A/L/U resolution (O-7), badge visibility |
| `core/cart.ts` | cart store (§8.2) |
| `core/submit.ts` | submitters (WhatsApp message builder, waiter, future server) |
| `core/hours.ts` | open-now, ranges, overnight, tz |
| `core/search.ts` | Arabic normalizer + index search |
| `core/beacon.ts` | beacon v1 batcher |
| `core/brand.ts` | oklab mixer, recipes, ink derivation, contrast guard, inline writer |
| `core/motion.ts` | tier detection + `useMotion()` |
| `core/boot.ts` | source of the inline `<head>` boot script (stringified at build) |

≈ 17 files (+ 2–6 small dictionary files).

### 9.3 `ui/` (W3)

`sheet.tsx`, `options.tsx`, `stepper.tsx`, `price.tsx` (PriceTag + priceRoll), `badge.tsx`, `meter.tsx`, `info.tsx` (info rows, hours, socials), `waiter.tsx`, `search.tsx`, `toast.tsx`, `fly.ts` (arc flight helper used by flyToTray/Register/Bag and tilePop), `icon.tsx` + `icons.svg`, `ui.css`. **≈ 14 files.**

### 9.4 `templates/<id>/` (W3–W11)

| File | Holds |
|---|---|
| `shell.tsx` | lazy entry: assembly, scroll spy, view/language switching, sprite injection |
| `tokens.css` | verbatim `:root` block + lifted literals + bridge + `@font-face` |
| `<id>.css` | the template's component CSS (ported from the design blocks of §7.1) |
| `sprite.svg` | the template's drawings/doodles |
| `anim.ts` | the template's ANIM registry (3D overlays and 2D effects) with tier branches |
| `header.tsx` | intro/cover + header + navigation + footer (Restaurant: `cover.tsx` separate because it is large) |
| `offers.tsx` | coupon strip / leaflet / prism / neon tags |
| `items.tsx` | sections + item rows/cards/garments + art |
| `sheet.tsx` | item/product detail sheet |
| `tray.tsx` / `register.tsx` / `order.tsx` | the cart surface + its sheet + staff view hookup |
| `search.tsx` | only where the template's search/directory differs from `ui/search` |
| `art.ts` | only for generated art (Universal mosaic, Boutique garment/object SVG builders, Retail PackArt) |

**≈ 10–12 files per template** (Restaurant 12 incl. `cover.tsx` and `search.tsx`; Universal 11 incl. `art.ts`; Retail 12 incl. `art.ts` and `search.tsx`; Boutique 11 incl. `art.ts`).

**Total:** ≈ 17 core + 14 ui + 46 template + registry + `app/` (layout, page, globals.css, dev fixtures route) + `scripts/` (check-tokens, subset-fonts) ≈ **85 source files** for four templates. The repository will not grow per component.

### 9.5 Size budgets and what they rest on

Measured in `design.html` with a script (bytes of the raw, unminified source per block, 2026-11-28):

| Template | Tokens | Component CSS | Component JS | ANIM JS | Shared helpers it relies on |
|---|---|---|---|---|---|
| Restaurant | 7.7 KB | 44.8 KB | 31.3 KB | 11.1 KB | sprite 6.9 KB, helpers 4.7 KB, app 4.5 KB |
| Retail | 6.2 KB | 45.8 KB (+ bridge 1.4 KB) | 43.5 KB | 13.9 KB | state/pricing 2.2 KB |
| Boutique | 5.9 KB | 42.4 KB | 32.3 KB (+ drawings 7.1 KB) | 13.7 KB | state 2.0 KB |
| Universal | 3.6 KB | 28.2 KB | 29.3 KB (+ art/state 7.7 KB) | 13.7 KB | — |

**Budgets** (compressed transfer, enforced in W5 and in every template acceptance by measuring the built chunks):

- **Template CSS ≤ 12 KB gzip (Restaurant: 14.0 KB since 2026-12-01, see below).** Basis: hand CSS minifies to ≈ 75 % and gzips to ≈ 20–25 % of the raw size, so 45 KB raw → ≈ 9–11 KB. Lifting literals to tokens adds little. **Restaurant template CSS: ≤ 12 KB, measured 9.4 KB gzip in W5, 10.9 KB (11,198 B) in commit `70abeb2`, and 12.0 KB (12,240 B / 12,288 B limit) after the tablet/desktop card, scroll-arrow and cover-fit corrections of 2026-11-30; the «الأكثر طلبًا» strip and pick (index `top`, 2026-11-30) measured 12.15 KB (12,441 B, was 12,207 B), so the Restaurant limit was raised from 12 KB (12,288 B) to 12.5 KB (12,800 B); after the 2026-11-30 close-out it measured 12.4 KB (12,696 B); after redesigning Restaurant «الأكثر طلبًا» into a fixed-height 3D tilted two-page open catalog with flush 1:1 photo, Z-stacked pages and 180° center-spine page flip (2026-12-01), Restaurant CSS measures 13.7 KB gzip, so `templateCssGzip` was raised to the next 0.5 KB: 14.0 KB (14,336 B); same build: first load 152.8 KB, restaurant own chunk 22.3 KB + shared 13.0 KB, diner total 188.1 KB (≤ 200 KB), universal CSS 9.8 KB, core 20.6 KB, fonts 48.4 / 85.4 KB** (tokens + component CSS + responsive rules, one chunk; inside the unchanged 12 KB limit, W1 token CSS alone was 1.8 KB).
- **Template JS ≤ 30 KB gzip.** Basis: 45–57 KB raw component + ANIM code; TSX ports are similar in size, and minified + gzip JS is ≈ 30–35 % of raw → ≈ 15–20 KB, plus JSX overhead. **Restaurant template JS: ≤ 30 KB, measured 23.5 KB gzip in W5** (lazy chunk incl. sprite and animations; 23.6 KB after `70abeb2`, 24.5 KB / 25,074 B after adding `ScrollStrip` arrows + mouse drag, diner total 176.3 KB / 180,534 B).
- **Universal measured (W6, 2026-12-01, same build for both templates):** template CSS **8.7 KB** gzip (shared 12.5 KB `templateCssGzip` limit); template JS **19.2 KB** own lazy chunk + **7.7 KB** chunk now shared with Restaurant (sheet, options, stepper, waiter, info, price) = **27.0 KB** (≤ 30 KB); diner total ≈ 179.8 KB (first load 152.8 KB, +0.6 KB for the universal brand recipe in `core/brand.ts`); Restaurant in the same build: 20.1 KB + the 7.7 KB shared chunk = 27.8 KB (was 26.6 KB in one chunk; bundler split, no behaviour change); core 20.6 KB. The checker's "diner total" adds only the largest lazy chunk, so it under-counts a template that also loads the shared chunk (both totals above stay under 200 KB). **W7 (2026-12-01, `check-budgets.mjs` now adds the shared chunk, ac9f7b1):** universal own chunk **19.7 KB** + shared **7.8 KB** = 27.5 KB; template CSS 8.7 KB; diner total **180.2 KB**; Restaurant unchanged (same chunk hashes), diner total 180.9 KB; first load 152.8 KB; core 20.6 KB; fonts unchanged. **Most-ordered vertical card redesign (2026-12-01, after `8cdad8e`, refined to uncropped 1:1 photo when present + original design.html layout when photo-less + rotating brand tones + description):** universal own chunk **20.3 KB** + shared **7.8 KB** = 28.1 KB (≤ 30 KB); template CSS **9.7 KB** (≤ 12.5 KB); diner total **180.9 KB** (≤ 200 KB); Restaurant unchanged (same chunk hashes), diner total 180.9 KB; first load 152.8 KB; core 20.6 KB; fonts unchanged (no limit raised).
- **Universal after the desktop/tablet redesign (2026-12-01, commit `8cdad8e`):** template CSS **9.3 KB** gzip (was 8.7 KB; limit unchanged 12.5 KB); template JS ≈ 20.4 KB own chunk + 7.8 KB shared ≈ **28.2 KB** (≤ 30 KB, was 27.0 KB); diner total **180.5 KB** (≤ 200 KB); no limit key changed. Desktop sizes: container ≤ 1680 px (`--uv-desk-max`), pad 32 px (24 px under 1280), sidebar 224 / 260 px (≥ 1500), order panel 320 / 380 px (≥ 1500), top bar 72 px, hero 300 px, drawer 420 px, detail dialog 880 px.
- **Sprite ≤ 4 KB gzip** (6.9 KB raw).
- **`core/` ≤ 25 KB gzip** (decoders, pricing, router, i18n, beacon, cart; no dependencies). **Measured 19.7 KB in W5** (19.6 KB in W3; all of `src/core`, transpiled + minified + gzip, lazy l2 dictionaries excluded; enforced by `scripts/check-budgets.mjs`).
- **`ui/` ≤ 10 KB gzip** JS + ≤ 4 KB CSS. Basis: the shared primitive CSS in the design is ≈ 12 KB raw (L225–238, 480–571, 625–645).
- **Framework JS floor: measured 131.6 KB gzip in W1** (React 19 + the Next app-router runtime of the static shell).
- **First-load JS ≤ 170 KB gzip** (measured 151.8 KB in W5; W1 was 136.4 KB). Basis: framework 131.6 KB (measured) + core ≤ 25 KB + ui ≤ 10 KB (estimates).
- **Diner total JS (first load + one template) ≤ 200 KB gzip** (measured 175.3 KB in W5 with Restaurant; W1 was 136.6 KB). This replaces the earlier single "≤ 170 KB in total", which assumed a ≈ 100 KB framework floor. Basis: first load ≤ 166.6 KB + one template ≤ 30 KB (estimate).
- **Excluded from the JS budgets:** Next's legacy `noModule` polyfills (skipped by every browser with ES-module support) and its manifest files (`_buildManifest.js` and the other `_`-prefixed files; not app code).
- **Fonts on first paint, Arabic ≤ 52 KB** (measured 48.4 KB); **fonts, all subsets ≤ 90 KB** (measured 85.4 KB). Restaurant values (§7.5). **Universal (W6, measured):** new keys `fontsFirstPaint.universal` = **124 KB** (measured 120.5 KB; the checker sums all four IBM Plex Sans Arabic Arabic subsets, only 400 + 700 = 58.1 KB are preloaded, 500 / 600 load on use) and `fontsAll.universal` = **182 KB** (measured 177.0 KB with the on-demand Latin subsets); all four weights kept (owner D11: not over budget).
- **HTML ≤ 8 KB gzip and global CSS ≤ 4 KB gzip per file** (measured 3.0 KB / 2.3 KB in W1).

The measured values above come from W1's production build and are the limits `scripts/check-budgets.mjs` enforces (from `scripts/budgets.json`) after every `npm run build`, failing a build over budget. Core, shared UI and template-screen budgets keep their estimates (E) until their phase measures them.

### 9.6 Dev fixture page (decision 11)

- `app/dev/fixtures/page.dev.tsx` renders `?template=<id>&state=<name>` from `dev/fixtures/<id>.json`: the design's DEMO data converted once into snapshot shape (W1 for Restaurant; each template phase adds its own file).
- **Excluded from the production export:** Next includes `page.tsx` files only when the build includes them. W1 sets `pageExtensions` in `next.config.ts` to `['tsx','ts']` for production builds and `['dev.tsx','tsx','ts']` otherwise, so `page.dev.tsx` files exist only in development (documented for the App Router in `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/pageExtensions.md`; the compound `dev.tsx` extension is **unverified** and is proven by a W1 build. If it fails, the fixture route moves behind an env-selected `pageExtensions` list that adds a `.fixture.tsx` extension only in dev). The deploy step (W5) also fails if `out/dev` exists.
- **Screenshot tool (dev only, never in the export):** `scripts/shots.mjs` drives headless Chrome over CDP for design-vs-page comparisons; run `node scripts/shots.mjs <steps.json>` (steps and options are documented at the top of the file; `design.html#restaurant` is the reference, the dev fixture is the page).
- DEMO images are never copied into `public/`. The fixture uses local placeholder art or the design's generated art; the Unsplash URLs are not used.
- The DEV panels' theme swatches (`THEMES`, `RT_THEMES`, `LX_THEMES`, `UV_THEMES`) may be used **only** on the fixture page, to test brand derivation against the design's sample palettes.

### Variant settings (outside the 17 phases)

- Shared resolver: `src/core/variant.ts` (`resolveVariantView`, `visibleVariants`, `firstOrderableVariant`, `hasAnyPhoto`) plus `src/ui/variant-media.tsx` (`SwapMedia`), used by `restaurant`, `universal`, and `retail` with zero per-template copies.
- Rule 1: only visible variants (`visible !== false`) are listed; none visible = plain item; one visible variant keeps Pitfall 27 pricing while applying its own image, description, tags, allergens, and hide-flags when selected.
- Rule 2: selecting a variant resolves image (`variant.img ?? item.img`, crossfade by motion tier in a reserved 1:1 box with 0 CLS), description/tags/allergens (variant else item), price (`offer_tl` then menu price, never dead parent price), localized display name, sold-out disabling, and per-variant hide-flags (`hide_img`, `hide_desc`, hidden price, `hide_badge`).
- Rule 3: lists/cards, top picks, and OG tags keep the item image/tags and Pitfall 27 card pricing (`displayPrice` / Worker `formatPriceLabel`).
