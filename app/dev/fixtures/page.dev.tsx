'use client';
/**
 * DEV ONLY (plan §9.6): never part of the production export (`.dev.tsx` is
 * a page extension only outside production builds, see next.config.ts).
 * W1: foundation inspector for a template — registry entry, motion tier,
 * brand derivation + contrast guard on the design's sample palettes, font
 * specimen with the §7.5 glyph test, system screens and the converted
 * DEMO fixture. Template screens are added by their phases.
 * W3: `state=menu` renders the template from the fixture snapshot through
 * the real decoders and store (`&lang=l2`, `&draft=1`, `&offline=1`,
 * `&table=7`, `&motion=lite|none`). Fixture images are placeholder paths,
 * so every photo shows its PlateArt fallback (no DEMO image is shipped).
 * Usage: /dev/fixtures?template=restaurant&state=overview|brand|fonts|screens|menu|screen:<kind>
 */
import { useEffect, useSyncExternalStore, type CSSProperties } from 'react';
import fixture from '@/dev/fixtures/restaurant.json';
import uvFixture from '@/dev/fixtures/universal.json';
import rtFixture from '@/dev/fixtures/retail.json';
import lxFixture from '@/dev/fixtures/boutique.json';
import { buildVariantScenarioRaw, resolveFixtureSvgImages } from '@/dev/fixtures/variant-scenarios';
import { ReadyMenu, useMenuDocument } from '@/app/menu-app';
import { derivePalette, supportsColorMix, applyPalette, registerBrandRecipe } from '@/src/core/brand';
import { BOUTIQUE_RECIPE } from '@/src/templates/boutique/recipe';

registerBrandRecipe('boutique', BOUTIQUE_RECIPE);
import { bindCart } from '@/src/core/cart';
import { useMotionTier, watchMotionTier } from '@/src/core/motion';
import { decodeAvailability, decodeIndex, decodePointer, decodeShard } from '@/src/core/snapshot/decode';
import { setMenuState, updateMenu, useMenu, type LivePointer, type MenuData } from '@/src/core/store';
import type { Item, Shard } from '@/src/core/types';
import { TEMPLATES, TEMPLATE_IDS, resolveTemplateId, type TemplateId } from '@/src/templates/registry';
import { TemplateBoundary } from '@/src/templates/template-boundary';
import { SystemScreen, type SystemKind } from '@/src/ui/system';

const FIXTURES: Partial<Record<TemplateId, typeof fixture>> = {
  restaurant: fixture,
  universal: uvFixture as unknown as typeof fixture,
  retail: rtFixture as unknown as typeof fixture,
  boutique: lxFixture as unknown as typeof fixture,
};

/** Cover name stress cases for the dev fixture (`&name=long|dot`). */
const NAME_CASES: Record<string, { name: string; latin: string }> = {
  long: {
    name: 'مطعم ومشويات سُفرة الشام للمأكولات الشرقية',
    latin: 'Sofra Al-Sham Traditional Charcoal Grill House',
  },
  dot: {
    name: 'لابي التاني.',
    latin: 'Labi El-Tani.',
  },
};

/**
 * `&top=1|cold`: an index `top` («الأكثر طلبًا»): strip cards with an offer
 * (ستيك ريب آي), without photo (سجق إسكندراني) and sold out (كيكة شوكولاتة);
 * by_cat picks with photo + owner «الأكثر مبيعاً» tag (كلاسيك برجر) and without
 * photo, moved from 4th place (طحينة). `cold`: the strip items start unloaded
 * (first paint from the card copies) and arrive 1.5 s later (reconcile).
 */
