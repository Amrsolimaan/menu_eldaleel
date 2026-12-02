#!/usr/bin/env node
/**
 * Converts the boutique path's DEMO data in design.html (LX_STORE, LX_CATS,
 * LX_ITEMS, LX_OFFERS, LX_THEMES, L4007–4079) into snapshot-shaped JSON for
 * the dev fixture page (plan §9.6):
 *     node scripts/design-fixture-boutique.mjs > dev/fixtures/boutique.json
 *
 * Shapes follow Appendix A; no DEMO image is copied (items with a design photo
 * point at already-published 1:1 renditions of the data host, dev-only).
 * Covers all 3 colour/variant modes (Decision 3):
 *  - w0 («فستان ميدي»): real `color` hexes grouped across sizes (2-step colour → size)
 *  - w1 («فستان ميدي ساتان»): no `color` field, bilingual colour+size names (inference fallback)
 *  - other garments: size-only variants (alpha / waist / suit, some with differing prices)
 *  - acc: `theme.opts.drawer`, no variants (one-size)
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
const src = slice('const LX_STORE', '/* =========================================================================\n   L12.3');
const { LX_STORE, LX_CATS, LX_COLORS, LX_ITEMS, LX_OFFERS, LX_THEMES } = vm.runInNewContext(
  `const U = (id) => 'u:' + id;\n${src}\n${slice('const LX_THEMES', 'let lxDevTheme')}\n({ LX_STORE, LX_CATS, LX_COLORS, LX_ITEMS, LX_OFFERS, LX_THEMES })`,
  {},
);

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
function publicId(kind, key) {
  const bytes = createHash('sha256').update(`fixture:boutique:${kind}:${key}`).digest();
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5 && out.length < 13) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    if (out.length === 13) break;
  }
  return out;
}
const hash16 = (obj) => createHash('sha256').update(Buffer.from(JSON.stringify(obj), 'utf8')).digest('hex').slice(0, 16);
const MENU = 'f1c7a0000000000000c4';
const BRANCH = publicId('branch', 'main');
const norm = (s) => (s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا')
  .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
const IMGS = ['7e50807a4c9f905e', 'bf2d05a9d4b9a302'].map((h) => ({ t: `i/a75b482a3283cae022d5/${h}-t.jpg`, f: `i/a75b482a3283cae022d5/${h}-f.jpg` }));
const L = (t) => ({ ar: t.ar, l2: t.en });
const iid = (p) => publicId('item', p.id);
const cid = (c) => publicId('cat', c);

// Departments mapped to types (D12): Women & Men
const TYPES = [
  { key: 'women', name: { ar: 'حريمي', l2: 'Women' } },
  { key: 'men', name: { ar: 'رجالي', l2: 'Men' } },
];
const typeOfCat = (catId) => {
  const items = LX_ITEMS.filter((p) => p.cat === catId);
  const womenCount = items.filter((p) => p.dept === 'women').length;
  return publicId('type', womenCount >= items.length / 2 ? 'women' : 'men');
};

// Services → index extras (D19)
const EXTRAS_DEF = [
  { id: 'hem', name: { ar: 'تقصير', l2: 'Hemming' }, price: 0 },
  { id: 'fit', name: { ar: 'تضييق وتظبيط', l2: 'Taking in' }, price: 250 },
  { id: 'wrap', name: { ar: 'تغليف هدية', l2: 'Gift wrap' }, price: 100 },
];
const extrasList = EXTRAS_DEF.map((e) => ({ id: publicId('extra', e.id), name: e.name, price: e.price }));
const extraIdsAll = extrasList.map((e) => e.id);

// Offers → contract cards (all POS kinds; D15 cancelled so every valid offer shows)
const cards = [];
const disc = new Map();
const round2 = (n) => Math.round(n * 100) / 100;
const apply = (p, d) => (d.kind === 'PERCENT' ? round2(p * (1 - d.value / 100)) : Math.max(0, p - d.value));

for (const o of LX_OFFERS) {
  const id = publicId('offer', o.id);
  if (o.type === 'percent' || o.type === 'timed') {
    const scopeItems = LX_ITEMS.filter((x) => x.cat === o.scope.cat);
    const first = scopeItems[0];
    const card = {
      id,
      kind: 'DISCOUNT_AUTO',
      title: L(o.title),
      discount: { kind: 'PERCENT', value: o.value, ...(first ? { item: iid(first) } : { all: true }) },
    };
    if (o.type === 'timed') Object.assign(card, { window: { to: '2030-12-31T21:59:59Z' }, _rel_to_h: 5.2 });
    cards.push(card);
    for (const p of scopeItems) disc.set(p.id, { kind: 'PERCENT', value: o.value, id });
  } else if (o.type === 'fixed') {
    const scopeItems = LX_ITEMS.filter((x) => x.cat === o.scope.cat);
    const first = scopeItems[0];
    cards.push({
      id,
      kind: 'DISCOUNT_AUTO',
      title: L(o.title),
      discount: { kind: 'FIXED', value: o.value, ...(first ? { item: iid(first) } : { all: true }) },
    });
    for (const p of scopeItems) disc.set(p.id, { kind: 'FIXED', value: o.value, id });
  } else if (o.type === 'bxgy') {
    const first = LX_ITEMS.find((p) => p.cat === o.scope.cat && p.availability === 'available');
    cards.push({
      id,
      kind: 'GIFT',
      title: L(o.title),
      gift: { trigger: { ...(first ? { item: iid(first) } : { any: true }), qty: 2 }, reward: { external: 'القطعة التانية بنص التمن', qty: 1 } },
    });
  } else if (o.type === 'combo') {
    const items = o.items.map((rawId) => LX_ITEMS.find((p) => p.id === rawId)).filter(Boolean);
    cards.push({
      id,
      kind: 'COMBO',
      title: L(o.title),
      combo: { price: o.price, items: items.map((p) => ({ item: iid(p), qty: 1 })) },
    });
  } else if (o.type === 'threshold') {
    cards.push({
      id,
      kind: 'SPEND_THRESHOLD',
      title: L(o.title),
      spend: { min: o.threshold, reward: { external: 'تعديلات مجانية', qty: 1 } },
    });
  }
}
cards.sort((a, b) => a.id.localeCompare(b.id));

const availItems = {};
const availVars = {};

const shape = (p, k) => {
  const d = disc.get(p.id);
  const tl = (price) => (d ? [{ from: null, to: null, price: apply(price, d), offer: d.id }] : undefined);
  const out = { id: iid(p), name: L(p.name), desc: L(p.fabric) };
  if (p.img) out.img = IMGS[k % IMGS.length];

  let variants = null;
  if (p.id === 'w0') {
    // Real `color` hexes grouped across sizes (Decision 3 mode 1)
    const pairs = [
      ['sage', 'S', p.price, 'in', 0],
      ['sage', 'M', p.price, 'low', 0],
      ['sage', 'L', p.price + 100, 'in', 0],
      ['black', 'S', p.price, 'out', 1],
      ['black', 'M', p.price, 'in', 1],
      ['black', 'L', p.price + 100, 'in', 1],
      ['rose', 'S', p.price, 'in', 0],
      ['rose', 'M', p.price, 'in', 0],
    ];
    variants = pairs.map(([ck, sz, price, st, imgIdx]) => {
      const vid = publicId('var', `${p.id}:${ck}:${sz}`);
      if (st === 'out') availVars[vid] = 'U';
      else if (st === 'low') availVars[vid] = 'L';
      const c = LX_COLORS[ck];
      return {
        id: vid,
        name: { ar: `${c.ar} - ${sz}`, l2: `${c.en} - ${sz}` },
        color: c.hex,
        price,
        img: IMGS[imgIdx],
        ...(tl(price) ? { offer_tl: tl(price) } : {}),
      };
    });
  } else if (p.id === 'w1') {
    // No `color` field: bilingual colour+size names for display-only inference (Decision 3 mode 2)
    const pairs = [
      ['sage', 'S', p.price, 'in'],
      ['sage', 'M', p.price, 'in'],
      ['black', 'S', p.price + 50, 'low'],
      ['black', 'L', p.price + 50, 'in'],
      ['wine', 'M', p.price + 100, 'out'],
      ['wine', 'L', p.price + 100, 'in'],
    ];
    variants = pairs.map(([ck, sz, price, st]) => {
      const vid = publicId('var', `${p.id}:${ck}:${sz}`);
      if (st === 'out') availVars[vid] = 'U';
      else if (st === 'low') availVars[vid] = 'L';
      const c = LX_COLORS[ck];
      return {
        id: vid,
        name: { ar: `${c.ar} - ${sz}`, l2: `${c.en} - ${sz}` },
        price,
        ...(tl(price) ? { offer_tl: tl(price) } : {}),
      };
    });
  } else if (p.sizes) {
    // Size-only variants (Decision 3 mode 3); vary price on every 3rd sized item to test «من X»
    const vary = k % 3 === 0;
    variants = p.sizes.map((s, si) => {
      const vid = publicId('var', `${p.id}:${s.id}`);
      if (s.stock === 'out') availVars[vid] = 'U';
      else if (s.stock === 'low') availVars[vid] = 'L';
      const price = vary && si >= 3 ? p.price + 100 : p.price;
      return {
        id: vid,
        name: { ar: s.id, l2: s.id },
        price,
        ...(tl(price) ? { offer_tl: tl(price) } : {}),
      };
    });
  }

  // Pitfall 27: parent price is dead on variant items (w2 carries 0 to prove page ignores parent price)
  out.price = variants ? (p.id === 'w2' ? 0 : p.price) : p.price;
  if (!variants && tl(out.price)) out.offer_tl = tl(out.price);
  if (variants) out.variants = variants;
  if (p.cat !== 'acc') out.extras = extraIdsAll;
  out.stock_tracked = p.availability !== 'available' || !!p.sizes;
  if (p.isNew) out.tags = ['جديد'];
  if (p.availability === 'unavailable') availItems[out.id] = 'U';
  else if (p.availability === 'limited') availItems[out.id] = 'L';
  return out;
};

const shards = {};
const itemShard = {};
let k = 0;
const categories = LX_CATS.map((c) => {
  const shard = { schema: 1, cat: cid(c.id), part: 0, items: LX_ITEMS.filter((p) => p.cat === c.id).map((p) => shape(p, k++)) };
  const h = hash16(shard);
  shards[h] = shard;
  for (const it of shard.items) itemShard[it.id] = h;
  return { id: cid(c.id), type: typeOfCat(c.id), name: L(c.name), shards: [h] };
});

const hours = Object.fromEntries(LX_STORE.hours.map((h, d) => [String(d), [h]]));
const byId = Object.fromEntries(LX_ITEMS.map((p) => [p.id, p]));
const topIds = ['w0', 'w3', 'w10', 'w18', 'w25', 'w35'].filter((id) => byId[id]);
const topCard = (p) => {
  const it = Object.values(shards).flatMap((s) => s.items).find((x) => x.id === iid(p));
  const price = it.variants ? Math.min(...it.variants.map((v) => v.price)) : it.price;
  return { id: it.id, cat: cid(p.cat), name: it.name, price, ...(it.img ? { img: it.img } : {}), ...(it.variants ? { has_variants: true } : {}) };
};

const index = {
  schema: 1,
  menu: MENU,
  kind: 'BRANCH',
  lang: { default: 'ar', l2: 'en' },
  place: {
    name: LX_STORE.name.ar,
    name_l2: LX_STORE.name.en,
    address: LX_STORE.address.ar,
    address_l2: LX_STORE.address.en,
    map: 'https://maps.google.com/?q=Nasr+City+Cairo',
    hours,
    phones: ['01220000000'],
    socials: {
      facebook: 'https://www.facebook.com/',
      instagram: 'https://www.instagram.com/',
      tiktok: 'https://www.tiktok.com/',
      website: 'https://example.com/',
    },
    price_note: 'الأسعار شاملة الضريبة.',
    price_note_l2: 'Prices include tax.',
    wifi: { name: 'Layan-Boutique', pass: 'layan2026' },
    latin: LX_STORE.latin,
  },
  identity: { primary: LX_THEMES.sage['--lx-primary'], accent: LX_THEMES.sage['--lx-accent'] },
  ordering: { mode: 'WHATSAPP', number: '01220000000' },
  business_type: 'RETAIL',
  theme: { id: 'boutique', opts: { drawer: [cid('acc')] } },
  branches: [{ id: BRANCH, name: 'الفرع الرئيسي' }],
  types: TYPES.map((t) => ({ id: publicId('type', t.key), name: t.name })),
  categories,
  extras: extrasList.sort((a, b) => a.id.localeCompare(b.id)),
  offers: cards,
  top: { items: topIds.map((id) => topCard(byId[id])), by_cat: { [cid('dresses')]: iid(byId.w0), [cid('outer')]: iid(byId.w18) } },
  search: Object.fromEntries(LX_ITEMS.map((p) => [iid(p), norm(`${p.name.ar} ${p.name.en}`)]).sort(([a], [b]) => a.localeCompare(b))),
  item_shard: Object.fromEntries(Object.entries(itemShard).sort(([a], [b]) => a.localeCompare(b))),
};

const fixture = {
  _note: 'DEV ONLY (plan §9.6). Converted from design.html LX_* DEMO data by scripts/design-fixture-boutique.mjs; never shipped.',
  _conversion: [
    'w0 (فستان ميدي): real `variants[].color` hexes grouped across S/M/L (2-step colour → size, Decision 3 mode 1).',
    'w1 (فستان ميدي ساتان): no `color` field, bilingual colour+size names (inference fallback, Decision 3 mode 2).',
    'Other sized garments: size-only variants (alpha/waist/suit, every 3rd varies price to exercise «من X»; w2 parent price 0 for Pitfall 27).',
    'Accessories (`acc`): `theme.opts.drawer`, no variants (one-size).',
    'Services → index extras (`hem`, `fit`, `wrap`).',
    'Offers → POS kinds: DISCOUNT_AUTO % / timed (`_rel_to_h: 5.2`) / fixed, GIFT, COMBO, SPEND_THRESHOLD («تعديلات مجانية»).',
  ],
  _devPalettes: Object.fromEntries(Object.entries(LX_THEMES).map(([kk, v]) => [kk, { '--brand-primary': v['--lx-primary'], '--brand-accent': v['--lx-accent'] }])),
  pointer: { schema: 1, menu: MENU, version: 1, published_at: '2026-12-02T00:00:00Z', index: hash16(index), lang: { default: 'ar', l2: 'en' }, branches: [BRANCH], service: { state: 'ACTIVE', valid_until: '2099-12-31T21:59:59Z' }, theme: { id: 'boutique' } },
  index,
  shards,
  availability: { [BRANCH]: { seq: 1, items: availItems, variants: availVars } },
};
process.stdout.write(JSON.stringify(fixture, null, 2) + '\n');
