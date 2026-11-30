<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# El-Daleel Public QR Menu — Project Rules

## Purpose

This repository is the public customer-facing QR menu web app for El-Daleel POS, separate from the Flutter POS app. v1 is view-only with a WhatsApp order button; full in-app ordering comes later.

## Hosting and Data

- Next.js static export (`output: 'export'`, unoptimized images) hosted on Cloudflare Workers Static Assets.
- No server runtime, no API routes, no server actions, no middleware, and no ISR.
- The page reads a published menu snapshot JSON from Cloudflare R2; a customer scan must never touch Supabase.
- The snapshot contract lives in Appendix A of `D:\works\RestaurantPOS\flutter\restaurant_pos\plan_electronic_menu.md`.
- Do not enable `cacheComponents`, `partialPrefetching` or PPR in `next.config.ts`: they are incompatible with `output: 'export'` and break the build.

## Consumption and Caching

- Minimize network requests and transferred bytes, and ship minimal client JavaScript.
- Use browser and CDN caching properly (the plan direction is a versioned snapshot file plus a small pointer file); finalize the exact caching strategy later using the plan and Cloudflare skills.

## Language and Layout

- Supports Arabic plus an optional configurable second language (`l2`); `lang.default` may be `"ar"` or `"l2"`, and direction (RTL/LTR) follows the active language.
- In RTL info/footer cards (phone numbers, Wi-Fi passwords, links), keep LTR values aligned to the row's icon/label start edge (`align-items: flex-start` on the text column and `text-align: right` in RTL — never `direction: ltr; text-align: start` on a stretched block) and vertically align row labels and action buttons cleanly beside their icons.
- Mobile-first and fully responsive from phones to wide screens.
- Engineered to load reliably and stay usable on weak networks.

## Design Principles

- Speed first and simplicity throughout: sticky category bar, search, one tap opens an item, and each item has its own shareable URL.
- Large, clear Arabic typography with strong contrast and elegance through restraint.
- Per-restaurant theming driven by menu settings (colors, logo, cover) rather than a fixed generic look; avoid generic AI-template aesthetics.
- Never take visual cues from the El-Daleel Flutter app or the admin dashboard; the menu page has its own independent, modern, animated, illustrated look.
- Menu items use 2D photos, or clean list rows when an item has no photo. Exception: the universal template shows photo-less items as mosaic tiles (restaurant keeps clean list rows).
- 3D/WebGL is allowed only for non-item purposes (hero/brand moments, intro, loading, ambient visuals), never in item lists or item detail galleries. Any 3D must be lazy/dynamically loaded with a static fallback and disabled on weak devices, `Save-Data`, and `prefers-reduced-motion`.
- Keep motion minimal and always respect `prefers-reduced-motion`. Add 3D or motion runtime libraries only when a specific feature requires them.
- `design.html` is the binding visual reference for all templates; reproduce it faithfully, with improvements allowed only if listed in the phase report. Its DEMO data, DEV panel, PathGate and Google Fonts links are never shipped.
- Architecture rule: headless `core/`, shared `ui/`, grouped `templates/<id>/` folders, no barrel files, a component in its own file only when it is reused or large, one SVG sprite per template, and only the selected template loads.

## Skill Order for Frontend Work

1. `frontend-design` sets visual direction and implementation quality.
2. Vercel skills (`vercel-react-best-practices`, `web-design-guidelines`, `vercel-composition-patterns`) govern Next.js correctness and performance.
3. Cloudflare skills (`cloudflare`, `wrangler`) govern hosting, R2, and caching.
4. `ui-ux-pro-max` serves as a UX, accessibility, and spacing checklist and must never override the static-export, speed, or consumption rules.
5. Motion (`gsap-core`, `gsap-scrolltrigger`, `emil-design-eng`) and 3D (`3d-web-experience`, `threejs-react-three-fiber`) skills apply only within the design and 3D rules above.
6. The `accessibility`, `core-web-vitals` and `performance` skills are review checklists for every UI task and sit below the static-export, speed and consumption rules.

## Working Rules

- Read `AGENTS.md` and the relevant project skills before doing UI work.
- Before any template or screen work, read the menu-pitfalls skill and run its phase-close checklist.
- Whenever creating or shipping a new menu template/design, automatically check `kMenuColorPresets` in `D:\works\RestaurantPOS\flutter\restaurant_pos\lib\features\menu\data\menu_media_place_models.dart` (Electronic Menu → Place & Identity color picker) for the template's default `primary` and `accent` colors from `design.html` / `tokens.css`, and add any missing colors (preserving index `0`) so owners can select them without distorting the template's palette.
- Stage only explicit task paths in Git.
- Other tools also edit this repository: leave unrelated modified files untouched and report them.
- Do not add or run automated tests unless explicitly asked.
- Do not start building menu screens, pages, components, or styles until the next explicit instruction.

