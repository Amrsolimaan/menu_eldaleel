/**
 * Customer brand colors → template palette (plan §2.1 "derived mode", §2.15).
 *
 * - Each template declares a recipe: its three brand inputs (primary, accent,
 *   ink), its fixed constants, and every derived token as the same
 *   `color-mix(in oklab, A p%, B)` numbers its tokens.css uses. The numbers
 *   live only here and in the CSS; scripts/check-tokens.mjs fails when they
 *   differ.
 * - `derivePalette()` computes every derived token in TS so engines without
 *   `color-mix()` still get correct colors (the result is written inline on
 *   <html>, which wins over the stylesheet).
 * - `ink` is derived from `identity.primary` (no contract change).
 * - The contrast guard checks each template's declared text/background pairs
 *   and moves only the brand inputs (never fixed materials).
 *
 * This file is the only TS file allowed to contain raw color literals
 * (plan §2.16). No imports: scripts/check-tokens.mjs loads it directly.
 */

export type Rgba = { r: number; g: number; b: number; a: number };
type Lab = { L: number; a: number; b: number; alpha: number };

const KEYWORDS: Record<string, Rgba> = {
  white: { r: 1, g: 1, b: 1, a: 1 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  transparent: { r: 0, g: 0, b: 0, a: 0 },
};

const HEX6 = /^#[0-9a-fA-F]{6}$/;

/** `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(r g b / a)`, `rgb(r, g, b)`, keywords. */
export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase();
  if (s in KEYWORDS) return { ...KEYWORDS[s] };
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(s);
  if (m) {
    const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a: alpha };
  }
  return null;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function rgbToLab(c: Rgba): Lab {
  const r = toLinear(c.r), g = toLinear(c.g), b = toLinear(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    alpha: c.a,
  };
}

function labToRgbUnclamped(p: Lab): Rgba {
  const l = (p.L + 0.3963377774 * p.a + 0.2158037573 * p.b) ** 3;
  const m = (p.L - 0.1055613458 * p.a - 0.0638541728 * p.b) ** 3;
  const s = (p.L - 0.0894841775 * p.a - 1.291485548 * p.b) ** 3;
  return {
    r: toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: p.alpha,
  };
}

const inGamut = (c: Rgba) => [c.r, c.g, c.b].every((v) => v >= -1e-4 && v <= 1 + 1e-4);
const clampRgb = (c: Rgba): Rgba => ({ r: clamp01(c.r), g: clamp01(c.g), b: clamp01(c.b), a: clamp01(c.a) });

/** CSS Color 5 `color-mix(in oklab, A p, B)` with premultiplied alpha; `p` in 0..1. */
export function mixOklab(a: Rgba, p: number, b: Rgba): Rgba {
  const A = rgbToLab(a), B = rgbToLab(b), q = 1 - p;
  const alpha = A.alpha * p + B.alpha * q;
  if (alpha <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (x: number, y: number) => (x * A.alpha * p + y * B.alpha * q) / alpha;
  return clampRgb(labToRgbUnclamped({ L: mix(A.L, B.L), a: mix(A.a, B.a), b: mix(A.b, B.b), alpha }));
}

type Lch = { L: number; C: number; H: number; alpha: number };
export function toOklch(c: Rgba): Lch {
  const p = rgbToLab(c);
  return { L: p.L, C: Math.hypot(p.a, p.b), H: Math.atan2(p.b, p.a), alpha: p.alpha };
}
/** OKLCH → sRGB, reducing chroma until the color is inside the sRGB gamut. */
export function fromOklch(o: Lch): Rgba {
  let lo = 0, hi = o.C;
  const at = (C: number) => labToRgbUnclamped({ L: o.L, a: C * Math.cos(o.H), b: C * Math.sin(o.H), alpha: o.alpha });
  if (inGamut(at(hi))) return clampRgb(at(hi));
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(at(mid))) lo = mid; else hi = mid;
  }
  return clampRgb(at(lo));
}

const hex2 = (v: number) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0').toUpperCase();
/** Opaque → `#RRGGBB`; translucent → `rgb(r g b / a)`. */
export function formatColor(c: Rgba): string {
  if (c.a >= 0.9995) return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  const n = (v: number) => Math.round(clamp01(v) * 255);
  return `rgb(${n(c.r)} ${n(c.g)} ${n(c.b)} / ${Math.round(c.a * 1000) / 1000})`;
}