const TOP_FIXTURE = {
  items: ['lx2kbiehkbdwo', 'vylfmvn6rxji5', 'wietrkri4uyhk'],
  byCat: { '4fybn6vz7gc3x': 'ui3nqw4yg54vn', wdoewjb3olxg4: 'ehy4c4x3csk3f' },
};
type RawItem = { id: string; name: unknown; price?: number | null; img?: unknown; variants?: unknown[] };
function withTop(f: typeof fixture): Record<string, unknown> {
  const raw = new Map<string, [string, RawItem]>();
  for (const s of Object.values(f.shards) as { cat: string; items: RawItem[] }[]) for (const it of s.items) raw.set(it.id, [s.cat, it]);
  const card = (id: string) => {
    const [cat, it] = raw.get(id)!;
    return { id, cat, name: it.name, ...(it.price != null ? { price: it.price } : {}), ...(it.img ? { img: it.img } : {}), ...(it.variants?.length ? { has_variants: true } : {}) };
  };
  return { ...f.index, top: { items: TOP_FIXTURE.items.map(card), by_cat: TOP_FIXTURE.byCat } };
}

/** The fixture snapshot as the loader would store it (decoded, every shard loaded). */
function fixtureMenu(f: typeof fixture, params: URLSearchParams): MenuData | null {
  const pointer = decodePointer(JSON.stringify(f.pointer));
  if (pointer.kind !== 'live') return null;
  // `_rel_to_h` (retail fixture): the card ends that many hours after the page loads, so its countdown runs
  const rawIndex = JSON.parse(JSON.stringify(params.get('top') && f === fixture ? withTop(f) : f.index)) as { offers: { kind?: string; _rel_to_h?: number; window?: { to?: string } }[] };
  if (params.get('nothr') === '1') rawIndex.offers = rawIndex.offers.filter((o) => o.kind !== 'SPEND_THRESHOLD');
  for (const o of rawIndex.offers) if (typeof o._rel_to_h === 'number') o.window = { ...o.window, to: new Date(Date.now() + o._rel_to_h * 3600000).toISOString() };
  // &offers=N above the fixture's count: the cards repeat with fresh ids (capacity checks: 20 offers)
  const wantOffers = Number(params.get('offers'));
  const B32x = 'abcdefghijklmnopqrstuvwxyz234567';
  const basePool = rawIndex.offers.slice();
  for (let k = 0; wantOffers > rawIndex.offers.length && k < 60; k++) {
    const base = basePool[k % Math.max(1, basePool.length)] as Record<string, unknown>;
    rawIndex.offers.push({ ...base, id: String(base.id).slice(0, 11) + B32x[(k + 1) >> 5] + B32x[(k + 1) & 31] } as (typeof rawIndex.offers)[number]);
  }
  const index = decodeIndex(JSON.stringify(rawIndex), pointer.menuKey);
  // stress switches (any template): &offers=N (first N offers) &notop=1 &onetype=1
  const firstOffers = params.get('offers');
  if (firstOffers !== null && /^\d+$/.test(firstOffers)) index.offers = index.offers.slice(0, +firstOffers);
  if (params.get('notop') === '1') index.top = null;
  if (params.get('onetype') === '1') index.categories.forEach((c) => (c.type = index.categories[0]?.type ?? null));
  if (params.get('nodrawer') === '1') delete index.theme.opts.drawer;
  const nameCase = NAME_CASES[params.get('name') ?? ''];
  if (nameCase) {
    index.place.name = nameCase.name;
    index.place.latin = nameCase.latin;
  }
  const shards: Record<string, Shard> = {};
  const items: Record<string, Item> = {};
  for (const [hash, raw] of Object.entries(f.shards)) {
    const s = decodeShard(JSON.stringify(raw));
    // &many=N: every shard repeated N times with fresh ids (large-menu checks)
    const many = Math.min(60, Number(params.get('many')) || 1);
    if (many > 1) {
      const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
      s.items = Array.from({ length: many }, (_, k) => s.items.map((it) => (k ? { ...it, id: it.id.slice(0, 11) + B32[k >> 5] + B32[k & 31] } : it))).flat();
    }
    shards[hash] = s;
    for (const it of s.items) {
      // &nophoto=1: every item without a photo; &longnames=1: long Arabic names
      if (params.get('nophoto') === '1') it.img = null;
      if (params.get('longnames') === '1') it.name = { ...it.name, ar: `${it.name.ar ?? ''} بالطريقة البيتي المميزة مع صوص الشيف الخاص` };
      if (params.get('novariants') === '1') it.variants = [];
      if (params.get('longvariants') === '1') it.variants = it.variants.map((v) => ({ ...v, name: { ar: `مقاس تفصيل خاص ${v.name.ar ?? ''} طويل`, l2: `Oversized bespoke ${v.name.l2 ?? v.name.ar ?? ''}` } }));
      items[it.id] = it;
    }
  }
  const avail = Object.fromEntries(Object.entries(f.availability).map(([b, a]) => [b, decodeAvailability(JSON.stringify(a))]));
  const draft = params.get('draft') === '1';
  return {
    slug: 'fixture',
    customHost: false,
    draft,
    offline: params.get('offline') === '1',
    pointer: { ...pointer, draft } as LivePointer,
    index,
    lang: params.get('lang') === 'l2' && index.lang.l2 ? 'l2' : 'ar',
    branch: index.kind === 'BRANCH' ? (pointer.branches[0] ?? null) : null,
    avail,
    availAt: Date.now(),
    shards,
    items,
  };
}

