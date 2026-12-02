---
name: menu-pitfalls
description: Read before building or changing any template or screen of the public menu page: confirmed problems from earlier phases and the checks that prevent repeating them.
---

# Menu pitfalls

Confirmed problems from earlier phases. Each entry: rule - what happened - how to check.

## Data and routing

1. **Never hardcode a screen that intercepts valid slugs.**
   - What happened: a hardcoded not-found screen in `app/not-found.tsx` stopped `MenuApp` from mounting on `/<slug>`, so a valid published menu showed "menu not found".
   - Check: after any routing or data change, open a real published slug.
2. **Run on real published data early.**
   - What happened: the first run on real published data came late.
   - Check: open a real published menu (`localhost:3000/<slug>`) after any data-engine change and in every template phase. The dev fixture page shows `design.html` demo text by design.
3. **The page can only show what the snapshot carries.**
   - What happened: the live menu once showed only 5 of 20 items because the app's snapshot builder dropped items with no sub-category.
   - Check: when the page shows fewer items than the POS, check the snapshot builder first. Test every template with items that have no sub-category, no photo, are sold out, have long names, and with many items.
4. **Every plan promise is checked by name at phase close.**
   - What happened: the plan promised an offline cached-data fallback, but the engine kept snapshots in memory only. It was noticed only after the phase.
   - Check: walk the plan's promises by name at phase close. Current state: data cache in IndexedDB (up to 3 menus); a fully offline fresh open is not covered because the plan has no service worker.
5. **The header shows the business name.**
   - What happened: the header showed the menu name instead of the business name.
   - Check: the chain is place and identity name, then Settings restaurant name, then menu title.
6. **Show only valid offers.**
   - What happened: drawn competitions, disabled and archived offers must never appear. The app's offer count includes archived ones, so a count mismatch is not a bug until checked.
   - Check: compare the page's offers with the POS's valid offers, not with the app's count. `design.html` offers are display ideas only; do not build menu displays for offer types the POS does not have (category-wide percent, recurring daily timed).
7. **Availability stamps follow the POS.**
   - What happened: a stuck sold-out stamp came from stale stock state in the eldaleel-menu Worker after `business_type` changed.
   - Check: after changing business type or stock mode, verify availability stamps against the POS.

## Layout and responsive

8. **Design every breakpoint on purpose.**
   - What happened: responsive was first done for phone only.
   - Check: phone under 768 unchanged, tablet 768-1099, desktop 1100 and up. Desktop is not a scaled phone. Check 320, 375, 768, 1100 and 1280+ wide.
9. **Compact, consistent cards.**
   - What happened: grid cards stretched to the tallest neighbour and oversized photos made desktop look sparse.
   - Check: compact consistent card heights with no stretch, and small fixed thumbnails (72-96px) for items with photos.
10. **One section header.**
    - What happened: the page chip floated far from the section title.
    - Check: title, count and page chip stay together in one section header.
11. **No native horizontal scrollbars on strips.**
    - What happened: native horizontal scrollbars on strips (offers, category bar) looked broken.
    - Check: hidden at every width; phone uses swipe; tablet/desktop use RTL-aware arrow buttons only when content overflows.
12. **The cover shares one center axis.**
    - What happened: on a real phone the cover frame was off-center, with a long place name exposing it.
    - Check: the cover's frame lines, logo, place name, chips and open button share one horizontal center with zero horizontal overflow from 320 to 1280, RTL and LTR; the place name stays on at most two centered lines. Always keep a long-name fixture and check on a real phone width.
13. **Never state a size without measuring.**
    - What happened: plan size estimates were wrong (framework JS measured 131.6 KB vs about 100 guessed).
    - Check: measure before stating a size. Raise a budget only through a reported edit in the plan, and record each template's measured sizes in section 9.5.

14. **Desktop is a website, not a phone column (from W6).**
    - Rule: from the universal template on, `design.html` binds the phone design and visual identity only; tablet and desktop are designed per template as a full-width website layout that uses the screen width. The restaurant template stays as accepted.
    - Check: at 1280+ wide the page uses the width, not a centered phone-width column.
15. **A new snapshot field is read in the same phase.**
    - What happened: the X6 second-language fields (offer `sub`, place `name_l2` / `address_l2` / `price_note_l2`) were added by the app but the web decoder and shared ui were missed.
    - Check: when the app adds a snapshot field, the same phase updates the web decoder and the shared ui to read it.