const luminance = (c: Rgba) => 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
/** sRGB source-over composite of `fg` on an opaque `bg`. */
const over = (fg: Rgba, bg: Rgba): Rgba => ({
  r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1,
});
/** WCAG 2.x contrast ratio; a translucent foreground is composited on the background first. */
export function contrastRatio(fg: Rgba, bg: Rgba): number {
  const f = luminance(over(fg, bg)), b = luminance(bg);
  return (Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05);
}

// ── recipes ──────────────────────────────────────────────────────────────────

/** Operand: a custom property name (`--x`) or `white` / `black` / `transparent`. */
export type Operand = string;
export type Derived = { mix: [Operand, number, Operand] } | { ref: Operand };
export type Pair = {
  label: string;
  fg: Operand;
  bg: Operand;
  /** WCAG threshold: 4.5 for text, 3 for UI marks. */
  min: number;
  /** Brand input the guard may move to fix this pair. */
  adjust: 'primary' | 'accent' | 'ink';
  /** Token that may flip between candidates before an input is moved. */
  flip?: { token: string; candidates: Operand[] };
};
export type Recipe = {
  inputs: { primary: string; accent: string; ink: string };
  /** Design defaults of the three inputs (design.html :root). */
  defaults: { primary: string; accent: string; ink: string };
  /** Fixed materials and literals of the template (never moved by the guard). */
  constants: Record<string, string>;
  /** Derived tokens in dependency order (same numbers as tokens.css). */
  derived: Record<string, Derived>;
  pairs: Pair[];
};

/**
 * restaurant — design.html L57–83 (+ lifted tokens, see tokens.css header).
 * Pair list: plan §2.15.
 */
const restaurant: Recipe = {
  inputs: { primary: '--brand-primary', accent: '--brand-accent', ink: '--brand-ink' },
  defaults: { primary: '#B8104A', accent: '#FFB020', ink: '#2A1030' },
  constants: { '--c-paper': '#FFF8F4', '--c-mint': '#0F8F6B', '--c-chili': '#D9381E', '--c-on-primary': '#FFFFFF' },
  derived: {
    '--c-muted': { mix: ['--brand-ink', 58, '--c-paper'] },
    '--c-faint': { mix: ['--brand-ink', 38, '--c-paper'] },
    '--c-line': { mix: ['--brand-ink', 14, 'transparent'] },
    '--c-line-strong': { mix: ['--brand-ink', 30, 'transparent'] },
    '--c-primary-soft': { mix: ['--brand-primary', 10, '--c-paper'] },
    '--c-primary-deep': { mix: ['--brand-primary', 70, 'black'] },
    '--c-accent-soft': { mix: ['--brand-accent', 22, '--c-paper'] },
    '--c-mint-soft': { mix: ['--c-mint', 12, '--c-paper'] },
    '--c-chili-soft': { mix: ['--c-chili', 11, '--c-paper'] },
    '--c-on-accent': { ref: '--brand-ink' },
    '--c-cover-hi': { mix: ['--brand-primary', 92, 'white'] },
    '--c-tray-hi': { mix: ['--brand-ink', 92, 'white'] },
    '--c-paper-clear': { mix: ['--c-paper', 0, 'transparent'] },
    '--c-btn-shadow': { mix: ['--brand-primary', 80, 'black'] },
    // lifted from the W3 component CSS (tokens.css "Lifted from the W3 component CSS")
    '--c-stage-glow': { mix: ['--brand-primary', 22, 'transparent'] },
    '--c-header-bg': { mix: ['--c-paper', 90, 'transparent'] },
    '--c-rail-bg': { mix: ['--c-paper', 92, 'transparent'] },
    '--c-sheet-close-bg': { mix: ['--c-paper', 88, 'transparent'] },
    '--c-row-press': { mix: ['--brand-primary', 5, 'transparent'] },
    '--c-add-line': { mix: ['--brand-primary', 55, 'transparent'] },
    '--c-best-ink': { mix: ['--brand-accent', 35, '--brand-ink'] },
    '--c-limited-ink': { mix: ['--brand-accent', 30, '--brand-ink'] },
    '--c-ticket-fixed': { mix: ['--brand-primary', 55, '--brand-ink'] },
    '--c-meter-track': { mix: ['--brand-ink', 10, 'transparent'] },
    // lifted from the W4 component CSS (tokens.css "Lifted from the W4 component CSS")
    '--c-cover-frame': { mix: ['--brand-accent', 70, 'transparent'] },
    '--c-cover-frame-in': { mix: ['--brand-accent', 35, 'transparent'] },
    '--c-seal-hi': { mix: ['--brand-primary', 70, 'white'] },
    '--c-seal-ring': { mix: ['--brand-accent', 50, 'transparent'] },
    '--c-chapter-rule': { mix: ['--brand-primary', 30, 'transparent'] },
    // live table: design's fixed #1D0A22 is ink x .7; follows the brand (and the phone nav bar behind the page)
    '--c-table-ink': { mix: ['--brand-ink', 70, 'black'] },
    '--c-cover-vignette': { mix: ['--c-table-ink', 55, 'transparent'] },
  },
  pairs: [
    { label: 'ink text on paper', fg: '--brand-ink', bg: '--c-paper', min: 4.5, adjust: 'ink' },
    { label: 'muted text on paper', fg: '--c-muted', bg: '--c-paper', min: 4.5, adjust: 'ink' },
    { label: 'primary as text on paper', fg: '--brand-primary', bg: '--c-paper', min: 4.5, adjust: 'primary' },
    { label: 'primary text on primary-soft', fg: '--brand-primary', bg: '--c-primary-soft', min: 4.5, adjust: 'primary' },
    { label: 'text on primary', fg: '--c-on-primary', bg: '--brand-primary', min: 4.5, adjust: 'primary', flip: { token: '--c-on-primary', candidates: ['white', '--brand-ink'] } },
    { label: 'text on accent', fg: '--c-on-accent', bg: '--brand-accent', min: 4.5, adjust: 'accent', flip: { token: '--c-on-accent', candidates: ['--brand-ink', 'white'] } },
    { label: 'UI marks on paper', fg: '--c-line-strong', bg: '--c-paper', min: 3, adjust: 'ink' },
  ],
};

