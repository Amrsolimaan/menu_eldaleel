#!/usr/bin/env node
/**
 * Converts the retail path's DEMO data in design.html (RT_STORE, RT_AISLES,
 * RT_PRODUCTS, RT_OFFERS, L3121+) into snapshot-shaped JSON for the dev
 * fixture page (plan §9.6):
 *     node scripts/design-fixture-retail.mjs > dev/fixtures/retail.json
 *
 * Shapes follow Appendix A; what the contract cannot express is converted to
 * the nearest real shape and listed in `_conversion`. No DEMO image is copied:
 * items with a photo in the design point at two already-published 1:1
 * renditions of the data host (dev page only, never exported); the others get
 * the PackArt drawing, as in production. Racks are not shipped in retail
 * (owner, 2026-12-01): the design's fashion corner is a normal shelf aisle,
 * its sizes become shelf variants and its colours are dropped.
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
const src = slice('const RT_STORE', '/* =========================================================================\n   R6.3');
const { RT_STORE, RT_AISLES, RT_PRODUCTS, RT_OFFERS, RT_THEMES } = vm.runInNewContext(
  `const U = (id) => 'u:' + id;\n${src}\n${slice('const RT_THEMES', 'let rtDevTheme')}\n({ RT_STORE, RT_AISLES, RT_PRODUCTS, RT_OFFERS, RT_THEMES })`,
  {},
);

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
function publicId(kind, key) {
  const bytes = createHash('sha256').update(`fixture:retail:${kind}:${key}`).digest();
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5 && out.length < 13) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    if (out.length === 13) break;
  }
  return out;
}
const hash16 = (obj) => createHash('sha256').update(Buffer.from(JSON.stringify(obj), 'utf8')).digest('hex').slice(0, 16);
const MENU = 'f1c7a0000000000000c3';
const BRANCH = publicId('branch', 'main');
const norm = (s) => (s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا')
  .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
const IMGS = ['7e50807a4c9f905e', 'bf2d05a9d4b9a302'].map((h) => ({ t: `i/a75b482a3283cae022d5/${h}-t.jpg`, f: `i/a75b482a3283cae022d5/${h}-f.jpg` }));
const L = (t) => ({ ar: t.ar, l2: t.en });
const iid = (p) => publicId('item', p.id);
const cid = (a) => publicId('cat', a);
const ICON = { produce: 'salad', dairy: 'cold', bakery: 'dessert' };
const TYPES = [{ key: 'fresh', name: { ar: 'الطازج', l2: 'Fresh' }, aisles: ['produce', 'dairy', 'bakery'] }, { key: 'home', name: { ar: 'البيت واللبس', l2: 'Home & wear' }, aisles: ['home', 'fashion'] }];
const typeOf = (a) => publicId('type', TYPES.find((t) => t.aisles.includes(a)).key);

// offers → contract cards; aisle-wide percent / timed → DISCOUNT_AUTO + offer_tl on each item of the aisle (G-8)
const cards = [];
const disc = new Map();
const round2 = (n) => Math.round(n * 100) / 100;
const apply = (p, d) => (d.kind === 'PERCENT' ? round2(p * (1 - d.value / 100)) : Math.max(0, p - d.value));
for (const o of RT_OFFERS) {
  const id = publicId('offer', o.id);
  if (o.type === 'percent' || o.type === 'timed') {
    const card = { id, kind: 'DISCOUNT_AUTO', title: L(o.title), sub: L(o.sub), discount: { kind: 'PERCENT', value: o.value } };
    // timed: the fixture page moves `window.to` to now + _rel_to_h hours (live countdown, G-9)
    if (o.type === 'timed') Object.assign(card, { window: { to: '2030-12-31T21:59:59Z' }, _rel_to_h: 29.3 });
    cards.push(card);
    for (const p of RT_PRODUCTS.filter((x) => x.aisle === o.scope.aisle)) disc.set(p.id, { kind: 'PERCENT', value: o.value, id, parent: false });
  } else if (o.type === 'fixed') {
    // a discount on the parent of an item with variants: the POS matches product AND variant exactly
    // (OfferDiscountScope.offerCoversLine), so the builder emits offer_tl on the parent only, none on the variants
    cards.push({ id, kind: 'DISCOUNT_AUTO', title: L(o.title), sub: L(o.sub), discount: { kind: 'FIXED', value: o.value, item: iid(RT_PRODUCTS.find((p) => p.id === o.product)) } });
    disc.set(o.product, { kind: 'FIXED', value: o.value, id, parent: true });
  } else if (o.type === 'bxgy') {
    const it = iid(RT_PRODUCTS.find((p) => p.id === o.product));
    cards.push({ id, kind: 'GIFT', title: L(o.title), sub: L(o.sub), gift: { trigger: { item: it, qty: o.buy }, reward: { item: it, qty: o.get } } });
  } else if (o.type === 'combo') {
    cards.push({ id, kind: 'COMBO', title: L(o.title), sub: L(o.sub), combo: { price: o.price, items: o.items.map((x) => ({ item: iid(RT_PRODUCTS.find((p) => p.id === x.id)), qty: x.qty })) } });
  } else if (o.type === 'threshold') {
    cards.push({ id, kind: 'SPEND_THRESHOLD', title: L(o.title), sub: L(o.sub), spend: { min: o.threshold, reward: { external: o.gift.ar, qty: 1 } } });
  }
}
cards.sort((a, b) => a.id.localeCompare(b.id));

const extras = new Map();
const shape = (p, k) => {
  const d = disc.get(p.id);
  const tl = (price) => (d ? [{ from: null, to: null, price: apply(price, d), offer: d.id }] : undefined);
  const out = { id: iid(p), name: L(p.name), desc: L(p.desc) };
  if (p.img) out.img = IMGS[k % IMGS.length];
  const variants = p.variants?.options.map((v) => ({ id: publicId('var', `${p.id}:${v.id}`), name: L(v.name), price: v.price }))
    ?? p.sizes?.map((s) => ({ id: publicId('var', `${p.id}:${s.id}`), name: { ar: s.name, l2: s.name }, price: p.price, _stock: s.stock }))
    ?? (p.id === 'fs4' ? [{ id: publicId('var', 'fs4:one'), name: { ar: 'مقاس موحّد', l2: 'One size' }, price: p.price }] : null);
  // the parent price of an item with variants is dead in the POS (pitfall 27): fs1 carries 0 to prove the page never shows it
  out.price = variants ? (p.id === 'fs1' ? 0 : p.price) : p.price;
  if (tl(out.price) && (!variants || d.parent)) out.offer_tl = tl(out.price);
  if (variants) out.variants = variants.map(({ _stock, ...v }) => (d && !d.parent ? { ...v, offer_tl: tl(v.price) } : v));
  if (p.addons) out.extras = p.addons.options.map((a) => {
    const eid = publicId('extra', a.id);
    extras.set(eid, { id: eid, name: L(a.name), price: a.price });
    return eid;
  });
  out.stock_tracked = !!p.availability || !!p.sizes;
  if (p.unit === 'kg') out.frac = true;
  const tags = (p.badges ?? []).map((b) => ({ best: 'الأكثر مبيعاً', new: 'جديد' })[b]).filter(Boolean);
  if (tags.length) out.tags = tags;
  return out;
};

const shards = {};
const itemShard = {};
let k = 0;
const categories = RT_AISLES.map((a) => {
  const shard = { schema: 1, cat: cid(a.id), part: 0, items: RT_PRODUCTS.filter((p) => p.aisle === a.id).map((p) => shape(p, k++)) };
  const h = hash16(shard);
  shards[h] = shard;
  for (const it of shard.items) itemShard[it.id] = h;
  return { id: cid(a.id), type: typeOf(a.id), name: L(a.name), ...(ICON[a.id] ? { icon: ICON[a.id] } : {}), shards: [h] };
});
const hours = Object.fromEntries(RT_STORE.hours.map((h, d) => [String(d), [h]]));
const availItems = {};
const availVars = {};
for (const p of RT_PRODUCTS) {
  if (p.availability === 'unavailable') availItems[iid(p)] = 'U';
  else if (p.availability === 'limited') availItems[iid(p)] = 'L';
  for (const s of p.sizes ?? []) if (s.stock !== 'in') availVars[publicId('var', `${p.id}:${s.id}`)] = s.stock === 'out' ? 'U' : 'L';
}
const topIds = ['pr2', 'hm2', 'bk1', 'da1', 'pr3', 'da5'];
const byId = Object.fromEntries(RT_PRODUCTS.map((p) => [p.id, p]));
const topCard = (p) => {
  const it = Object.values(shards).flatMap((s) => s.items).find((x) => x.id === iid(p));
  const price = it.variants ? Math.min(...it.variants.map((v) => v.price)) : it.price;
  return { id: it.id, cat: cid(p.aisle), name: it.name, price, ...(it.img ? { img: it.img } : {}), ...(it.variants ? { has_variants: true } : {}) };
};
const index = {
  schema: 1, menu: MENU, kind: 'BRANCH', lang: { default: 'ar', l2: 'en' },
  place: {
    name: RT_STORE.name.ar, name_l2: RT_STORE.name.en, address: RT_STORE.address.ar, address_l2: RT_STORE.address.en, hours, phones: ['01110000000'],
    socials: { facebook: 'https://www.facebook.com/', instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/', website: 'https://example.com/' },
    price_note: 'الأسعار شاملة الضريبة.', price_note_l2: 'Prices include tax.',
    tagline: L(RT_STORE.tagline), wifi: { name: 'Nakhla-Market', pass: 'nakhla2026' }, latin: RT_STORE.name.en, monogram: RT_STORE.monogram.ar,
  },
  identity: { primary: RT_THEMES.jade['--rt-primary'], accent: RT_THEMES.jade['--rt-accent'] },
  ordering: { mode: 'WHATSAPP', number: '01110000000' },
  business_type: 'RETAIL',
  theme: { id: 'retail' },
  branches: [{ id: BRANCH, name: 'الفرع الرئيسي' }],
  types: TYPES.map((t) => ({ id: publicId('type', t.key), name: t.name })),
  categories, extras: [...extras.values()].sort((a, b) => a.id.localeCompare(b.id)), offers: cards,
  top: { items: topIds.map((id) => topCard(byId[id])), by_cat: { [cid('produce')]: iid(byId.pr2), [cid('home')]: iid(byId.hm2) } },
  search: Object.fromEntries(RT_PRODUCTS.map((p) => [iid(p), norm(`${p.name.ar} ${p.name.en}`)]).sort(([a], [b]) => a.localeCompare(b))),
  item_shard: Object.fromEntries(Object.entries(itemShard).sort(([a], [b]) => a.localeCompare(b))),
};
const fixture = {
  _note: 'DEV ONLY (plan §9.6). Converted from design.html RT_* DEMO data by scripts/design-fixture-retail.mjs; never shipped.',
  _conversion: [
    'Aisle-wide percent / timed offers → DISCOUNT_AUTO cards + offer_tl on each item of the aisle (G-8); the timed card ends 29.3 h after the page loads (`_rel_to_h`, fixture page) so the countdown runs.',
    'fixed (ro-wash on hm1, an item with variants) → a DISCOUNT on the PARENT: offer_tl on the parent only, none on its variants, as the builder emits it (OfferDiscountScope exact product + variant match).',
    'bxgy → GIFT; combo → COMBO (contract has no internal "was"); threshold → SPEND_THRESHOLD with the reward text «توصيل مجاني» as an external reward.',
    'Racks / fashion corner (owner 2026-12-01): a normal shelf aisle; sizes → variants (stock out/low → variant U/L), colours dropped; fs4 gets one variant (1-variant case); fs1 parent price 0 (pitfall 27).',
    'Aisles split into two types (fresh, home & wear) for the directory groups (owner D16); icons: produce salad, dairy cold, bakery dessert.',
    'Photos: items with a design photo point at two published 1:1 renditions of the data host; the rest show PackArt.',
    'top: pr2, hm2, bk1, da1, pr3, da5 (6 → «كل الأكثر طلبًا» when there are no offers); by_cat produce → pr2, home → hm2.',
  ],
  _devPalettes: Object.fromEntries(Object.entries(RT_THEMES).map(([kk, v]) => [kk, { '--brand-primary': v['--rt-primary'], '--brand-accent': v['--rt-accent'] }])),
  pointer: { schema: 1, menu: MENU, version: 1, published_at: '2026-12-01T00:00:00Z', index: hash16(index), lang: { default: 'ar', l2: 'en' }, branches: [BRANCH], service: { state: 'ACTIVE', valid_until: '2099-12-31T21:59:59Z' } },
  index,
  shards,
  availability: { [BRANCH]: { seq: 1, items: availItems, variants: availVars } },
};
process.stdout.write(JSON.stringify(fixture, null, 2) + '\n');