16. **Check caching and purges with the browser's Origin header.**
    - What happened: Phase 1 checked purge-to-fresh with plain `curl` (no `Origin`) and passed, but Cloudflare keeps one edge copy per `Origin` value and the purge cleared only the no-Origin copy, so browsers stayed stale for up to 2 h.
    - Check: every cache or purge check sends `Origin: https://menu.eldaleel.online` and `Origin: http://localhost:3000`, never plain curl alone; after any caching or purge change, also re-fetch after more than 30 s. A purge that clears only the no-Origin copy is not a fix.
17. **Item names follow the published page's name rule.**
    - Rule: Any screen or report that shows an item name must use the same name rule as the published page (display name per branch scope; shared item tenant-wide in merged menus), resolved at read time, never from the base product name or stored copies. The same applies to variant names: read them from catalogNames, never from the base variant name.
18. **Never crop 1:1 item photos into landscape containers — and never pillarbox them with `max-height`.**
    - What happened: item photos in the snapshot contract are strictly POS-cropped 1:1 (`480×480` `-t.jpg`, `1080×1080` `-f.jpg`). First, landscape boxes with `object-fit: cover` sliced off the top/bottom of dishes; later, capping a full-width `width: 100%; aspect-ratio: 1 / 1` mobile sheet frame with `max-height: 46dvh` / `52dvh` turned it back into a wide landscape box (`width > max-height`), causing `object-fit: contain` to paint empty white side bars on both left and right edges.
    - Check: every item photo container across every template (list thumbs, featured/hero cards, top strips, and item detail sheets/dialogs) uses a true `1:1` frame (`width: 100%; aspect-ratio: 1 / 1` with NO `max-height` override on full-width mobile sheets, letting the sheet scroll vertically) with `object-fit: contain` and matching 1:1 `width`/`height` attributes, so every 1:1 photo fills the full width edge-to-edge with zero side bars and zero cropping.
19. **Sync every new template's brand colors into the POS color presets.**
    - What happened: the restaurant («سُفرة») template's default brand colors (`#B8104A` primary and `#FFB020` accent — the «افتح المنيو» button color) were missing from `kMenuColorPresets` in the Flutter POS app, so picking from the POS swatches could not reproduce the template's intended palette.
    - Check: whenever creating or shipping any new template/design, inspect `kMenuColorPresets` in `D:\works\RestaurantPOS\flutter\restaurant_pos\lib\features\menu\data\menu_media_place_models.dart` (used by both desktop and phone Place & Identity color pickers) and verify that the template's default `primary` and `accent` colors from `design.html` / `tokens.css` are present; add any missing colors automatically (keeping index `0` `#1E3A5F` unchanged).
20. **Never parse CSS `--dur-*` tokens with raw `parseFloat()`.**
    - What happened: LightningCSS/Next.js minifies CSS time values like `820ms` → `.82s` and `1150ms` → `1.15s`. Calling `parseFloat()` on `.82s` returned `0.82` milliseconds instead of `820`, making every WAAPI animation (`coverOpen`, `pageTurn`, `langFlip`, `sheet`, `flyTo`, `priceRoll`) finish invisibly in under 1 ms.
    - Check: always read CSS duration tokens through `tokenMs(name, fallback)` from `src/core/motion.ts` (which multiplies `s` values by 1000).
21. **Port template components from design.html, then compare screenshots.**
    - Rule: Template components are ported from design.html markup and CSS as they are, and a template phase is not closed until screenshots of design.html and of the page at 390 and 1280 have been compared and every implementation difference fixed; data the snapshot lacks is hidden and listed as a gap, never invented.
    - Check: run `node scripts/shots.mjs <steps.json>` for design.html (`#restaurant`) and the dev fixture, compare row heights and widths, and list accepted deviations in the phase report.
22. **Never use `direction: ltr; text-align: start` on stretched value rows inside RTL info cards.**
    - What happened: in the footer/back-cover venue info card (`.info`), phone numbers and Wi-Fi passwords (`.info__val--ltr`) had `direction: ltr; unicode-bidi: isolate; text-align: start` inside a flex column whose children stretched to 100% width; in RTL, `text-align: start` resolved to the element's own LTR `left`, flinging phone numbers and passwords to the far left away from their icon and Arabic label, while the hours label sat above the clock icon center.
    - Check: in every template's venue info card / footer rows, keep the text column (`align-items: flex-start`), give nested full-width lists (`.hours`) explicit `width: 100%`, align wrapped LTR values to the page's start edge (`:root[dir="rtl"] .info__val--ltr { text-align: right }`) without using `text-align: start` on a `direction: ltr` element, vertically align top-aligned row labels with their icon (`min-height: var(--icon)`), and verify phone/Wi-Fi/address/hours alignment in both RTL and LTR screenshots.