/**
 * universal — design.html L1724–1783 (+ the lifted tokens of
 * src/templates/universal/tokens.css). The mosaic palette t1–t6 is derived,
 * so any two brand colors stay in harmony (design U0.4).
 */
const universal: Recipe = {
  inputs: { primary: '--uv-primary', accent: '--uv-accent', ink: '--uv-ink' },
  defaults: { primary: '#1F5F63', accent: '#E58B5A', ink: '#15222A' },
  constants: { '--uv-bg': '#ECEFEE', '--uv-surface': '#FFFFFF', '--uv-sale': '#C8483A', '--uv-ok': '#2F7D5B', '--uv-low': '#B9741F', '--uv-on-primary': '#FFFFFF', '--uv-shade': '#0B1418' },
  derived: {
    '--uv-muted': { mix: ['--uv-ink', 56, '--uv-bg'] },
    '--uv-faint': { mix: ['--uv-ink', 30, '--uv-bg'] },
    '--uv-line': { mix: ['--uv-ink', 9, 'transparent'] },
    '--uv-line-2': { mix: ['--uv-ink', 16, 'transparent'] },
    '--uv-deep': { mix: ['--uv-primary', 55, '--uv-ink'] },
    '--uv-soft': { mix: ['--uv-primary', 9, '--uv-surface'] },
    '--uv-sale-soft': { mix: ['--uv-sale', 10, '--uv-surface'] },
    '--uv-t1': { ref: '--uv-primary' },
    '--uv-t2': { mix: ['--uv-primary', 42, '--uv-surface'] },
    '--uv-t3': { ref: '--uv-accent' },
    '--uv-t4': { mix: ['--uv-accent', 32, '--uv-surface'] },
    '--uv-t5': { ref: '--uv-deep' },
    '--uv-t6': { mix: ['--uv-primary', 12, '--uv-bg'] },
    '--uv-deep-hi': { mix: ['--uv-deep', 85, 'white'] },
    '--uv-page': { mix: ['--uv-bg', 70, '--uv-primary'] },
    '--uv-bar-bg': { mix: ['--uv-bg', 86, 'transparent'] },
    '--uv-veil': { mix: ['--uv-deep', 62, 'transparent'] },
    '--uv-veil-2': { mix: ['--uv-deep', 58, 'transparent'] },
    '--uv-veil-3': { mix: ['--uv-deep', 55, 'transparent'] },
    '--uv-ok-halo': { mix: ['--uv-ok', 22, 'transparent'] },
    '--uv-ok-soft': { mix: ['--uv-ok', 12, '--uv-surface'] },
    '--uv-hero-a': { mix: ['--uv-ink', 82, 'transparent'] },
    '--uv-hero-b': { mix: ['--uv-ink', 40, 'transparent'] },
    '--uv-face-t3': { mix: ['--uv-accent', 82, '--uv-ink'] },
    '--uv-low-soft': { mix: ['--uv-low', 12, '--uv-surface'] },
    '--uv-new-soft': { mix: ['--uv-accent', 16, '--uv-surface'] },
    '--uv-new-ink': { mix: ['--uv-accent', 60, '--uv-ink'] },
    '--uv-line-3': { mix: ['--uv-ink', 28, 'transparent'] },
    '--uv-meter-off': { mix: ['--uv-primary', 16, 'transparent'] },
  },
  pairs: [
    { label: 'ink text on background', fg: '--uv-ink', bg: '--uv-bg', min: 4.5, adjust: 'ink' },
    { label: 'muted text on surface', fg: '--uv-muted', bg: '--uv-surface', min: 4.5, adjust: 'ink' },
    { label: 'primary text on soft', fg: '--uv-primary', bg: '--uv-soft', min: 4.5, adjust: 'primary' },
    { label: 'text on primary', fg: '--uv-on-primary', bg: '--uv-primary', min: 4.5, adjust: 'primary', flip: { token: '--uv-on-primary', candidates: ['white', '--uv-ink'] } },
    { label: 'text on deep (hero, faces)', fg: 'white', bg: '--uv-deep', min: 4.5, adjust: 'primary' },
    { label: 'text on accent face', fg: 'white', bg: '--uv-face-t3', min: 4.5, adjust: 'accent' },
    { label: 'new badge text', fg: '--uv-new-ink', bg: '--uv-new-soft', min: 4.5, adjust: 'accent' },
    { label: 'UI marks on surface', fg: '--uv-line-3', bg: '--uv-surface', min: 3, adjust: 'ink' },
  ],
};

