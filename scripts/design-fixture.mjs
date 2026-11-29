#!/usr/bin/env node
/**
 * Converts the restaurant path's DEMO data in design.html into snapshot-shaped
 * JSON for the dev fixture page (plan §9.6). Run once per template phase:
 *     node scripts/design-fixture.mjs > dev/fixtures/restaurant.json
 *
 * Shapes follow plan_electronic_menu.md Appendix A (pointer, index, shards,
 * availability) plus the additive optional fields the plan schedules in X1
 * (place.tagline / wifi / latin / monogram, category `icon`). What the
 * contract cannot express is converted to the nearest real shape and listed
 * in `_conversion`. No DEMO image is copied: `img` paths are placeholders the
 * fixture page never fetches.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const html = readFileSync(new URL('../design.html', import.meta.url), 'utf8');
const slice = (from, to) => {
  const a = html.indexOf(from);
  const b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`design.html marker not found: ${from}`);
  return html.slice(a, b);
};
const demoSrc = slice('const DEMO_RESTAURANT', '/* =========================================================================\n   6.4 STATE');
const themesSrc = slice('const THEMES', 'let devTheme');
const configSrc = slice('const CONFIG', '/* =========================================================================\n   6.2 I18N');
const ctx = { U: (id) => `demo:${id}` };
const demo = vm.runInNewContext(
  `${configSrc}\n${demoSrc}\n${themesSrc}\n({ CONFIG, DEMO_RESTAURANT, DEMO_CATEGORIES, DEMO_ITEMS, DEMO_OFFERS, THEMES })`,
  ctx,
);
const { CONFIG, DEMO_RESTAURANT: R, DEMO_CATEGORIES: CATS, DEMO_ITEMS: ITEMS, DEMO_OFFERS: OFFERS, THEMES } = demo;

// ── ids (shape of real public ids: /^[a-z2-7]{13}$/, menu_key /^[0-9a-f]{20}$/) ──
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
function publicId(kind, key) {
  const bytes = createHash('sha256').update(`fixture:restaurant:${kind}:${key}`).digest();
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5 && out.length < 13) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    if (out.length === 13) break;
  }
  return out;
}
const hash16 = (obj) => createHash('sha256').update(Buffer.from(JSON.stringify(obj), 'utf8')).digest('hex').slice(0, 16);
const MENU = 'f1c7a0000000000000a1';
const BRANCH = publicId('branch', 'main');
const TYPE = publicId('type', 'menu');
const id = { cat: (c) => publicId('cat', c), item: (i) => publicId('item', i), variant: (i, v) => publicId('var', `${i}:${v}`),
  extra: (i, a) => publicId('extra', `${i}:${a}`), offer: (o) => publicId('offer', o) };

// ── helpers ──
const text = (o) => (o ? { ar: o.ar, ...(o.en ? { l2: o.en } : {}) } : undefined);
const TAG = { best: 'الأكثر مبيعاً', new: 'جديد', spicy: 'حار', veg: 'نباتي' }; // kMenuPredefinedTags
const norm = (s) => (s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا')
  .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
const TIMED_TO = '2030-12-31T21:59:59Z'; // fixed so the file is deterministic; the page may shift it
const applyDiscount = (v, d) => (d.type === 'percent' ? Math.round(v * (1 - d.value / 100)) : Math.max(0, v - d.value));

// Offers → contract cards (Appendix A "Offer card"). Item-level and category-level
// percent/fixed discounts become DISCOUNT_AUTO cards + offer_tl on the items.
const cards = [];
const discountOf = new Map(); // item id → { type, value, offerId, to }
for (const o of OFFERS) {
  const oid = id.offer(o.id);
  if (o.type === 'percent' || o.type === 'timed') {
    const card = { id: oid, kind: 'DISCOUNT_AUTO', title: { ar: o.title.ar }, discount: { kind: 'PERCENT', value: o.value } };
    if (o.type === 'timed') card.window = { to: TIMED_TO };
    cards.push(card);
    for (const it of ITEMS.filter((i) => i.cat === o.scope?.cat)) discountOf.set(it.id, { type: 'percent', value: o.value, offerId: oid, to: card.window?.to ?? null });
  } else if (o.type === 'combo') {
    cards.push({ id: oid, kind: 'COMBO', title: { ar: o.title.ar }, combo: { price: o.price,
      items: o.items.map((x) => {
        const it = ITEMS.find((i) => i.id === x.id);
        const large = it.variants?.options.find((v) => v.id === 'l');
        return { item: id.item(x.id), ...(large ? { var: id.variant(x.id, 'l') } : {}), qty: x.qty };
      }) } });
  } else if (o.type === 'bxgy') {
    const first = ITEMS.find((i) => i.offer === o.id);
    cards.push({ id: oid, kind: 'GIFT', title: { ar: o.title.ar },
      gift: { trigger: { item: id.item(first.id), qty: o.buy }, reward: { item: id.item(first.id), qty: o.get } } });
  } else if (o.type === 'threshold') {
    cards.push({ id: oid, kind: 'SPEND_THRESHOLD', title: { ar: o.title.ar }, spend: { min: o.threshold, reward: { external: o.gift.ar, qty: 1 } } });
  }
}
for (const it of ITEMS.filter((i) => i.discount)) {
  const oid = id.offer(`item-${it.id}`);
  cards.push({ id: oid, kind: 'DISCOUNT_AUTO', title: { ar: `خصم على ${it.name.ar}` },
    discount: { kind: it.discount.type === 'percent' ? 'PERCENT' : 'FIXED', value: it.discount.value, item: id.item(it.id) } });
  discountOf.set(it.id, { ...it.discount, offerId: oid, to: null });
}
cards.sort((a, b) => a.id.localeCompare(b.id));

// Extras: the design attaches add-ons per item; the contract lists extras in the index.
const extras = [];
const itemShape = (it) => {
  const d = discountOf.get(it.id);
  const tl = (price) => (d ? [{ from: null, to: d.to, price: applyDiscount(price, d), offer: d.offerId }] : undefined);
  const tags = [...(it.signature ? ['اختيار الشيف'] : []), ...(it.badges || []).map((b) => TAG[b]).filter(Boolean)];
  const out = { id: id.item(it.id), name: text(it.name), ...(it.desc ? { desc: text(it.desc) } : {}) };
  if (it.img) out.img = { t: `i/${MENU}/${out.id}-t.jpg`, f: `i/${MENU}/${out.id}-f.jpg` }; // placeholder path only
  if (it.variants) {
    out.variants = it.variants.options.map((v) => ({ id: id.variant(it.id, v.id), name: text(v.name), price: v.price, ...(tl(v.price) ? { offer_tl: tl(v.price) } : {}) }));
  } else {
    out.price = it.price;
    if (tl(it.price)) out.offer_tl = tl(it.price);
  }
  if (it.addons) {
    out.extras = it.addons.options.map((a) => {
      const eid = id.extra(it.id, a.id);
      extras.push({ id: eid, name: text(a.name), price: a.price });
      return eid;
    });
  }
  out.stock_tracked = false;
  if (tags.length) out.tags = tags;
  return out;
};

const shards = {};
const categories = CATS.map((c) => {
  const shard = { schema: 1, cat: id.cat(c.id), part: 0, items: ITEMS.filter((i) => i.cat === c.id).map(itemShape) };
  const h = hash16(shard);
  shards[h] = shard;
  return { id: id.cat(c.id), type: TYPE, name: text(c.name), icon: c.icon.replace(/^c-/, ''), shards: [h] }; // contract icon ids (X1 A-7): the sprite symbol is c-<id>
});
extras.sort((a, b) => a.id.localeCompare(b.id));

const hours = Object.fromEntries(R.hours.map((h, day) => [String(day), [{ from: h.from, to: h.to }]]));
const index = {
  schema: 1, menu: MENU, kind: 'BRANCH', lang: { default: 'ar', l2: 'en' },
  place: {
    name: R.name.ar, address: R.address.ar, hours, phones: [R.phone.replace(/\s/g, '')],
    socials: { facebook: 'https://www.facebook.com/', instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/' },
    price_note: 'كل الأسعار بالجنيه المصري وشاملة الضريبة.',
    tagline: text(R.tagline), wifi: { name: R.wifi.name, pass: R.wifi.pass }, latin: R.name.en, monogram: R.monogram.ar,
  },
  identity: { primary: THEMES.karkade['--brand-primary'], accent: THEMES.karkade['--brand-accent'] },
  ordering: { mode: 'WHATSAPP', number: CONFIG.whatsapp },
  branches: [{ id: BRANCH, name: 'الفرع الرئيسي' }],
  types: [{ id: TYPE, name: { ar: 'المنيو', l2: 'Menu' } }],
  categories, extras, offers: cards,
  search: Object.fromEntries(ITEMS.map((i) => [id.item(i.id), norm(`${i.name.ar} ${i.name.en}`)]).sort(([a], [b]) => a.localeCompare(b))),
};
const indexHash = hash16(index);
const availability = { seq: 1, items: Object.fromEntries(ITEMS.filter((i) => i.availability && i.availability !== 'available')
  .map((i) => [id.item(i.id), i.availability === 'unavailable' ? 'U' : 'L'])), variants: {} };

const fixture = {
  _note: 'DEV ONLY (plan §9.6). Converted from design.html DEMO data by scripts/design-fixture.mjs; never shipped. img paths are placeholders (no DEMO image is copied or fetched).',
  _conversion: [
    'Category-scoped percent offers (o-grill, o-timed) → DISCOUNT_AUTO cards without a target + offer_tl on each item of the category (G-8: the POS discount model targets one item or all).',
    'o-timed daily hours are not expressible (G-9) → window.to fixed at ' + TIMED_TO + '.',
    'o-bxgy "any pizza" → GIFT trigger/reward on the first pizza of the offer.',
    'o-combo "large fries" → COMBO line with the large variant.',
    'o-threshold gift → SPEND_THRESHOLD with an external reward text.',
    'Per-item add-ons → index extras + item extras ids (no max count in the contract).',
    'signature → tag «اختيار الشيف»; badges → the 10 preset tags; availability → a/<branch>.json U/L.',
    'Offer sub-lines and terms are not in the contract (G-7) and are dropped; titles are Arabic only (G-29).',
    'Socials: design links are "#" → generic https placeholders.',
    'place.tagline / wifi / latin / monogram and category icon are the additive fields scheduled in X1.',
  ],
  _devPalettes: THEMES,
  pointer: { schema: 1, menu: MENU, version: 1, published_at: '2026-11-29T00:00:00Z', index: indexHash,
    lang: { default: 'ar', l2: 'en' }, branches: [BRANCH], service: { state: 'ACTIVE', valid_until: '2099-12-31T21:59:59Z' } },
  index,
  shards,
  availability: { [BRANCH]: availability },
};
process.stdout.write(JSON.stringify(fixture, null, 2) + '\n');
