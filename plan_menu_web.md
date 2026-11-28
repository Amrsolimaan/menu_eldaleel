# El-Daleel Public QR Menu (`menu_eldaleel`) — Foundation Study & Execution Plan

**Date:** 2026-11-28  
**Scope:** Read-only cross-project foundation study + architectural and execution plan for `D:\works\menu_eldaleel`. No application code written, no builds or tests executed, no edits made to the Flutter POS app or admin dashboard.  
**Contract source of truth:** `D:\works\RestaurantPOS\flutter\restaurant_pos\plan_electronic_menu.md` (especially Appendix A — Snapshot Contract v1). **Code wins wherever real code differs from the plan** (all discrepancies are listed in §6).  
**Committed execution phase count:** **N = 5** (§5).

---

## Contents

0. [System Context, Current Web Repo State & Owner Decisions Applied](#0-system-context-current-web-repo-state--owner-decisions-applied)
1. [Data Journey Map & Compatibility Rules](#1-data-journey-map--compatibility-rules)
2. [Foundation Architecture & Design Decisions](#2-foundation-architecture--design-decisions)
3. [Dashboard Location Evaluation & Future Theme Entitlement Architecture](#3-dashboard-location-evaluation--future-theme-entitlement-architecture)
4. [Cross-Project Recommendations (App, Admin, Server)](#4-cross-project-recommendations-app-admin-server)
5. [Committed Web Execution Phase List (N = 5)](#5-committed-web-execution-phase-list-n--5)
6. [Discrepancies Between `plan_electronic_menu.md` and Real Code](#6-discrepancies-between-plan_electronic_menumd-and-real-code)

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
- **`app/` Starter State:** Untouched Create Next App starter (`app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/favicon.ico`). Currently loads `Geist` & `Geist_Mono` from `next/font/google`, hardcodes `<html lang="en">`, and uses generic Tailwind zinc/black classes — all to be replaced in Phase 1.
- **Git State:** Branch `main` at `c7c533b`, clean working tree (0 unrelated modified files in `menu_eldaleel`). Remote `origin` = `https://github.com/Amrsolimaan/menu_eldaleel.git`. (Note: `D:\works\RestaurantPOS\flutter\restaurant_pos` had unrelated modified files from other sessions; left completely untouched.)
- **Installed Skills (`.agents/skills` & `.claude/skills`, 15 skills):** `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines`, `vercel-composition-patterns`, `cloudflare`, `wrangler`, `ui-ux-pro-max`, `gsap-core`, `gsap-scrolltrigger`, `emil-design-eng`, `3d-web-experience`, `threejs-react-three-fiber`, `accessibility`, `core-web-vitals`, `performance`.
- **`AGENTS.md`:** Corrected alongside this plan for multi-language/RTL (`lang.default` may be `"ar"` or `"l2"`) and visual independence from El-Daleel POS / Admin.

### 0.3 Owner Decisions Locked Into This Plan

| # | Final Decision | How Applied Here |
|---|---|---|
| 1 | Ship ONE design in v1, but build foundation for many designs + occasion themes; optional `theme` field in snapshot contract (absent = default) | §2.2 Theme Registry, §2.3 Theme Delivery, §2.4 `theme` Field Spec, §2.5 Occasion Slot |
| 2 | Curated Arabic + Latin fonts, self-hosted, no customer font uploads | §2.12 Self-Hosted Curated Font Registry (`next/font/local`, `.woff2`) |
| 3 | WhatsApp link previews must carry restaurant identity (name, logo, cover) | §2.8 Crawler-Only Edge `HTMLRewriter` Worker + exact cost & contract analysis |
| 4 | 100% variable-driven from ONE tokens file; foundation uses neutral gray placeholders; support BOTH direct-role & derived-palette customer colors (trade-offs listed; visual direction chosen later) | §2.1 Tokens Contract, §2.15 Contrast Guard, §2.16 Lint Enforcement, Phase 2 Gate |
| 5 | Look completely independent from El-Daleel Flutter app (`AppColors`/Cairo POS chrome) and `eldaleel_admin` (`#1B1F2A`/`#4CAF50` Material 3); modern, animated, illustrated, joyful, commercial; NO 3D for products; 3D non-item only, lazy + gated | §2.2, §2.5, Phase 2 & Phase 3 constraints; `AGENTS.md` updated |
| 6 | Arabic + optional configurable second language (`l2`); `lang.default` may be `"ar"` or `"l2"`; direction follows active language | §2.11 i18n/RTL Architecture; `AGENTS.md` fixed |
| 7 | Confirmed from code: no separate web dashboard; future customer theme picker in Flutter app; allowed themes/occasions entitlement in `eldaleel_admin`; web page only reads and applies | §3 Dashboard & Entitlement Architecture |
| 8 | Speed, simplicity, quality, elegance: sticky category bar, search, one-tap item, shareable URL per item, large Arabic type, minimal clutter, 2D photos or clean list rows | §2.7, §2.13, Phases 3–4 |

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
| **Future optional `theme`** | Future App Tab 7 (`menus.settings.theme`) | Future **IDX** `theme?` + **PTR** `theme?` (§2.4) | Selects theme variant, curated font pair, and optional occasion overlay | Absent or unrecognized → `"default"` design, default font, no occasion |
| **Restaurant Types (top-level groups)** | Catalog `restaurant_types` + Tab 2 overlay (`menu_node_overlay` `TYPE`) + Tab 6 media (`TYPE`) | **IDX** `types: [{id, name:{ar, l2?}, img?:{t,f}}]` (ordered by overlay → catalog → id; only types with ≥1 published item) | Shown as top-level tabs/filter pills ONLY when `types.length > 1`; hidden when 0 or 1 type to avoid clutter | If `types.length <= 1`, jump straight to categories; missing `img` renders clean text pill |
| **Categories** | Catalog `categories` + Tab 2 overlay (`menu_node_overlay` `CATEGORY`: `publish_mode`, `auto_include_new`, `display_name/+l2`, `sort_order`, `visible_windows`) + Tab 6 media (`CATEGORY`) | **IDX** `categories: [{id, type?, name:{ar, l2?}, img?:{t,f}, shards:[hash...], visible_windows?:[{days?,from,to}]}]` | Sticky category bar + section headers; `visible_windows` evaluated against local time (hidden outside active windows); `shards` lazy-loaded on demand | Missing `visible_windows` → always visible; missing `img` → text-only category header; category with 0 currently visible items hidden from bar |
| **Search index** | Derived in `MenuSnapshotBuilder` from item `name.ar` + `name.l2` via `normalizeArabicText` (`menu_snapshot_builder.dart:889-891`) | **IDX** `search: { [itemId]: normalizedString }` | Instant client-side search across ALL categories without downloading unloaded shards; applies same Arabic normalizer + tashkeel strip to query | If absent/empty, falls back to filtering loaded shards by `item.name` |
| **Items — Name, Description, Sort** | Catalog `products` (+ `branch_product_override`) + Tab 2 overlay (`menu_item_overlay`: `is_published`, `display_name/+l2`, `sort_order`, `hidden_fields` bit 1) | **SHD** `items[]: {id, name:{ar, l2?}, desc?:{ar?, l2?}}` (ordered by overlay → catalog → `ar` → id; ≤200/part) | Card/row title + 1–2 line truncated preview; full description in item detail sheet | `desc` omitted (empty or hidden via bit 1) → collapse spacing cleanly; `desc` with `l2` only and no `ar` → fall back `l2` safely (never crash on missing `desc.ar`!) |
| **Item Photo (1:1)** | Tab 6 «الصور» (`menu_media` `ITEM`, `CATEGORY`) + `hidden_fields` bit 32 | **SHD** `items[].img?: {t, f}` (NOTE: builder currently emits `ITEM` only, NOT inherited `CATEGORY` — see §6 #6!) | When `item.img` present: 2D square photo card (`-t.jpg` in grid, `-f.jpg` in detail). When absent: **clean list row layout** (per `AGENTS.md`, no generic empty placeholder box!) | Never stretch or show broken-image icon; switch cleanly to photo-less row layout |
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

### 2.1 Tokens Contract (Single Source of Truth)

- **Decision:** Every visual value — color, gradient, font family/size/weight/leading, radius, shadow, spacing, layout metric, motion duration/easing, and z-index — lives in **ONE file**: `src/styles/tokens.css` (imported by `app/globals.css`), exposed to Tailwind CSS v4 via `@theme inline`.
- **Placeholder policy (Owner Decision #4):** In Phase 1 (Foundation), every token holds a **strictly neutral gray / system placeholder value** (no brand palette, no final gradients, no final motion personality, no decorative art). Real values are locked only in Phase 2 (Design Direction).
- **Complete Semantic Roles Contract:**

| Category | CSS Variables (Defined in `src/styles/tokens.css`) | Tailwind v4 `@theme inline` Utilities |
|---|---|---|
| **Surfaces** | `--surface-canvas`, `--surface-base`, `--surface-elevated`, `--surface-subtle`, `--surface-overlay`, `--surface-inverse` | `bg-canvas`, `bg-surface`, `bg-elevated`, `bg-subtle`, `bg-overlay`, `bg-inverse` |
| **Ink / Text** | `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--ink-inverse`, `--ink-on-brand`, `--ink-on-accent` | `text-ink-primary`, `text-ink-secondary`, `text-ink-muted`, `text-ink-inverse`, `text-on-brand`, `text-on-accent` |
| **Borders** | `--border-subtle`, `--border-default`, `--border-strong`, `--border-focus` | `border-subtle`, `border-default`, `border-strong`, `ring-focus` |
| **Brand (Customer Identity)** | `--brand-primary`, `--brand-primary-hover`, `--brand-primary-soft`, `--brand-primary-ink`, `--brand-accent`, `--brand-accent-hover`, `--brand-accent-soft`, `--brand-accent-ink` | `bg-brand-primary`, `text-brand-primary-ink`, `bg-brand-accent`, `bg-brand-primary-soft`, etc. |
| **Semantic Status** | `--status-available`, `--status-available-soft`, `--status-limited`, `--status-limited-soft`, `--status-unavailable`, `--status-unavailable-soft`, `--status-offer`, `--status-offer-soft`, `--status-danger`, `--status-danger-soft` | `text-status-*`, `bg-status-*-soft` |
| **Gradients** | `--gradient-hero`, `--gradient-card-scrim`, `--gradient-promo`, `--gradient-badge` | Custom utilities `bg-grad-hero`, `bg-grad-scrim`, `bg-grad-promo`, `bg-grad-badge` |
| **Typography** | `--font-display-ar`, `--font-body-ar`, `--font-display-latin`, `--font-body-latin`, `--font-numeric`; scale `--text-hero`, `--text-section`, `--text-card-title`, `--text-body`, `--text-price`, `--text-caption`, `--text-badge`; line-heights `--leading-tight`, `--leading-normal`, `--leading-relaxed` | `font-display`, `font-body`, `font-numeric`, semantic text classes |
| **Radii** | `--radius-xs`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-pill`, `--radius-card`, `--radius-sheet`, `--radius-media` | `rounded-card`, `rounded-sheet`, `rounded-media`, `rounded-pill` |
| **Shadows** | `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-sticky`, `--shadow-floating` | `shadow-card`, `shadow-sticky`, `shadow-floating` |
| **Spacing & Layout** | `--space-page-x`, `--space-section-gap`, `--space-card-pad`, `--space-grid-gap`, `--header-sticky-h`, `--catbar-h`, `--container-max` | Semantic spacing vars |
| **Motion** | `--motion-instant`, `--motion-fast`, `--motion-normal`, `--motion-slow`, `--motion-hero`; `--ease-standard`, `--ease-enter`, `--ease-exit`, `--ease-spring` (collapsed to `0.01ms` under `@media (prefers-reduced-motion: reduce)`) | `duration-fast`, `duration-normal`, `ease-standard`, `ease-spring` |
| **Z-Index** | `--z-sticky`, `--z-header`, `--z-drawer`, `--z-modal`, `--z-toast`, `--z-occasion` | Semantic z-layers |

- **Customer `identity.primary` / `identity.accent` — Dual-Mode Adapter & Trade-Offs (Owner Decision #4):**
  The foundation ships ONE pure adapter `applyCustomerIdentity(identity, mode)` supporting **both** strategies (the active mode is selected per theme during Phase 2 without modifying any component):

| Mode | How It Works | Pros | Cons / Risks |
|---|---|---|---|
| **Option A — Direct 2-Role Mapping** | Maps `identity.primary` → `--brand-primary` (+ contrast-safe `--ink-on-brand`, `--brand-primary-ink`, soft tint) and `identity.accent` → `--brand-accent` (+ soft tint & hover). Surfaces, text neutrals, borders, and shadows stay owned by the theme. | Predictable across every restaurant color; zero risk of muddy/garish backgrounds; preserves each theme's editorial identity; trivial runtime cost (~30 lines). | Less full-page brand immersion if a restaurant wants its entire canvas tinted in its brand hue. |
| **Option B — Derived Tonal Palette (OKLCH)** | Uses `identity.primary` / `identity.accent` as OKLCH hue/chroma seeds to generate a full tinted scale: tinted `--surface-canvas` (L≈0.985, C≤0.012), `--surface-subtle` (L≈0.96, C≤0.02), `--border-subtle`, `--ink-primary` (deep tinted neutral L≈0.18), and hero gradient stops. | Rich, bespoke, commercial "branded app" feeling per restaurant; cohesive warm/cool surface harmony automatically matching logo & cover. | Higher risk with neon/yellow/clashing `primary` + `accent` pairs; requires strict chroma clamping + WCAG contrast verification on every derived pair; slight complexity across dark vs light themes. |

### 2.2 Theme Registry & Lazy-Loaded Layout Variants

- **Decision:** Separate **headless menu engine** (`src/core/`) from **presentational theme shells** (`src/themes/variants/<themeId>/`).
- **Structure:**
  - `src/themes/registry.ts` maps registered `themeId` strings to `{ id, defaultFont, identityMode, loadVariant: () => import('./variants/<id>/MenuShell') }`.
  - CSS overrides live under `[data-theme="<id>"]` (token overrides only) while structural layout differences (hero composition, category navigation style, card/row anatomy, offer strip, motion) live inside the lazy-loaded variant module via `React.lazy` / `next/dynamic`.
  - Shared compound primitives (`MenuProvider`, `useMenuContext`, `useCategoryFilter`, `useItemAvailability`, `useOfferPrice`, `useWhatsAppCart`) follow `vercel-composition-patterns` so every future variant shares 100% of business logic with zero duplication.
  - **v1 bundle impact:** Only `"default"` is imported in v1. Adding 10 future designs later adds **0 KB** to the initial JS payload of any menu using `"default"`.
  - Unknown or invalid `themeId` resolves silently to `"default"`.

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
       - Reads `localStorage.getItem('ed_menu_boot:' + key)` (`{dir, lang, theme, occasion, primary, accent}` — ≤200 bytes saved on the previous visit).
       - **Repeat visits:** Applies `dir`, `lang`, `data-theme`, `data-occasion`, and brand CSS variables **before first paint** → **0 ms flash**, 0 CLS.
       - **First-ever visit:** Renders a strictly **neutral, theme-agnostic skeleton** (using Phase 1 neutral gray surface tokens, committing to zero colors/logos/layout chrome) while `<link rel="preconnect" href="https://data.menu.eldaleel.online" crossorigin>` warms the R2 CDN connection. As soon as `pointer` + `index` resolve, `dir`/`lang`/`data-theme`/`identity` and real content commit in the same React render frame → **zero color or layout flash**.

### 2.4 Optional `theme` Field Specification (Additive Schema 1)

```json
"theme": {
  "id": "default",
  "font": "default",
  "occasion": "ramadan",
  "occasion_window": {
    "from": "2027-02-07T22:00:00Z",
    "to": "2027-03-09T21:59:59Z"
  }
}
```

- **Rules:**
  - Entire `theme` object is **optional**; absent = `{ id: "default", font: "default", occasion: null }` (100% backward-compatible with every existing `schema: 1` snapshot).
  - `id?: string` (`/^[a-z0-9-]{2,32}$/`): registered theme variant ID; absent/unknown → `"default"`.
  - `font?: string` (`/^[a-z0-9-]{2,32}$/`): curated self-hosted font pair ID; absent/unknown → active theme's default.
  - `occasion?: string | null` (`/^[a-z0-9-]{2,32}$/`): occasion overlay ID; absent/null/unknown → none.
  - `occasion_window?: { from?: string | null, to?: string | null }`: optional UTC ISO interval evaluated client-side (identical to `offer_tl`) so seasonal themes auto-start and auto-expire cleanly without requiring a republish!
- **Storage when enabled later:** `menus.settings.theme` (already JSONB up to 64 KB and already tracked by `trg_menus_zz_content_seq` in `0177_menu_publish.sql:75-80`, so zero changes to the `menus` table schema!).

### 2.5 Reserved Occasion-Overlay Slot

- **CSS Layer:** `[data-occasion="<id>"]` is declared **after** `[data-theme="<id>"]` in CSS cascade order and overrides only accent/decorative/gradient tokens — never core readability contrast tokens (`--ink-primary`, `--surface-base`).
- **React Layer:** Every theme shell renders a reserved `<OccasionLayer />` slot (header decorative crest / ambient background ornament / optional seasonal greeting pill) backed by `React.lazy` (`src/themes/occasions/registry.ts`).
  - **v1 cost:** 0 KB (no occasion modules registered or loaded in v1; slot renders `null`).
  - **Guardrails:** Any animated/3D occasion element is automatically downgraded to a lightweight static SVG/CSS badge (or skipped) when `prefers-reduced-motion: reduce`, `navigator.connection.saveData === true`, or low-end device heuristics (`hardwareConcurrency <= 4 || deviceMemory <= 4`) trigger.

### 2.6 Entitlement Hook (Allowed Themes & Occasions)

- Summarized here and detailed in §3:
  - Entitlement lives in `menu_subscriptions` (e.g., `theme_entitlements jsonb not null default '{"themes":["default"],"occasions":[]}'::jsonb`), edited via `eldaleel_admin` (`menu.setOptions` / `menu.activate`), surfaced in `menu_effective_state` / `menu_config_get`, displayed in Flutter Section H, and enforced server-side in `menu_config_save`.
  - `menu_eldaleel` never checks Supabase or enforces billing; it purely reads `theme` from the published snapshot and safely falls back to `"default"` for any unrecognized ID.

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
     - Fetch `s/<slug>.json` from `https://data.menu.eldaleel.online/...` (hits Cloudflare edge cache — 2 h TTL, purged on publish). Follow 1 `{redirect}` alias if needed.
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

- **Decision (Owner Decision #2):** Remove starter `Geist` Google font (`app/layout.tsx`). Self-host a curated Arabic + Latin font catalog as subsetted `.woff2` variable files via `next/font/local` (served from Workers Static Assets with 1-year immutable caching; zero calls to `fonts.googleapis.com`; zero customer uploads).
- **Curated Registry Candidates (Final v1 pair locked in Phase 2; ONLY the active v1 pair is loaded in v1 to stay <100 KB font budget):**
  - **Pair A (Modern Geometric Bilingual):** `IBM Plex Sans Arabic` + `Plus Jakarta Sans` (or single variable `Rubik`)
  - **Pair B (Warm Contemporary Commercial):** `Readex Pro` (single bilingual Arabic+Latin variable font)
  - **Pair C (Expressive Editorial + Clean Body):** `Alexandria` / `Marhey` (display) + `IBM Plex Sans Arabic` (body)
  - **Pair D (Playful Fast-Casual):** `Baloo Bhaijaan 2` (display) + `Readex Pro` (body)
- **Loading & Quality Rules:**
  - `font-display: swap` + metric-adjusted fallback (`adjustFontFallback`) to eliminate FOIT and minimize CLS on 3G.
  - Preload ONLY the active body/display `.woff2` subset; never preload inactive curated pairs.
  - Mandatory glyph test in Phase 2: verify isolated Arabic `ي` (e.g., «المعادي», «كشري», «شاي» — the Cairo quirk noted in `menu_qr_style.dart:166`), Western & Arabic digits, and currency symbols.

### 2.14 Caching & Consumption Strategy

Grounded in the verified live Cloudflare rules (`plan_electronic_menu.md:1116`):

| Asset / Endpoint | Origin / Edge Cache | Client Fetch & Refresh Rule |
|---|---|---|
| `menu.eldaleel.online` HTML shell | `public, max-age=0, must-revalidate` | Fast deploy propagation; zero stale chunk hash mismatch |
| `/_next/static/*`, `/fonts/*` | `public, max-age=31536000, immutable` | Cached forever; bypasses Worker completely |
| `data.menu.eldaleel.online/s/<slug>.json` & `h/<host>.json` | Origin `max-age=30`; Edge TTL **2 h** (Free floor), query string ignored, **purged by URL on publish/state change** (~0.3–1.0 s) | Fetched once on page load (no `?t=` query-busting); optional silent re-check on tab resume only after >5 min idle; **no polling** |
| `data.menu.eldaleel.online/m/<menuKey>/<hash>.json` (Index & Shards) | `public, max-age=31536000, immutable`, Edge TTL **1 year** | Fetch `index` + `a/<branchKey>.json` **in parallel**; fetch ONLY first 1–2 visible category shards initially; lazy-load remaining shards via `IntersectionObserver` (`rootMargin: '400px'`), category click, or search hit; memoize in memory `Map` |
| `data.menu.eldaleel.online/a/<branchKey>.json` (Availability) | Origin `max-age=30`; Edge TTL **2 h**; **purged by `eldaleel-menu` on every change** (~0.9–1.4 s) | Fetched once in parallel with `index`; refreshed ONLY on `visibilitychange` if >60 s stale OR when opening WhatsApp order summary if >45 s stale; **no polling** |
| `data.menu.eldaleel.online/i/<menuKey>/<id>-{t,f}.jpg` | `public, max-age=31536000, immutable` | Use **`-t.jpg`** (avg 21.8 KB, 480×480) in grids/lists/logos; load **`-f.jpg`** (avg 78.3 KB, 1080×1080) ONLY in opened item detail sheet (showing `-t.jpg` immediately as zero-blur placeholder) and desktop cover (`srcSet` 720w/1440w). Under `Save-Data` or `2g`/`slow-2g`, keep `-t.jpg` everywhere. Explicit `width`/`height` + `aspect-square`/`aspect-[3/1]` (0 CLS); `fetchPriority="high"` only on hero/LCP image; `loading="lazy" decoding="async"` below fold. |

- Add `<link rel="preconnect" href="https://data.menu.eldaleel.online" crossorigin>` in `app/layout.tsx` to shave 100–300 ms TLS setup on mobile networks.

### 2.15 Contrast Guard for Customer Colors

- **Code Finding:** Flutter Section H (`menu_place_identity_section.dart:157-158`) validates only `#RRGGBB` syntax with no contrast guard, even though `menu_qr_style.dart:113-130` already implements WCAG 2.x luminance/contrast math for QR cards.
- **Two-Layer Decision:**
  1. **Save-Time Guard (Recommendation Only → Flutter App, §4):** Reuse `MenuQrRgb.contrastWith` in Flutter Section H to show a live contrast badge/warning when a chosen primary/accent fails WCAG AA (`4.5:1` for normal text, `3:1` for UI controls) against white/surface.
  2. **Mandatory Runtime Safety Guard (Implemented in `menu_eldaleel` Phase 1):** A tiny pure-TS WCAG 2.2 utility (`src/themes/contrast.ts`, ~45 lines, 0 deps) runs whenever `identity.primary` or `identity.accent` is applied:
     - Computes `--ink-on-brand` (`#FFFFFF` vs dark ink token) choosing whichever meets ≥4.5:1 against `--brand-primary` (and same for `--ink-on-accent`).
     - Computes `--brand-primary-ink` (used when brand color appears as text/icon on `--surface-base`): if contrast < 4.5:1, iteratively adjusts OKLCH lightness (darker on light themes, lighter on dark themes) until contrast ≥ 4.5:1!
     - Falls back cleanly to theme default tokens for any missing or malformed hex string.
     - **Guarantee:** Even if a merchant enters `#FFFF00` or `#F5F5F5`, every button, price, active category tab, and link remains WCAG AA legible.

### 2.16 Lint Rule Banning Raw Color & Font Literals Outside the Tokens File

- **Decision:** Enforce token discipline mechanically in `npm run lint` from Phase 1 onward:
  1. **ESLint (`eslint.config.mjs`, ESLint 9 flat config):** Add a small local plugin/rule set applied to `app/**/*.{ts,tsx}` and `src/**/*.{ts,tsx}` (exempting ONLY `src/styles/fonts.ts` and `src/themes/contrast.ts`):
     - **Ban raw Tailwind palette & arbitrary color utilities** in `className` / template literals: forbid `bg-[#...]`, `text-[#...]`, `border-[#...]`, `from-[#...]`, `via-[#...]`, `to-[#...]`, `fill-[#...]`, `stroke-[#...]`, `rgb(`, `hsl(`, `oklch(`, AND Tailwind default color scales (`bg-slate-*`, `text-zinc-*`, `bg-red-*`, `bg-white`, `text-black`, etc.). Allow ONLY semantic `@theme` token classes (`bg-canvas`, `bg-surface`, `text-ink-primary`, `bg-brand-primary`, `text-status-*`, etc.) plus `transparent`/`current`/`inherit`.
     - **Ban raw color literals & `fontFamily` in inline `style={{ ... }}`** (no `#RGB`/`#RRGGBB`, `rgb()`, `hsl()`, `oklch()`, or literal `fontFamily` strings).
     - **Ban `next/font/*` imports outside `src/styles/fonts.ts`** (`no-restricted-imports`).
  2. **CSS Token Guard:** Lightweight zero-dependency Node check (or Stylelint) wired into `npm run lint` that scans all `*.css` files outside `src/styles/tokens.css` and `src/styles/fonts.css` and fails if any raw hex (`#[0-9a-fA-F]{3,8}`), `rgb(`, `rgba(`, `hsl(`, `oklch(`, or raw `font-family:` literal appears outside `var(--...)`.

---

## 3. Dashboard Location Evaluation & Future Theme Entitlement Architecture

### 3.1 Confirmation of Owner Decision #7 (Verified in Code)

**Confirmed — do NOT build a separate web dashboard.** Code evidence from both existing repositories proves the split is already complete and cohesive:

- **Customer Controls → Flutter POS App (`restaurant_pos`):** Already owns `MenuSettingsTab` (desktop) and `PhoneMenuSettingsPage` (phone) with 9–10 sections, `canManageMenu` signed permission, atomic `config_save`, image upload/crop, slug management, QR cards/slips, and live publish/preview. Future customer **theme / font / occasion selection** belongs naturally inside Section H («المكان والهوية» — `menu_place_identity_section.dart` & `phone_menu_place_and_language_pages.dart`), persisted in `menus.settings.theme` (already JSONB up to 64 KB and tracked by `content_seq`).
- **Platform Entitlements → Admin Dashboard (`eldaleel_admin`):** Already owns `TenantMenuSection` (inside `TenantEntitlementsScreen`) + 8th home tab `MenuOverviewScreen` («المنيو الإلكتروني»), calling `admin-gateway` (`_shared/menu_admin.ts`) backed by `menu_subscriptions` (`grace_days`, `custom_domains_allowed`, `max_menus`, `notes`) with full `menu_subscription_events` auditing.
- **Public Page (`menu_eldaleel`):** Strictly read-only consumer of published R2 files.

### 3.2 Natural Entitlement Hook for Future Allowed Themes & Occasions (Recommendation Only — Study B)

Exact integration points identified in `eldaleel_admin` and `restaurant_pos` migrations (none executed now):

1. **Database (`menu_subscriptions`, new additive migration):** Add `theme_entitlements jsonb not null default '{"themes":["default"],"occasions":[]}'::jsonb` (or `allowed_themes text[]` + `allowed_occasions text[]`; JSONB avoids future schema churn when theme tiers/bundles arrive).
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

> **Status:** Recommendations only — **nothing executed** in `restaurant_pos` or `eldaleel_admin`. Each item is marked **`needed-for-v1`** or **`later`**.

| # | Project | Priority | Location (Verified) | Recommendation & Why |
|---|---|---|---|---|
| **S-1** | **Server** (`restaurant_pos`) | **`needed-for-v1`** | `workers/menu/src/index.ts:575-587` (`serveCustomerHost`) | Forward `User-Agent` and `X-Menu-Original-Host` (plus an internal verification header) when proxying custom-hostname GET/HEAD requests to `PAGE_ORIGIN`. Today line 579 strips `User-Agent` and original host, which prevents WhatsApp link previews on customer custom domains (`menu.brand.com`). |
| **A-1** | **Flutter App** (`restaurant_pos`) | **`needed-for-v1`** *(UX high value; web works without it)* | `lib/features/menu/data/menu_publish_service.dart:621-645`, `menu_preview_dialog.dart`, `menu_publish_section.dart` | Surface `pointer_key` (`s/<slug>~<draft_token>.json`) already returned by `menu-ops preview_commit` (`_shared/menu_publish.ts:289`) and add an «فتح المعاينة على الويب» button opening `https://menu.eldaleel.online/<slug>?draft=<token>`. Currently the app commits the draft pointer to R2 but discards `pointer_key`. |
| **S-2** | **Server + App** (`restaurant_pos`) | **`later`** *(recommended pre-scale)* | `0177_menu_publish.sql` (`menu_inputs`), `menu_snapshot_builder.dart:1045-1098` | Emit additive optional `currency` (from `tenant_settings.key='currency'`, default `'ج.م'`) and `business_type` (`RESTAURANT`\|`RETAIL`\|`ALL`) in `index.json` so non-EGP or RETAIL tenants automatically show the right currency symbol and catalog wording. v1 safely defaults to `ج.م`/`EGP` and neutral labels. |
| **S-3** | **Server + App** (`restaurant_pos`) | **`later`** *(needed for >6-category item WhatsApp previews)* | `menu_snapshot_builder.dart:1095-1098` | Emit additive optional `item_shard: { [itemId]: shardHash }` in `index.json` (~24 B/item, still `schema: 1`) so item-URL WhatsApp previews resolve in 1 cached shard fetch even for 2,000-item catalogs (and instant search opens unloaded items in 1 hop). |
| **A-2** | **Flutter App** (`restaurant_pos`) | **`later`** *(recommended polish)* | `menu_place_identity_section.dart:157-158`, `phone_menu_place_and_language_pages.dart` | Add save-time WCAG contrast preview/warning on `identity.primary` and `identity.accent` by reusing `MenuQrRgb.contrastWith` (`menu_qr_style.dart:113-130`). `menu_eldaleel` enforces runtime contrast safety regardless. |
| **A-3** | **Flutter App** (`restaurant_pos`) | **`later`** | `menu_snapshot_builder.dart:840-842`, `menu_settings_models.dart:1497-1503` | Resolve item-image inheritance vs `hidden_fields` bit 32: either resolve `ITEM → CATEGORY` in `MenuSnapshotBuilder` before applying bit 32 (keeps `schema: 1` byte-compatible) OR emit `hide_img: true`, and expose bit 32 in `kMenuHiddenFieldOptions` if owners should toggle per-item image hiding. |
| **S-4** | **Server + App** (`restaurant_pos`) | **`later`** | `menu_snapshot_builder.dart:1069-1070` | Emit optional `display.average_price: true` in `index.json` when `kind === 'MERGED'` and `average_price_enabled === true` so the web page automatically renders the R3.2 average-price hint. |
| **S-5** | **Server** (`restaurant_pos`) | **`later`** | `workers/menu/src/index.ts:265`, `0175_menu_reports.sql` | If Reports should separate table-QR (`?s=t`) vs receipt-QR (`?s=r`) traffic (proposed in `plan_electronic_menu.md` Premium QR §5), extend Worker `src` allowlist beyond `qr\|link\|domain`. In v1, the web page maps `?s=t`, `?s=r`, and `?src=qr` all to `"qr"`. |
| **X-1** | **Server + App + Admin** (all 3) | **`later`** *(when multi-theme / occasions launch)* | `menu_subscriptions`, `menu_config_save`, `MenuSnapshotBuilder`, `menu_publish.ts`, Section H, `eldaleel_admin` `tenant_menu_forms.dart` | Implement the `theme_entitlements` + `settings.theme` pipeline described in §2.4 and §3.2 (emitted in both `index.theme` and `pointer.theme` for zero-waterfall preloading). |
| **A-4** | **Flutter App** (`restaurant_pos`) | **`later`** | `offers` table, `settings.place`, `menu_settings_formatters.dart:46-52` | Optional future L2 polish: add `offers.name_l2` and optional `{ar, l2}` on `place.{name, address, price_note}` (currently single-string in snapshot); add `'ALREADY_CURRENT' => 'محدّث بالفعل'` to `menuPublishStatusAr`. |

---

## 5. Committed Web Execution Phase List (N = 5)

**Why N = 5:** The web app splits cleanly into 5 separable risk and review boundaries: (1) load-bearing foundation/data/tokens/lint before any visual styling exists, (2) an explicit owner-led visual design-direction gate comparing 2–3 complete directions so visual aesthetics are never guessed blindly, (3–4) diner screens split into Browse/Discovery vs Item Detail/WhatsApp Cart so neither phase exceeds a single high-quality run, and (5) Cloudflare deployment + WhatsApp OG preview Worker + quality audit. Merging any two would either mix architectural and aesthetic risk or produce an oversized UI pass.

| Phase | Name | Scope & Deliverables | Difficulty & Size | Suggested Model |
|---|---|---|---|---|
| **Phase 1** | **Core Foundation, Data Engine, Tokens Contract & Lint Guard** | Replace starter template; create `src/styles/tokens.css` (all §2.1 roles with neutral gray placeholders + Tailwind 4 `@theme inline` + `[data-theme]`/`[data-occasion]` cascade); dual-mode `applyCustomerIdentity` + WCAG contrast guard; ESLint + CSS lint rules banning raw color/font literals; self-hosted font loader scaffold (`src/styles/fonts.ts`, remove Google Geist); versioned snapshot decoders (`pointer`, `index`, `shard`, `availability`, `hostMap`, schema compatibility guards); R2 fetch engine (parallel `index` + `availability`, lazy shard loader, alias redirects, `visible_windows` & `offer_tl` evaluators, O-7 merged availability, Arabic search normalizer); History SPA router (`/<slug>`, `/<slug>/item/<id>`, draft `~<token>`/`?draft=`, custom host); i18n/RTL core (`ar`/`l2`, dynamic `dir`/`lang`, tag translations); Beacon v1 batcher (`POST /b`, Cairo-day `v`+`nd`, 21-bucket `wa.vb`); Theme Registry + lazy shell boundary + `<OccasionLayer>` slot; neutral `STOPPED`/404/error screens + draft preview banner. | **Medium–High** (load-bearing architecture, zero final art) | **High-reasoning frontier model** (e.g., Claude Opus / Gemini Pro High) |
| **Phase 2** | **Visual Design Direction (Owner-Led Gate)** | Following `frontend-design`, `emil-design-eng`, and `ui-ux-pro-max` (and strictly independent of El-Daleel POS & admin): build **2–3 complete, visually distinct interactive directions** rendered on a realistic bilingual fixture snapshot (covering photos, photo-less rows, variants, extras, crossed-out auto-discounts, all offer kinds, limited/unavailable badges, merged branches, and diverse customer primary/accent colors). Compare palette, curated self-hosted Arabic+Latin font pair, gradients, typography hierarchy, card/row anatomy, hero style, illustrations, motion language, and customer-color mode (Direct vs Derived). Owner reviews visually and locks ONE winning direction; write real values into `src/styles/tokens.css` and commit chosen `.woff2` font files. | **Medium** (creative direction & visual prototyping) | **Top frontend/creative model** (e.g., Claude Opus / Gemini Pro High) |
| **Phase 3** | **Menu Browsing Experience Screens** | Build the locked v1 theme variant (`src/themes/variants/default/`) using Phase 1 engine + Phase 2 tokens: Branded Hero/Header (3:1 cover, 1:1 logo, open/closed status from `place.hours`, language switcher when `l2` exists, branch switcher on `MERGED`, optional gated non-item ambient visual); Sticky Category Bar (scroll-spy, type grouping when >1 type, `visible_windows` filtering); Instant Search (against `index.search` with Arabic fold, no-result state); Offers Strip (active-window filtering across all 6 offer kinds); Catalog Grid & Photo-less List Rows (`-t.jpg` uniform 1:1 cards, clean text rows when no photo, crossed-out `offer_tl` prices, availability badges respecting `hide_badge` & `display.show_limited`, translated tags, `content-visibility: auto`); Venue Info Sheet/Footer (address + map link, phones, full weekly hours, socials, `price_note`). | **High** (core responsive RTL/LTR UI, performance & a11y) | **Top frontend implementation model** (e.g., Claude Sonnet / Opus or Gemini Pro High) |
| **Phase 4** | **Item Detail Sheet, Shareable Item URLs & WhatsApp Order Tray** | One-tap Item Detail Sheet/Modal synced to `/<slug>/item/<itemId>` (and custom host `/item/<itemId>`): progressive `-t.jpg` → `-f.jpg` hero photo (respecting `Save-Data`), full description, allergens advisory, variant picker with per-variant prices/offers/availability, extras multi-select, MERGED per-branch price view, native Web Share / copy item URL button, unavailable-item demand tracking; Client-side WhatsApp Order Tray (enabled only when `ordering.mode === "WHATSAPP"` and `ordering.number` present): add/edit/remove items, live subtotal, availability freshness check on tray open, localized Arabic/L2 WhatsApp message formatter opening `wa.me`, exact 21-bucket `wa.vb` + `wa_item` beacon flush before navigation. | **Medium** (interactive state, deep-link sync, modal a11y, cart math) | **Balanced coding model** (e.g., Claude Sonnet / Gemini Pro) |
| **Phase 5** | **Cloudflare Deploy, WhatsApp Link Previews Worker & Hardening** | Configure Cloudflare Workers Static Assets (`menu.eldaleel.online`, `out/`, `not_found_handling: "single-page-application"`, `run_worker_first` excluding static asset paths); implement crawler-only `HTMLRewriter` Worker for WhatsApp/social OG tags on menu & item URLs (plus custom hosts once S-1 is applied, with `caches.default` caching and safe handling of stopped/expired/draft pointers); deploy and verify live DNS/TLS/caching headers; execute full review checklists from `accessibility`, `core-web-vitals`, `performance`, and `web-design-guidelines` (weak-network throttle, real WhatsApp preview check, custom-domain check, beacon → AE check, repeat-visit zero-flash check, lint token-ban check). | **Medium** (Cloudflare Workers + `HTMLRewriter` + production QA) | **Balanced engineering model** (e.g., Claude Sonnet / Gemini Pro) |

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
| 14 | **Draft web preview URL not exposed in Flutter UI** | §7.9 (L456): draft pointer opens in public page via preview link | `menu_publish.ts:289` returns `pointer_key`, `0180:174` strips `draft_token` from `config_get`, and `menu_publish_service.dart:621-645` ignores `pointer_key` | Web supports `/<slug>?draft=<token>` & `/<slug>~<token>` in Phase 1; Flutter button logged as A-1 |
| 15 | **R2 `HEAD` vs ranged `GET` & migrations `0172..0183`** | §7.4 says `HEAD`; §6.5 lists `0172..0175` | `_shared/r2_menu.ts:217-238` uses 1-byte ranged `GET` (Edge `HEAD` quirk); actual menu migrations span `0172`–`0183` incl. per-menu pointer repair (`0183`) and newest-first landing (`menu_landing_days.ts`) | Informational (server-only); no web impact |
| 16 | **`AGENTS.md` language assumption** | `menu_eldaleel/AGENTS.md:34` said "Arabic-first with RTL default and an Arabic/English switch" | Snapshot supports Arabic + configurable `l2` (`en`/`fr`/`de`/`tr`/`es` or any `[a-z]{2,3}`), and `lang.default` may be `"ar"` or `"l2"` (`menu_snapshot_builder.dart:558-562, 1040-1043`) | Fixed in `AGENTS.md` alongside this plan |