/**
 * retail — design.html L719–812 (+ the lifted tokens of
 * src/templates/retail/tokens.css). PackArt tints (owner D11) rotate through
 * six brand-derived tones by aisle index.
 */
const packTints = (n: number): Record<string, Derived> => ({
  [`--rt-pack-${n}-hi`]: { mix: [`--rt-pack-${n}`, 16, 'white'] },
  [`--rt-pack-${n}-lo`]: { mix: [`--rt-pack-${n}`, 7, 'white'] },
  [`--rt-pack-${n}-lt`]: { mix: [`--rt-pack-${n}`, 55, 'white'] },
});
const retail: Recipe = {
  inputs: { primary: '--rt-primary', accent: '--rt-accent', ink: '--rt-ink' },
  defaults: { primary: '#0E5B52', accent: '#FFD23F', ink: '#12202A' },
  constants: {
    '--rt-paper': '#EDF1EC', '--rt-paper-2': '#DFE6E0', '--rt-white': '#FFFFFF', '--rt-night': '#071317', '--rt-kraft': '#D3B385',
    '--rt-kraft-deep': '#A57D4A', '--rt-gold': '#EBC66E', '--rt-wood-2': '#C9A577', '--rt-sale': '#E0352B', '--rt-low': '#F08A24',
    '--rt-ok': '#13915F', '--rt-on-primary': '#FFFFFF',
  },
  derived: {
    '--rt-muted': { mix: ['--rt-ink', 58, '--rt-paper'] },
    '--rt-faint': { mix: ['--rt-ink', 36, '--rt-paper'] },
    '--rt-line': { mix: ['--rt-ink', 13, 'transparent'] },
    '--rt-line-strong': { mix: ['--rt-ink', 28, 'transparent'] },
    '--rt-primary-deep': { mix: ['--rt-primary', 60, 'black'] },
    '--rt-primary-soft': { mix: ['--rt-primary', 10, '--rt-paper'] },
    '--rt-accent-soft': { mix: ['--rt-accent', 30, '--rt-white'] },
    '--rt-on-accent': { ref: '--rt-ink' },
    '--rt-wall-lo': { mix: ['--rt-primary-deep', 65, '--rt-night'] },
    '--rt-sign-hi': { mix: ['--rt-primary', 80, 'white'] },
    '--rt-kraft-hi': { mix: ['--rt-kraft', 85, 'white'] },
    '--rt-wood-3': { mix: ['--rt-wood-2', 62, 'black'] },
    '--rt-gold-ring': { mix: ['--rt-gold', 55, 'transparent'] },
    '--rt-page-glow': { mix: ['--rt-primary', 35, 'transparent'] },
    '--rt-bulb-glow': { mix: ['--rt-gold', 70, 'transparent'] },
    '--rt-rail-bg': { mix: ['--rt-paper', 93, 'transparent'] },
    '--rt-accent-edge': { mix: ['--rt-accent', 70, 'black'] },
    '--rt-promo-muted': { mix: ['--rt-ink', 72, '--rt-accent'] },
    '--rt-ok-soft': { mix: ['--rt-ok', 12, '--rt-white'] },
    '--rt-btn-shadow': { mix: ['--rt-primary', 80, 'black'] },
    '--rt-low-soft': { mix: ['--rt-low', 14, '--rt-white'] },
    '--rt-low-ink': { mix: ['--rt-low', 70, 'black'] },
    '--rt-paper-clear': { mix: ['--rt-paper', 0, 'transparent'] },
    '--rt-paint': { mix: ['--rt-primary', 72, 'transparent'] },
    '--rt-paint-sale': { mix: ['--rt-sale', 75, 'transparent'] },
    '--rt-pack-1': { ref: '--rt-primary' },
    '--rt-pack-2': { ref: '--rt-accent' },
    '--rt-pack-3': { ref: '--rt-sale' },
    '--rt-pack-4': { ref: '--rt-ok' },
    '--rt-pack-5': { ref: '--rt-low' },
    '--rt-pack-6': { ref: '--rt-kraft-deep' },
    ...packTints(1), ...packTints(2), ...packTints(3), ...packTints(4), ...packTints(5), ...packTints(6),
  },
  pairs: [
    { label: 'ink text on paper', fg: '--rt-ink', bg: '--rt-paper', min: 4.5, adjust: 'ink' },
    { label: 'muted text on paper', fg: '--rt-muted', bg: '--rt-paper', min: 4.5, adjust: 'ink' },
    { label: 'text on primary (signs, add button)', fg: '--rt-on-primary', bg: '--rt-primary', min: 4.5, adjust: 'primary', flip: { token: '--rt-on-primary', candidates: ['white', '--rt-ink'] } },
    { label: 'white text on primary-deep (bar, wall)', fg: 'white', bg: '--rt-primary-deep', min: 4.5, adjust: 'primary' },
    { label: 'aisle number on primary-soft', fg: '--rt-primary', bg: '--rt-primary-soft', min: 4.5, adjust: 'primary' },
    { label: 'ink on accent (promo label, leaflet)', fg: '--rt-on-accent', bg: '--rt-accent', min: 4.5, adjust: 'accent' },
    { label: 'UI marks on paper', fg: '--rt-line-strong', bg: '--rt-paper', min: 3, adjust: 'ink' },
  ],
};