23. **Write `backdrop-filter` unprefixed only.**
    - What happened: with both `backdrop-filter` and `-webkit-backdrop-filter` written, LightningCSS (Next build) kept only the `-webkit-` form, so Chrome showed no blur on the header and category bar (universal c187beb, restaurant 640ca69).
    - Check: write `backdrop-filter` once, unprefixed, in template CSS. Grep the built CSS for the unprefixed form (a plain `backdrop-filter` grep also matches `-webkit-backdrop-filter`, which Chrome ignores), and read the computed `backdrop-filter` of the element in headless Chrome, not only the source.
24. **Desktop and tablet are redesigned from measured widths, not guessed ones (universal, after the W7 review).**
    - What happened: the first desktop layout capped the container near 1320 px with a 248 px sidebar, a 340 px panel and big gaps, so the content column was only about 590 px: two columns of huge 1:1 photos, a squeezed offers strip (the 3D drum lost its depth) and a heavy checker block behind the active category.
    - Rule: container up to 1680 px with 24-32 px side padding; full-width sticky top bar (brand, wide search, language and order button); hero across all columns; sidebar about 224/260 px and order panel about 320/380 px (narrower between 1100 and 1279); the content grid is `auto-fill` with a 180-200 px minimum so there are no empty cells; the content column is a container and below 560 px the list is one column; the active category is a solid brand block with white text, never a pattern behind a label; the panel list scrolls inside while total, notes and buttons stay pinned; the tablet order opens as a 420 px side drawer on the panel side (left in RTL).
    - Check: before and after screenshots at 820, 1024, 1100, 1280, 1440, 1920 and 2560, RTL and LTR, on the fixture, on real data and on the 630-item fixture. Record per width: horizontal overflow (0), grid columns, and the content column width. Do the column arithmetic (container minus pads, sidebar, panel and gaps) before styling. Phone (320 and 390) is compared by pixel difference against the earlier captures, and new rules sit inside `min-width` media queries so the phone cannot change.
25. **A drum of few faces needs slots, and any width change needs a re-layout.**
    - What happened: with 2-5 offers the prism showed single cards that vanished and reappeared; later the face width changed at a breakpoint but the drum geometry was stale.
    - Check: the prism uses at least 6 slots (faces repeat), and it measures its width again when its box is resized (ResizeObserver) and when the page direction flips. Test with 1, 2, 3, 8 and 12 offers.
26. **Deploy from a clean checkout when another tool has uncommitted edits.**
    - What happened: another tool was editing `strip.tsx`, `kit.tsx` and the CSS in the same worktree, so a normal build would have shipped its half-done work.
    - Check: `git status` before building; if foreign edits exist, build and deploy from a throw-away export of committed HEAD (`git archive HEAD`) unpacked into a temp folder outside the project (copy `node_modules` with a real copy, a junction fails in Turbopack); never edit that folder and delete it right after the deploy; list the foreign files in the report without staging, reverting or shipping them.
27. **Variants replace the parent price; every surface reads `variants` before `item.price`.**
    - What happened: in the POS (`has_variants = true`), parent `products.price` is ignored and is never a "main size" (on «عصير مانجو», entering `80` as parent price plus 1 variant «صغير» `70` created only 1 variant row, not two sizes). Meanwhile `MenuSnapshotBuilder._topCard` and `worker/index.ts:formatPriceLabel` both read `item.price` ahead of `item.variants`, publishing the dead parent price (`80`, `131.28`, or `0` on new variant products) in «الأكثر طلبًا» cards and WhatsApp OG link previews. Retail shelf radios depend on every selectable size/pack being an explicit `product_variants` row and every price surface resolving from `variants` first.
    - Check: whenever `item.variants` is non-empty, compute displayed price, `top.items[].price`, and Worker OG price labels strictly from `variants` (falling back to `item.price` only when `variants` is empty), never synthesize a size from `item.price`, and verify with 1 variant, 2+ variants of different prices, 3+ variants, and `item.price = 0` on both phone and desktop (plus WhatsApp-UA OG check).

