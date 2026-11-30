'use client';
/**
 * MosaicArt (design L1800–1811, L4859–4897): a tile mosaic generated from a
 * fixed seed (public ids, plan §7.1.2), so the same item / category / place
 * always gets the same drawing. Decorative only (aria-hidden): it is never a
 * product image (owner D1: photo-less items get a mosaic tile).
 * - mosaicAssemble: tiles scale in when the art enters the view (full tier;
 *   lite / none show it assembled, CSS L1811).
 * - mosaicBreath: every 1.5 s one tile of two visible "live" arts turns a
 *   quarter (full tier only; paused offscreen and while the tab is hidden, I-12).
 * Item thumbnails are neither live nor assembling: they cost one static SVG
 * each, and the rows carry content-visibility (CSS).
 */
import { useEffect, useMemo, useRef } from 'react';
import { readMotionTier, tokenMs } from '@/src/core/motion';

const hash = (s: string) => {
  let x = 2166136261;
  for (const ch of s) {
    x ^= ch.codePointAt(0)!;
    x = Math.imul(x, 16777619);
  }
  return x >>> 0;
};
const rng = (seed: number) => {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Motif = [number, (x: number, y: number) => string];
/** MosaicMotifs (design L4865): quarter circle, half circle, dot, arch, triangle, ring, leaf, dots, scoop. */
const MOTIFS: Motif[] = [
  [4, (x, y) => `<path d="M${x} ${y}H${x + 10}A10 10 0 0 1 ${x} ${y + 10}Z"/>`],
  [2, (x, y) => `<path d="M${x} ${y + 10}A5 5 0 0 1 ${x + 10} ${y + 10}Z"/>`],
  [2, (x, y) => `<circle cx="${x + 5}" cy="${y + 5}" r="3.4"/>`],
  [2, (x, y) => `<path d="M${x + 2} ${y + 10}V${y + 5.5}A3 3 0 0 1 ${x + 8} ${y + 5.5}V${y + 10}Z"/>`],
  [1, (x, y) => `<path d="M${x} ${y}H${x + 10}L${x} ${y + 10}Z"/>`],
  [1, (x, y) => `<circle cx="${x + 5}" cy="${y + 5}" r="3" data-ring="1"/>`],
  [2, (x, y) => `<path d="M${x} ${y + 10}A10 10 0 0 1 ${x + 10} ${y}A10 10 0 0 1 ${x} ${y + 10}Z"/>`],
  [1, (x, y) => `<circle cx="${x + 3}" cy="${y + 3}" r="1.2"/><circle cx="${x + 7}" cy="${y + 3}" r="1.2"/><circle cx="${x + 3}" cy="${y + 7}" r="1.2"/><circle cx="${x + 7}" cy="${y + 7}" r="1.2"/>`],
  [2, (x, y) => `<path d="M${x} ${y + 10}A10 10 0 0 1 ${x + 10} ${y}V${y + 10}Z"/>`],
];
const TOTAL = MOTIFS.reduce((s, [w]) => s + w, 0);
export const PAIRS = [['c1', 'c4'], ['c5', 'c3'], ['c6', 'c1'], ['c2', 'c5'], ['c4', 'c1'], ['c3', 'c6'], ['c5', 'c2'], ['c6', 'c3'], ['c1', 'c6'], ['c6', 'c5']];
export const PAIRS_SOFT = [['c6', 'c2'], ['c6', 'c4'], ['c2', 'c6'], ['c4', 'c6'], ['c6', 'c1'], ['c2', 'c1'], ['c4', 'c3'], ['c6', 'c3'], ['c6', 'c2'], ['c2', 'c4']];

const pick = (r: () => number) => {
  let k = r() * TOTAL;
  for (const [w, f] of MOTIFS) {
    k -= w;
    if (k <= 0) return f;
  }
  return MOTIFS[0][1];
};

/** One 10×10 tile (design uvCellSVG). */
export function cellSVG(r: () => number, x: number, y: number, d = 0, pairs = PAIRS): string {
  const [bg, fg] = pairs[Math.floor(r() * pairs.length)];
  const motif = pick(r)(x, y);
  const rot = Math.floor(r() * 4) * 90;
  const shape = motif.includes('data-ring') ? motif.replace('/>', ` class="s${fg.slice(1)}"/>`) : motif;
  return `<rect x="${x}" y="${y}" width="10" height="10" class="${bg}"/><g class="m ${fg}" style="--d:${d};rotate:${rot}deg"><rect x="${x}" y="${y}" width="10" height="10" fill="none"/>${shape}</g>`;
}

export const seeded = (seed: string) => rng(hash(seed));

/** A whole cols×rows mosaic (design uvArt): same seed = same drawing. */
export function artSVG(seed: string, cols: number, rows: number, pending = false): string {
  const r = seeded(seed);
  let cells = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells += cellSVG(r, i * 10, j * 10, i + j);
  return `<svg class="uv-art${pending ? ' is-pending' : ''}" viewBox="0 0 ${cols * 10} ${rows * 10}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${cells}</svg>`;
}

// ── assemble + breath (one observer and one timer for the whole page) ──────
const visible = new Set<Element>();
let io: IntersectionObserver | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let held = false;

function assemble(svg: Element) {
  svg.classList.remove('is-pending');
  svg.classList.add('is-in');
  setTimeout(() => svg.classList.add('is-settled'), tokenMs('--uv-dur-assemble', 620) + 34 * 20);
}

/** While the welcome layer is up, arts wait; `releaseArts()` assembles the visible ones. */
export function holdArts(on: boolean) {
  held = on;
  if (on) return;
  document.querySelectorAll('.uv-art.is-pending').forEach((a) => {
    const r = a.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) assemble(a);
  });
}

function breath() {
  if (readMotionTier() !== 'full' || document.hidden) return;
  const arts = [...visible].filter((a) => a.getAttribute('data-live') && !a.classList.contains('is-pending'));
  for (let k = 0; k < 2 && arts.length; k++) {
    const ms = arts[Math.floor(Math.random() * arts.length)].querySelectorAll<SVGGElement>('.m');
    const m = ms[Math.floor(Math.random() * ms.length)];
    if (m) m.style.rotate = `${(parseFloat(m.style.rotate) || 0) + 90}deg`;
  }
}

function observe(svg: Element) {
  if (typeof IntersectionObserver === 'undefined') {
    if (svg.classList.contains('is-pending')) assemble(svg);
    return;
  }
  io ??= new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          visible.add(e.target);
          if (!held && e.target.classList.contains('is-pending')) assemble(e.target);
        } else visible.delete(e.target);
      }),
    { threshold: 0.15 },
  );
  io.observe(svg);
  timer ??= setInterval(breath, tokenMs('--uv-dur-breath', 1500));
}

function unobserve(svg: Element) {
  io?.unobserve(svg);
  visible.delete(svg);
}

/** Generated mosaic, absolutely filling its parent unless `className` is given. */
export function Mosaic({ seed, cols, rows, live, build, className }: { seed: string; cols: number; rows: number; live?: boolean; build?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const html = useMemo(() => {
    const svg = artSVG(seed, cols, rows, !!build && readMotionTier() === 'full');
    return live ? svg.replace('<svg ', '<svg data-live="1" ') : svg;
  }, [seed, cols, rows, live, build]);
  useEffect(() => {
    const svg = ref.current?.firstElementChild;
    if (!svg || (!live && !build)) return;
    observe(svg);
    return () => unobserve(svg);
  }, [html, live, build]);
  return <span ref={ref} className={className ?? 'uv-fill'} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}