function FixtureMenu({ id, params }: { id: TemplateId; params: URLSearchParams }) {
  const data = useMenu();
  const f = FIXTURES[id];
  const key = params.toString();
  useEffect(() => {
    const q = new URLSearchParams(key);
    try {
      if (q.get('welcome') === '1') window.sessionStorage.removeItem('ed_menu_uvwelcome:fixture');
      else if (q.get('welcome') === '0') window.sessionStorage.setItem('ed_menu_uvwelcome:fixture', '1');
      if (q.get('shutter') === '1') window.sessionStorage.removeItem('ed_menu_rtshutter:fixture');
      else if (q.get('shutter') === '0') window.sessionStorage.setItem('ed_menu_rtshutter:fixture', '1');
      if (q.get('wardrobe') === '1' || q.get('cover') === '1') window.sessionStorage.removeItem('ed_menu_lxwardrobe:fixture');
      else if (q.get('wardrobe') === '0' || q.get('cover') === '0') window.sessionStorage.setItem('ed_menu_lxwardrobe:fixture', '1');
      if (q.get('cover') === '1') window.sessionStorage.removeItem('ed_menu_cover:fixture');
      else if (q.get('cover') === '0') window.sessionStorage.setItem('ed_menu_cover:fixture', '1');
    } catch {
      /* ignore */
    }
    const rawFixture = q.get('variants') === '1' ? (buildVariantScenarioRaw(id) as unknown as typeof fixture) : f;
    const m = rawFixture ? fixtureMenu(rawFixture, q) : null;
    if (!m) return;
    if (q.get('variants') === '1') resolveFixtureSvgImages(m);
    bindCart(m.pointer.menuKey);
    if (q.get('top') !== 'cold') {
      setMenuState({ status: 'ready', data: m });
      return;
    }
    const later: Record<string, Item> = {};
    for (const id of TOP_FIXTURE.items) {
      later[id] = m.items[id];
      delete m.items[id];
    }
    setMenuState({ status: 'ready', data: m });
    const t = setTimeout(() => updateMenu((d) => ({ ...d, items: { ...d.items, ...later } })), 1500);
    return () => clearTimeout(t);
  }, [f, key]);
  useMenuDocument(data, false);
  if (!f) return <SystemScreen kind="not-found" />;
  return data ? <ReadyMenu data={data} /> : <SystemScreen kind="skeleton" />;
}
const STATES = ['overview', 'brand', 'fonts', 'screens', 'menu'] as const;
const KINDS: SystemKind[] = ['entry', 'not-found', 'stopped', 'reload', 'offline', 'skeleton'];
const GLYPHS_AR = 'شاي كشري المعادي ى ة أ إ آ ٱ ؤ ئ ء لا لأ لإ لآ ـ ، ؛ ؟ ٠١٢٣٤٥٦٧٨٩ ٪ ٫ ٬ ج.م ٢× – · • «سُفرة» مَشْوِيّات';
const GLYPHS_LAT = 'Sofra — Grills & burgers 0123456789 EGP 1,250.50 “quoted” × · •';