28. **Never measure right after a style write while the `none` motion tier is on.**
    - What happened: the `none` tier (and `prefers-reduced-motion`) sets `transition-duration: 1ms !important` on every element, and `transition-property` defaults to `all`, so any property written from JS (an SVG label's `font-size` in the retail PackArt fit) is mid-transition when read back: `getComputedTextLength()`, `getBBox()` and `getComputedStyle()` returned the old size and the label overflowed (W8).
    - Check: measure the element as it is now and scale the result instead of writing then reading, or exempt the measured element from transitions with a selector that outranks the tier rule; test the measurement under `?motion=none` and `?motion=full`.
29. **Stick strictly to design card sizes and inter-element spacing, and never reserve dead space for absent optional fields.**
    - What happened: on real production menus where items have short 1-line names, no description/meta, and no promo/low-stock tab, the retail shelf card stacked `min-height: 2.8em` on `.rt-prod__name`, an always-rendered empty `.rt-prod__meta` with `min-height: 1.6em`, and `margin-top: 22px` on `.rt-label` (intended only for optional `عرض`/`آخر قطع` tabs), leaving ~62 px of wasted blank space between the item name and its price label.
    - Check: match every template's card proportions and element gaps from `design.html` precisely without drifting, never hold fixed `min-height` or badge/tab clearance for optional text or badges when absent, align sibling cards in the same row via `align-items: stretch` + `margin-bottom: auto` on the info block, and verify rendered screenshots on real production menus with short 1-line names and no descriptions (phone and desktop), not only demo fixtures where every slot is filled.
29. **Stick strictly to design card sizes and inter-element spacing, and never reserve dead space for absent optional fields.**
    - What happened: on real production menus where items have short 1-line names, no description/meta, and no promo/low-stock tab, the retail shelf card stacked `min-height: 2.8em` on `.rt-prod__name`, an always-rendered empty `.rt-prod__meta` with `min-height: 1.6em`, and `margin-top: 22px` on `.rt-label` (intended only for optional `عرض`/`آخر قطع` tabs), leaving ~62 px of wasted blank space between the item name and its price label.
    - Check: match every template's card proportions and element gaps from `design.html` precisely without drifting, never hold fixed `min-height` or badge/tab clearance for optional text or badges when absent, align sibling cards in the same row via `align-items: stretch` + `margin-bottom: auto` on the info block, and verify rendered screenshots on real production menus with short 1-line names and no descriptions (phone and desktop), not only demo fixtures where every slot is filled.
30. **Never call imperative `.remove()` on a React-owned DOM node inside an animation callback.**
    - What happened: `retail/anim.ts` `lidOpen()` called `lid.remove()` after the 960 ms kraft-lid animation finished, detaching `.rt-lid` behind React's back; when VW later swapped sibling `<img>` nodes inside `.rt-sheet__media` (`SwapMedia`), React called `insertBefore(..., rtLid)` and crashed with `NotFoundError: insertOrAppendPlacementNode`.
    - Check: let React unmount animated overlays via an `onDone` callback (`setState(false)`) or hide via `style.display = 'none'` without removing the node, and test sibling DOM updates (e.g., variant switches) after entry animations finish under `?motion=full`.

## Phase-close checklist

- [ ] A real published menu opened at phone width and desktop width, Arabic RTL and English LTR.
- [ ] Edge data checked: long names, no photo, no sub-category, sold out, many items.
- [ ] Item photos verified uncropped (1:1 framing) in lists, featured cards, and item detail sheets on phone and desktop.
- [ ] Venue info / footer card rows (address, phone + WhatsApp, Wi-Fi + copy, hours) verified aligned beside their icons in both Arabic RTL and English LTR (no LTR value pushed to the opposite edge).
- [ ] Every new template's default `primary` and `accent` brand colors verified present in `kMenuColorPresets` (`D:\works\RestaurantPOS\flutter\restaurant_pos\lib\features\menu\data\menu_media_place_models.dart`) and added if missing.
- [ ] Tablet and desktop checked at 820, 1024, 1100, 1280, 1440, 1920 and 2560 (RTL and LTR, real data, 630 items): zero overflow, no empty grid cells, sticky sidebar and panel scroll inside, active category legible, phone pixel-identical.
- [ ] Built CSS grepped for `backdrop-filter` and blur confirmed in Chrome.
- [ ] No horizontal overflow and no native scrollbars.
- [ ] Measured sizes recorded; every plan promise checked by name.
- [ ] Only valid offers shown.
- [ ] The report lists every doc edit made.