/**
 * boutique — design.html L1288–1363 (+ the lifted tokens of
 * src/templates/boutique/tokens.css). Contrast fixes per D25.
 */
const boutique: Recipe = {
  inputs: { primary: '--lx-primary', accent: '--lx-accent', ink: '--lx-ink' },
  defaults: { primary: '#5E7560', accent: '#C5A15A', ink: '#2E2620' },
  constants: {
    '--lx-wall': '#E4E7DE', '--lx-linen': '#F3EEE4', '--lx-oak-1': '#D2A878', '--lx-oak-2': '#B4834F', '--lx-oak-3': '#7E5530',
    '--lx-felt': '#2C312D', '--lx-felt-letter': '#F4F1EA', '--lx-kraft': '#CFAE80', '--lx-kraft-2': '#A9844F',
    '--lx-tape': '#EBC74A', '--lx-neon': '#FFE3C2', '--lx-neon-glow': '#FF9E6E',
    '--lx-sale': '#B5383A', '--lx-ok': '#4F7A55', '--lx-low': '#C27A2C',
    '--lx-room-dark': '#1E1C18', '--lx-offer-wall': '#2B2724', '--lx-tape-ink': '#1E1A16',
    '--lx-brass-ink': '#241806', '--lx-on-primary': '#FFFFFF',
  },
  derived: {
    '--lx-muted': { mix: ['--lx-ink', 68, '--lx-linen'] },
    '--lx-line': { mix: ['--lx-ink', 14, 'transparent'] },
    '--lx-primary-soft': { mix: ['--lx-primary', 14, '--lx-linen'] },
    '--lx-oak-mid': { mix: ['--lx-oak-1', 70, '--lx-oak-2'] },
    '--lx-oak-dark-hi': { mix: ['--lx-oak-3', 70, '--lx-oak-2'] },
    '--lx-int-hi': { mix: ['--lx-oak-2', 55, '--lx-oak-3'] },
    '--lx-int-lo': { mix: ['--lx-oak-3', 85, 'black'] },
    '--lx-kraft-hi': { mix: ['--lx-kraft', 80, 'white'] },
    '--lx-door-frame': { mix: ['--lx-oak-2', 80, 'black'] },
    '--lx-page-bg': { mix: ['--lx-primary', 35, '--lx-room-dark'] },
    '--lx-linen-deep': { mix: ['--lx-linen', 80, '--lx-kraft'] },
    '--lx-line-strong': { mix: ['--lx-ink', 26, 'transparent'] },
    '--lx-faint': { mix: ['--lx-ink', 40, '--lx-linen'] },
    '--lx-accent-soft': { mix: ['--lx-accent', 20, '--lx-linen'] },
    '--lx-ok-soft': { mix: ['--lx-ok', 12, '--lx-linen'] },
    '--lx-btn-shadow': { mix: ['--lx-ink', 80, 'black'] },
    '--lx-neon-halo': { mix: ['--lx-neon-glow', 70, 'transparent'] },
    '--lx-sale-hi': { mix: ['--lx-sale', 92, 'white'] },
    '--lx-primary-hi': { mix: ['--lx-primary', 90, 'white'] },
    '--lx-offer-bg': { mix: ['--lx-sale', 9, '--lx-linen'] },
    '--lx-sale-ink': { mix: ['--lx-sale', 80, 'black'] },
    '--lx-ok-ink': { mix: ['--lx-ok', 72, 'black'] },
    '--lx-btn-dis': { mix: ['--lx-ink', 40, '--lx-linen'] },
    '--lx-card-dash': { mix: ['--lx-ink', 25, 'transparent'] },
    '--lx-meter-track': { mix: ['--lx-ink', 10, 'transparent'] },
    '--lx-linen-clear': { mix: ['--lx-linen', 0, 'transparent'] },
    '--lx-art-1': { ref: '--lx-primary' },
    '--lx-art-2': { ref: '--lx-accent' },
    '--lx-art-3': { ref: '--lx-sale' },
    '--lx-art-4': { ref: '--lx-ok' },
    '--lx-art-5': { ref: '--lx-kraft-2' },
    '--lx-art-6': { ref: '--lx-ink' },
  },
  pairs: [
    { label: 'ink text on linen', fg: '--lx-ink', bg: '--lx-linen', min: 4.5, adjust: 'ink' },
    { label: 'muted text on linen', fg: '--lx-muted', bg: '--lx-linen', min: 4.5, adjust: 'ink' },
    { label: 'muted text on wall', fg: '--lx-muted', bg: '--lx-wall', min: 4.5, adjust: 'ink' },
    { label: 'linen text on ink (buttons, bag pill)', fg: '--lx-linen', bg: '--lx-ink', min: 4.5, adjust: 'ink' },
    { label: 'text on primary (dept pill, sage tag)', fg: '--lx-on-primary', bg: '--lx-primary', min: 4.5, adjust: 'primary', flip: { token: '--lx-on-primary', candidates: ['white', '--lx-ink'] } },
    { label: 'brass ink on accent (plaque, holder)', fg: '--lx-brass-ink', bg: '--lx-accent', min: 4.5, adjust: 'accent' },
    { label: 'ink on kraft (swing tag)', fg: '--lx-ink', bg: '--lx-kraft', min: 4.5, adjust: 'ink' },
    { label: 'white on sale (sale tag)', fg: 'white', bg: '--lx-sale', min: 4.5, adjust: 'ink' },
    { label: 'sale ink on offer notice', fg: '--lx-sale-ink', bg: '--lx-offer-bg', min: 4.5, adjust: 'ink' },
    { label: 'neon on ink (offer tag)', fg: '--lx-neon', bg: '--lx-ink', min: 4.5, adjust: 'ink' },
    { label: 'neon on offer wall', fg: '--lx-neon', bg: '--lx-offer-wall', min: 4.5, adjust: 'ink' },
    { label: 'felt letter on felt', fg: '--lx-felt-letter', bg: '--lx-felt', min: 4.5, adjust: 'ink' },
    { label: 'tape digits on tape', fg: '--lx-tape-ink', bg: '--lx-tape', min: 4.5, adjust: 'ink' },
    { label: 'UI marks on linen', fg: '--lx-line-strong', bg: '--lx-linen', min: 3, adjust: 'ink' },
  ],
};

