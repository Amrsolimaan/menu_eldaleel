#!/usr/bin/env node
/**
 * Converts the universal path's DEMO data in design.html (UV_BIZ, L4723+)
 * into snapshot-shaped JSON for the dev fixture page (plan §9.6):
 *     node scripts/design-fixture-universal.mjs > dev/fixtures/universal.json
 *
 * The café ("cafe") business is converted, with its categories split into two
 * types (drinks, food) so the type pills (owner D5) can be checked. Shapes
 * follow Appendix A; what the contract cannot express is converted to the
 * nearest real shape and listed in `_conversion`. No DEMO image is copied:
 * items that have a photo in the design point at a few already-published
 * 1:1 renditions of the data host (dev page only, never exported); the
 * others get the generated mosaic, as in production.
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
const src = slice('const UV_VARS', 'const UV_CTX');
const { UV_VARS, UV_ADDS, UV_BIZ, UV_THEMES } = vm.runInNewContext(`${src}\n({ UV_VARS, UV_ADDS, UV_BIZ, UV_THEMES })`, {});

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
function publicId(kind, key) {
  const bytes = createHash('sha256').update(`fixture:universal:${kind}:${key}`).digest();
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5 && out.length < 13) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    if (out.length === 13) break;
  }
  return out;
}
const hash16 = (obj) => createHash('sha256').update(Buffer.from(JSON.stringify(obj), 'utf8')).digest('hex').slice(0, 16);
const MENU = 'f1c7a0000000000000b2';
const BRANCH = publicId('branch', 'main');
const norm = (s) => (s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا')
  .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
const IMGS = ['7e50807a4c9f905e', 'bf2d05a9d4b9a302'].map((h) => ({ t: `i/a75b482a3283cae022d5/${h}-t.jpg`, f: `i/a75b482a3283cae022d5/${h}-f.jpg` }));
const TO = '2030-12-31T21:59:59Z';

const B = UV_BIZ.cafe;
const TYPES = [{ key: 'drinks', name: { ar: 'المشروبات', l2: 'Drinks' }, cats: ['hot', 'cold'] }, { key: 'food', name: { ar: 'الأكل', l2: 'Food' }, cats: ['bake', 'sweet'] }];
const typeOf = (cat) => publicId('type', TYPES.find((t) => t.cats.includes(cat)).key);

let n = 0;
const items = B.items.map(([cat, ar, en, dar, den, price, img, v, a, badge, vOut]) => {
  const i = n++;
  return { i, cat, name: { ar, l2: en }, desc: { ar: dar, l2: den }, price, img: img && i % 6 !== 4 ? IMGS[i % IMGS.length] : null, v, a, badge, vOut: vOut ?? null,
    avail: i % 9 === 7 ? 'U' : i % 7 === 3 ? 'L' : null };
});
const iid = (it) => publicId('item', String(it.i));
const byName = (ar) => items.find((p) => p.name.ar === ar);

// offers → contract cards; category-wide discounts → offer_tl on each item of the category (G-8)
const cards = [];
const disc = new Map();
B.offers.forEach((o, k) => {
  const id = publicId('offer', String(k));
  if (o.type === 'percent' || o.type === 'timed' || o.type === 'fixed') {
    const card = { id, kind: 'DISCOUNT_AUTO', title: { ar: o.title.ar, l2: o.title.en }, discount: { kind: o.type === 'fixed' ? 'FIXED' : 'PERCENT', value: o.value } };
    if (o.type === 'timed') card.window = { to: TO };
    cards.push(card);
    for (const it of items.filter((x) => x.cat === o.cat)) if (!disc.has(it.i)) disc.set(it.i, { kind: card.discount.kind, value: o.value, id, to: card.window?.to ?? null });
  } else if (o.type === 'bxgy') {
    const it = byName(o.item);
    cards.push({ id, kind: 'GIFT', title: { ar: o.title.ar, l2: o.title.en }, gift: { trigger: { item: iid(it), qty: 1 }, reward: { item: iid(it), qty: 1 } } });
  } else if (o.type === 'combo') {
    const ids = o.items.map(byName);
    const was = ids.reduce((s, p) => s + p.price, 0);
    cards.push({ id, kind: 'COMBO', title: { ar: o.title.ar, l2: o.title.en }, combo: { price: Math.round((was * 0.82) / 5) * 5, items: ids.map((p) => ({ item: iid(p), qty: 1 })) } });
  } else if (o.type === 'threshold') {
    cards.push({ id, kind: 'SPEND_THRESHOLD', title: { ar: o.title.ar, l2: o.title.en }, spend: { min: o.threshold, reward: { external: 'توصيل مجاني', qty: 1 } } });
  }
});
cards.push({ id: publicId('offer', 'comp'), kind: 'COMPETITION', title: { ar: 'سحب على كوباية بُن هدية', l2: 'Win a free coffee mug' }, competition: { prize: 'كوباية بُن', min_spend: 150 } });
cards.sort((a, b) => a.id.localeCompare(b.id));

const extras = new Map();
const apply = (p, d) => (d.kind === 'PERCENT' ? Math.round(p * (1 - d.value / 100)) : Math.max(0, p - d.value));
const shape = (it) => {
  const id = iid(it);
  const d = disc.get(it.i);
  const tl = (p) => (d ? [{ from: null, to: d.to, price: apply(p, d), offer: d.id }] : undefined);
  const out = { id, name: it.name, desc: it.desc };
  if (it.img) out.img = it.img;
  if (it.v) {
    out.variants = UV_VARS[it.v].opts.map(([ar, en, delta], k) => {
      const p = it.price + delta;
      return { id: publicId('var', `${it.i}:${k}`), name: { ar, l2: en }, price: p, ...(tl(p) ? { offer_tl: tl(p) } : {}) };
    });
  } else {
    out.price = it.price;
    if (tl(it.price)) out.offer_tl = tl(it.price);
  }
  if (it.a) out.extras = UV_ADDS[it.a].map(([ar, en, price]) => {
    const eid = publicId('extra', `${it.a}:${ar}`);
    extras.set(eid, { id: eid, name: { ar, l2: en }, price });
    return eid;
  });
  out.stock_tracked = !!it.avail;
  const tags = { best: 'الأكثر مبيعاً', new: 'جديد' }[it.badge];
  if (tags) out.tags = [tags];
  return out;
};

const shards = {};
const itemShard = {};
const categories = B.cats.map(([cid, ar, en]) => {
  const shard = { schema: 1, cat: publicId('cat', cid), part: 0, items: items.filter((x) => x.cat === cid).map(shape) };
  const h = hash16(shard);
  shards[h] = shard;
  for (const it of shard.items) itemShard[it.id] = h;
  return { id: publicId('cat', cid), type: typeOf(cid), name: { ar, l2: en }, shards: [h] };
});
const hours = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), [{ from: d === 5 ? '13:00' : '08:00', to: '23:59' }]]));
const best = items.filter((x) => x.badge === 'best');
const index = {
  schema: 1, menu: MENU, kind: 'BRANCH', lang: { default: 'ar', l2: 'en' },
  place: {
    name: B.name.ar, name_l2: B.name.en, address: '١٢ شارع مكرم عبيد، مدينة نصر', address_l2: '12 Makram Ebeid St, Nasr City', hours, phones: ['01000000000'],
    socials: { instagram: 'https://www.instagram.com/', website: 'https://example.com/' }, price_note: 'الأسعار شاملة الضريبة.', price_note_l2: 'Prices include tax.',
    tagline: { ar: B.tag.ar, l2: B.tag.en }, wifi: { name: 'Bayt-AlBunn', pass: 'coffee2026' }, latin: B.name.en, monogram: B.mono.ar,
  },
  identity: { primary: UV_THEMES.nile['--uv-primary'], accent: UV_THEMES.nile['--uv-accent'] },
  ordering: { mode: 'WHATSAPP', number: '01000000000' },
  theme: { id: 'universal' },
  branches: [{ id: BRANCH, name: 'الفرع الرئيسي' }],
  types: TYPES.map((t) => ({ id: publicId('type', t.key), name: t.name })),
  categories, extras: [...extras.values()].sort((a, b) => a.id.localeCompare(b.id)), offers: cards,
  top: { items: best.slice(0, 5).map((it) => ({ id: iid(it), cat: publicId('cat', it.cat), name: it.name, ...(it.v ? { price: it.price, has_variants: true } : { price: it.price }), ...(it.img ? { img: it.img } : {}) })),
    by_cat: Object.fromEntries(best.map((it) => [publicId('cat', it.cat), iid(it)])) },
  search: Object.fromEntries(items.map((it) => [iid(it), norm(`${it.name.ar} ${it.name.l2}`)]).sort(([a], [b]) => a.localeCompare(b))),
  item_shard: Object.fromEntries(Object.entries(itemShard).sort(([a], [b]) => a.localeCompare(b))),
};
const availability = { seq: 1, items: Object.fromEntries(items.filter((x) => x.avail).map((x) => [iid(x), x.avail])), variants: {} };
const fixture = {
  _note: 'DEV ONLY (plan §9.6). Converted from design.html UV_BIZ.cafe by scripts/design-fixture-universal.mjs; never shipped.',
  _conversion: [
    'Category-wide percent / fixed / timed offers → DISCOUNT_AUTO cards + offer_tl on each item of the category (G-8); timed window.to fixed at ' + TO + ' (G-9).',
    'bxgy → GIFT on the named item; combo → COMBO at the design price rule (82 %, rounded to 5); threshold → SPEND_THRESHOLD with an external reward text.',
    'A COMPETITION card is added (the design has none) to check its face.',
    'Variants: design deltas → absolute variant prices (contract); add-ons → index extras.',
    'Categories split into two types (drinks: hot + cold, food: bake + sweet) for the type pills (owner D5).',
    'Photos: items with a design photo point at two published 1:1 renditions of the data host; the rest show the generated mosaic.',
    'top: the design `best` badge items → index top (items + by_cat).',
  ],
  _devPalettes: Object.fromEntries(Object.entries(UV_THEMES).map(([k, v]) => [k, { '--brand-primary': v['--uv-primary'], '--brand-accent': v['--uv-accent'] }])),
  pointer: { schema: 1, menu: MENU, version: 1, published_at: '2026-12-01T00:00:00Z', index: hash16(index), lang: { default: 'ar', l2: 'en' }, branches: [BRANCH], service: { state: 'ACTIVE', valid_until: '2099-12-31T21:59:59Z' } },
  index,
  shards,
  availability: { [BRANCH]: availability },
};
process.stdout.write(JSON.stringify(fixture, null, 2) + '\n');
