'use client';
/**
 * DEV ONLY (plan §9.6): never part of the production export (`.dev.tsx` is
 * a page extension only outside production builds, see next.config.ts).
 * W1: foundation inspector for a template — registry entry, motion tier,
 * brand derivation + contrast guard on the design's sample palettes, font
 * specimen with the §7.5 glyph test, system screens and the converted
 * DEMO fixture. Template screens are added by their phases.
 * Usage: /dev/fixtures?template=restaurant&state=overview|brand|fonts|screens|screen:<kind>
 */
import { useEffect, useSyncExternalStore, type CSSProperties } from 'react';
import fixture from '@/dev/fixtures/restaurant.json';
import { derivePalette, supportsColorMix, applyPalette } from '@/src/core/brand';
import { useMotionTier, watchMotionTier } from '@/src/core/motion';
import { TEMPLATES, TEMPLATE_IDS, resolveTemplateId, type TemplateId } from '@/src/templates/registry';
import { TemplateBoundary } from '@/src/templates/template-boundary';
import { SystemScreen, type SystemKind } from '@/src/ui/system';

const FIXTURES: Partial<Record<TemplateId, typeof fixture>> = { restaurant: fixture };
const STATES = ['overview', 'brand', 'fonts', 'screens'] as const;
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

  const link = (q: string, label: string) => <a href={`?${q}`} style={{ marginInlineEnd: 12 }}>{label}</a>;
  return (
    <main dir="ltr" style={{ padding: 16, maxWidth: 1100, margin: '0 auto', fontFamily: 'system-ui, sans-serif', background: '#f6f6f6', minHeight: '100vh' }}>
      <h1 style={{ fontSize: 20 }}>Dev fixtures (not shipped) · {id}</h1>
      <nav style={{ margin: '8px 0' }}>
        {TEMPLATE_IDS.map((t) => link(`template=${t}&state=${state}`, `${t}${TEMPLATES[t].load ? '' : ' (not shipped)'}`))}
      </nav>
      <nav style={{ margin: '8px 0' }}>
        {STATES.map((s) => link(`template=${id}&state=${s}`, s))}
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