/** Recipes of the shipped templates, keyed by template id (plan §2.2). */
export const BRAND_RECIPES: Record<string, Recipe> = { restaurant, universal, retail, boutique };

// ── derivation + guard ───────────────────────────────────────────────────────

export type Identity = { primary?: unknown; accent?: unknown };
export type PairReport = Pair & { ratio: number; required: number; pass: boolean };
export type Palette = {
  /** Custom properties to write on <html> (brand inputs + every derived token + flips). */
  vars: Record<string, string>;
  pairs: PairReport[];
  /** Inputs/tokens the guard changed, e.g. `primary L-0.08`, `--c-on-primary→--brand-ink`. */
  adjusted: string[];
};

/** Design rule (plan §2.1): ink = oklch(0.22, min(0.06, 0.35·C), H of primary). */
export function deriveInk(primary: Rgba): Rgba {
  const p = toOklch(primary);
  return fromOklch({ L: 0.22, C: Math.min(0.06, 0.35 * p.C), H: p.H, alpha: 1 });
}

type Inputs = { primary: Rgba; accent: Rgba; ink: Rgba };

function resolve(recipe: Recipe, inputs: Inputs, flips: Record<string, Operand>): Map<string, Rgba> {
  const v = new Map<string, Rgba>();
  v.set(recipe.inputs.primary, inputs.primary);
  v.set(recipe.inputs.accent, inputs.accent);
  v.set(recipe.inputs.ink, inputs.ink);
  for (const [k, c] of Object.entries(recipe.constants)) v.set(k, parseColor(c)!);
  const get = (o: Operand): Rgba => {
    const kw = KEYWORDS[o];
    if (kw) return kw;
    const c = v.get(o);
    if (!c) throw new Error(`brand recipe: unknown operand ${o}`);
    return c;
  };
  for (const [k, d] of Object.entries(recipe.derived)) {
    v.set(k, 'ref' in d ? get(d.ref) : mixOklab(get(d.mix[0]), d.mix[1] / 100, get(d.mix[2])));
  }
  for (const [k, o] of Object.entries(flips)) v.set(k, get(o));
  return v;
}