const noSub = () => () => {};
const readSearch = () => window.location.search;

const box: CSSProperties = { border: '1px solid #ddd', borderRadius: 12, padding: 16, margin: '12px 0', background: '#fff' };
const mono: CSSProperties = { fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12 };

function Swatch({ name, value }: { name: string; value: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, ...mono }}>
      <i style={{ width: 22, height: 22, borderRadius: 6, background: value, boxShadow: '0 0 0 1px #0002' }} />
      <span>{name}</span>
      <span style={{ opacity: 0.6 }}>{value}</span>
    </div>
  );
}

function Brand({ id, palettes }: { id: TemplateId; palettes: Record<string, Record<string, string>> }) {
  const cases: [string, { primary?: string; accent?: string }][] = [
    ['design default (no identity)', {}],
    ...Object.entries(palettes).map(([k, v]) => [`design DEV palette: ${k}`, { primary: v['--brand-primary'], accent: v['--brand-accent'] }] as [string, { primary: string; accent: string }]),
    ['adversarial: yellow primary + near-white accent', { primary: '#FFFF00', accent: '#F5F5F5' }],
    ['adversarial: near-white primary + white accent', { primary: '#F5F5F5', accent: '#FFFFFF' }],
    ['adversarial: black + black', { primary: '#000000', accent: '#000000' }],
  ];
  return (
    <>
      {cases.map(([label, identity]) => {
        const p = derivePalette(id, identity);
        return (
          <section key={label} style={box}>
            <h3 style={{ margin: '0 0 8px' }}>{label}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 6 }}>
              {Object.entries(p.vars).map(([k, v]) => <Swatch key={k} name={k} value={v} />)}
            </div>
            <table style={{ ...mono, marginTop: 10, borderCollapse: 'collapse' }}>
              <tbody>
                {p.pairs.map((r) => (
                  <tr key={r.label}>
                    <td style={{ paddingInlineEnd: 12 }}>{r.pass ? '✓' : '✗'} {r.label}</td>
                    <td style={{ paddingInlineEnd: 12 }}>{r.ratio.toFixed(2)}:1</td>
                    <td style={{ opacity: 0.6 }}>required {r.required.toFixed(2)} (WCAG {r.min})</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={mono}>guard: {p.adjusted.length ? p.adjusted.join(', ') : 'no change'}</p>
          </section>
        );
      })}
    </>
  );
}

function Fonts() {
  const weights = [300, 400, 500, 600, 700];
  return (
    <TemplateBoundary templateId="restaurant">
      <section style={box}>
        <h3>--font-display (Lalezar)</h3>
        <p dir="rtl" style={{ fontFamily: 'var(--font-display)', fontSize: 34, lineHeight: 1.4 }}>{GLYPHS_AR}</p>
        <p dir="ltr" style={{ fontFamily: 'var(--font-display)', fontSize: 26 }}>{GLYPHS_LAT}</p>
      </section>
      <section style={box}>
        <h3>--font-body (Readex Pro, wght 300–700)</h3>
        {weights.map((w) => (
          <p key={w} dir="rtl" style={{ fontFamily: 'var(--font-body)', fontWeight: w, fontSize: 18 }}>{w} · {GLYPHS_AR}</p>
        ))}
        <p dir="ltr" style={{ fontFamily: 'var(--font-body)', fontSize: 16 }}>{GLYPHS_LAT}</p>
      </section>
    </TemplateBoundary>
  );
}

function Overview({ id }: { id: TemplateId }) {
  const tier = useMotionTier();
  const f = FIXTURES[id];
  const items = f ? Object.values(f.shards).reduce((n, s) => n + s.items.length, 0) : 0;
  const kinds = f ? f.index.offers.reduce<Record<string, number>>((m, o) => ({ ...m, [o.kind]: (m[o.kind] ?? 0) + 1 }), {}) : {};
  return (
    <section style={box}>
      <pre style={mono}>
        {JSON.stringify({
          template: TEMPLATES[id].id, shipped: !!TEMPLATES[id].load, displayName: TEMPLATES[id].name, criticalFonts: TEMPLATES[id].fonts,
          motionTier: tier, colorMix: typeof window === 'undefined' ? null : supportsColorMix(),
          fixture: f ? { pointer: f.pointer, categories: f.index.categories.length, items, extras: f.index.extras.length, offers: kinds,
            availability: Object.values(f.availability)[0], conversion: f._conversion } : 'none for this template yet',
        }, null, 2)}
      </pre>
    </section>
  );
}

export default function FixturesPage() {
  const search = useSyncExternalStore(noSub, readSearch, () => '');
  const params = new URLSearchParams(search);
  const id = resolveTemplateId(params.get('template') ?? 'restaurant');
  const state = params.get('state') ?? 'overview';
  useEffect(() => watchMotionTier(), []);
  useEffect(() => {
    // Apply the fixture's identity so the boundary shows the derived palette.
    const f = FIXTURES[id];
    if (f) applyPalette(document.documentElement, derivePalette(id, f.index.identity).vars);
  }, [id]);

  if (state.startsWith('screen:')) return <SystemScreen kind={state.slice(7) as SystemKind} />;
  if (state === 'menu') return <FixtureMenu id={id} params={params} />;

  const link = (q: string, label: string) => <a key={q} href={`?${q}`} style={{ marginInlineEnd: 12 }}>{label}</a>;
  return (
    <main dir="ltr" style={{ padding: 16, maxWidth: 1100, margin: '0 auto', fontFamily: 'system-ui, sans-serif', background: '#f6f6f6', minHeight: '100vh' }}>
      <h1 style={{ fontSize: 20 }}>Dev fixtures (not shipped) · {id}</h1>
      <nav style={{ margin: '8px 0' }}>
        {TEMPLATE_IDS.map((t) => link(`template=${t}&state=${state}`, `${t}${TEMPLATES[t].load ? '' : ' (not shipped)'}`))}
      </nav>
      <nav style={{ margin: '8px 0' }}>
        {STATES.map((s) => link(`template=${id}&state=${s}`, s))}
        {link(`template=${id}&state=menu&name=long&cover=1`, 'cover: long AR')}
        {link(`template=${id}&state=menu&name=long&lang=l2&cover=1`, 'cover: long Latin')}
        {link(`template=${id}&state=menu&name=dot&cover=1`, 'cover: trailing dot')}
        {link(`template=${id}&state=${state}&motion=lite`, 'motion=lite')}
        {link(`template=${id}&state=${state}&motion=none`, 'motion=none')}
      </nav>
      {state === 'overview' && <Overview id={id} />}
      {state === 'brand' && <Brand id={id} palettes={(FIXTURES[id]?._devPalettes ?? {}) as Record<string, Record<string, string>>} />}
      {state === 'fonts' && <Fonts />}
      {state === 'screens' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12 }}>
          {KINDS.map((k) => (
            <a key={k} href={`?template=${id}&state=screen:${k}`} style={{ ...box, display: 'block', height: 420, overflow: 'hidden', padding: 0 }}>
              <div style={{ transform: 'scale(.6)', transformOrigin: '0 0', width: '166%', pointerEvents: 'none' }}><SystemScreen kind={k} /></div>
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