function ratioOf(map: Map<string, Rgba>, p: Pair): number {
  const g = (o: Operand) => KEYWORDS[o] ?? map.get(o)!;
  return contrastRatio(g(p.fg), g(p.bg));
}

const defaultRatios = new Map<Recipe, number[]>();
/** Required ratio = the WCAG threshold, or the design default's own ratio when the design itself is below it. */
function requiredRatios(recipe: Recipe): number[] {
  let r = defaultRatios.get(recipe);
  if (!r) {
    const d = recipe.defaults;
    const map = resolve(recipe, { primary: parseColor(d.primary)!, accent: parseColor(d.accent)!, ink: parseColor(d.ink)! }, {});
    r = recipe.pairs.map((p) => Math.min(p.min, Math.floor(ratioOf(map, p) * 10) / 10));
    defaultRatios.set(recipe, r);
  }
  return r;
}

const MAX_STEPS = 12;
const STEP_L = 0.05;

/**
 * Derive a template palette from the snapshot's `identity` (plan §2.1, §2.15).
 * Absent or malformed hex → the template's design defaults.
 */
export function derivePalette(templateId: string, identity: Identity = {}): Palette {
  const recipe = BRAND_RECIPES[templateId] ?? restaurant;
  const pick = (x: unknown, dflt: string) => (typeof x === 'string' && HEX6.test(x) ? parseColor(x)! : parseColor(dflt)!);
  const primary = pick(identity.primary, recipe.defaults.primary);
  const hasPrimary = typeof identity.primary === 'string' && HEX6.test(identity.primary);
  const inputs: Inputs = {
    primary,
    accent: pick(identity.accent, recipe.defaults.accent),
    ink: hasPrimary ? deriveInk(primary) : parseColor(recipe.defaults.ink)!,
  };
  const required = requiredRatios(recipe);
  const flips: Record<string, Operand> = {};
  const adjusted: string[] = [];
  const shift: Record<'primary' | 'accent' | 'ink', number> = { primary: 0, accent: 0, ink: 0 };

  let map = resolve(recipe, inputs, flips);
  for (let step = 0; step < MAX_STEPS; step++) {
    const failing = recipe.pairs.findIndex((p, i) => ratioOf(map, p) < required[i] - 1e-6);
    if (failing < 0) break;
    const pair = recipe.pairs[failing];
    // 1) a flip alone may fix it
    if (pair.flip) {
      const ok = pair.flip.candidates.find((c) => ratioOf(resolve(recipe, inputs, { ...flips, [pair.flip!.token]: c }), pair) >= required[failing] - 1e-6);
      if (ok !== undefined && flips[pair.flip.token] !== ok) {
        flips[pair.flip.token] = ok;
        adjusted.push(`${pair.flip.token}→${ok}`);
        map = resolve(recipe, inputs, flips);
        continue;
      }
    }
    // 2) move the input in OKLCH lightness, in whichever direction helps this pair
    const key = pair.adjust;
    const lch = toOklch(inputs[key]);
    const tryL = (dl: number) => {
      const c = fromOklch({ ...lch, L: Math.min(1, Math.max(0, lch.L + dl)) });
      const next = { ...inputs, [key]: c };
      return { c, ratio: ratioOf(resolve(recipe, next, flips), pair) };
    };
    const darker = tryL(-STEP_L), lighter = tryL(STEP_L);
    const best = darker.ratio >= lighter.ratio ? darker : lighter;
    inputs[key] = best.c;
    shift[key] += best === darker ? -STEP_L : STEP_L;
    map = resolve(recipe, inputs, flips);
  }
  for (const k of ['primary', 'accent', 'ink'] as const) {
    if (shift[k]) adjusted.push(`${k} L${shift[k] > 0 ? '+' : ''}${shift[k].toFixed(2)}`);
  }

  const vars: Record<string, string> = {};
  for (const k of [recipe.inputs.primary, recipe.inputs.accent, recipe.inputs.ink, ...Object.keys(recipe.derived), ...Object.keys(flips)]) {
    vars[k] = formatColor(map.get(k)!);
  }
  const pairs = recipe.pairs.map((p, i) => {
    const ratio = ratioOf(map, p);
    return { ...p, ratio, required: required[i], pass: ratio >= required[i] - 1e-6 };
  });
  return { vars, pairs, adjusted };
}

/** Write a palette inline on an element (normally <html>). */
export function applyPalette(el: HTMLElement, vars: Record<string, string>): void {
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
}

/** `false` on engines without color-mix() (plan §2.1 step 5; also a motion-tier signal). */
export function supportsColorMix(): boolean {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', 'color-mix(in oklab, red, blue)');
}
