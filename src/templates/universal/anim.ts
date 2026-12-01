/**
 * universal motion registry (design UV_ANIM L5184–5328; plan §7.3.3 tiers).
 * - Tile layers (mosaicRipple / mosaicCover, 3D per tile): the welcome exit
 *   and the long cover (language change, offer "see items" jump).
 *   lite = a 2D label plate crossfade, none = instant.
 * - flashCover (owner D3): the category-chip transition, kept as a mosaic but
 *   short: ONE overlay (a single generated mosaic SVG) revealed by a
 *   clip-path circle from the tap point, the jump happens under it, then it
 *   fades out. One element animates, whatever the item count. ≈ 300 ms.
 * - inkSlide (the dark chip indicator), viewMorph (FLIP of visible thumbs),
 *   tilePop (V-2: a photo ghost flies 2D; a mosaic ghost may flip in 3D).
 * Durations come from the tokens via tokenMs (pitfalls: never parseFloat).
 */
import { readMotionTier, tokenMs } from '@/src/core/motion';
import { PAIRS, PAIRS_SOFT, artSVG, cellSVG, seeded } from './art';

const tok = (name: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Pt = { x: number; y: number };
const centerOf = (el: Element | null): Pt => {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
};

/** Tile grid markup covering the viewport (design layer): ≥ 6 columns, cells ≈ 90px on wide screens. */
export function tilesHTML(seed: string, soft: boolean): string {
  const W = window.innerWidth;
  const cols = Math.max(6, Math.round(W / 90));
  const cell = W / cols;
  const rows = Math.ceil(window.innerHeight / cell);
  const r = seeded(seed);
  let html = '';
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      html += `<div class="uv-mt" data-x="${(i + 0.5) * cell}" data-y="${(j + 0.5) * cell}"><svg class="uv-art" viewBox="0 0 10 10" aria-hidden="true">${cellSVG(r, 0, 0, 0, soft ? PAIRS_SOFT : PAIRS)}</svg></div>`;
  return `<div class="uv-grid" style="--cols:${cols};--cell:${cell}px">${html}</div>`;
}

/** mosaicRipple (3D): every tile flips around the axis perpendicular to its direction from the tap, delayed by its distance. */
export function ripple(layer: HTMLElement, origin: Pt, phase: 'in' | 'out', k = 1): Promise<unknown> {
  const tiles = [...layer.querySelectorAll<HTMLElement>('.uv-mt')];
  const lr = layer.getBoundingClientRect();
  const ox = origin.x - lr.left, oy = origin.y - lr.top;
  const pos = tiles.map((t) => ({ x: +t.dataset.x! - ox, y: +t.dataset.y! - oy }));
  const maxD = Math.max(1, ...pos.map((p) => Math.hypot(p.x, p.y)));
  const spread = tokenMs('--uv-dur-ripple', 1000) * k;
  const dur = tokenMs('--uv-dur-tile', 560) * (k < 1 ? 0.8 : 1);
  const ang = parseFloat(tok('--uv-ang-flip', '110deg'));
  const easing = tok('--uv-ease-flip', 'ease');
  return Promise.all(
    tiles.map((t, i) => {
      const d = Math.hypot(pos[i].x, pos[i].y) || 1;
      const away = { transform: `rotate3d(${(-pos[i].y / d).toFixed(3)}, ${(pos[i].x / d).toFixed(3)}, 0, ${ang}deg) translateZ(-30px)`, opacity: 0 };
      const home = { transform: 'none', opacity: 1 };
      return t.animate(phase === 'out' ? [home, away] : [away, home], { duration: dur, delay: (d / maxD) * spread, easing, fill: 'both' }).finished;
    }),
  );
}

function labelEl(title: string, sub?: string | null): HTMLElement {
  const lab = document.createElement('div');
  lab.className = 'uv-cover-label';
  const b = document.createElement('b');
  b.textContent = title;
  lab.append(b);
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    lab.append(s);
  }
  return lab;
}

/**
 * The long cover (design mosaicCover): tiles close the screen from the tap,
 * the label shows, the change happens, the tiles open again.
 */
export async function longCover(seed: string, from: Element | null, onMid: () => void, label: { title: string; sub?: string | null }): Promise<void> {
  const tier = readMotionTier();
  if (tier === 'none') return onMid();
  const layer = document.createElement('div');
  layer.className = 'uv-layer uv-layer--cover';
  layer.setAttribute('aria-hidden', 'true');
  const lab = labelEl(label.title, label.sub);
  if (tier === 'lite') {
    // lite: 2D crossfade with the label plate
    layer.classList.add('uv-layer--plain');
    layer.append(lab);
    document.body.append(layer);
    try {
      await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'forwards' }).finished;
      lab.style.opacity = '1';
      onMid();
      await wait(120);
      await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished;
    } finally {
      layer.remove();
    }
    return;
  }
  layer.innerHTML = tilesHTML(`${seed}:cover`, false);
  layer.append(lab);
  document.body.append(layer);
  const o = centerOf(from);
  const ease = tok('--uv-ease-out', 'ease-out');
  try {
    await ripple(layer, o, 'in', 0.62);
    await lab.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: ease, fill: 'forwards' }).finished;
    onMid();
    await wait(140);
    lab.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.95)' }], { duration: 200, fill: 'forwards' });
    await ripple(layer, { x: window.innerWidth - o.x, y: window.innerHeight - o.y }, 'out', 0.62);
  } finally {
    layer.remove();
  }
}

/** Fast chip transition (owner D3): one mosaic overlay, circle reveal (in), jump, fade (out). */
export async function flashCover(seed: string, from: Element | null, onMid: () => void): Promise<void> {
  const tier = readMotionTier();
  if (tier === 'none') return onMid();
  const layer = document.createElement('div');
  layer.className = 'uv-flash';
  layer.setAttribute('aria-hidden', 'true');
  if (tier === 'full') {
    const cols = Math.max(6, Math.round(window.innerWidth / 90));
    layer.innerHTML = artSVG(`${seed}:flash`, cols, Math.ceil((cols * window.innerHeight) / window.innerWidth));
  }
  document.body.append(layer);
  const o = centerOf(from);
  const R = Math.hypot(Math.max(o.x, window.innerWidth - o.x), Math.max(o.y, window.innerHeight - o.y));
  try {
    if (tier === 'full') {
      await layer.animate([{ clipPath: `circle(0px at ${o.x}px ${o.y}px)` }, { clipPath: `circle(${R}px at ${o.x}px ${o.y}px)` }], { duration: tokenMs('--uv-dur-flash-in', 100), easing: tok('--uv-ease-in', 'ease-in'), fill: 'forwards' }).finished;
    } else {
      await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, fill: 'forwards' }).finished;
    }
    onMid();
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: tokenMs('--uv-dur-flash-out', 120), easing: tok('--uv-ease-out', 'ease-out'), fill: 'forwards' }).finished;
  } finally {
    layer.remove();
  }
}

/** Welcome exit (design enter): the card shrinks, the tiles flip away from the button. */
export async function enterRipple(layer: HTMLElement, card: HTMLElement | null, btn: Element | null): Promise<void> {
  const tier = readMotionTier();
  if (tier !== 'full') {
    if (tier === 'lite') await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished;
    return;
  }
  card?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }], { duration: 300, easing: tok('--uv-ease-in', 'ease-in'), fill: 'forwards' });
  await ripple(layer, centerOf(btn), 'out');
}

/** inkSlide: the dark indicator slides to the chip and stretches on the way (horizontal or vertical bar). */
export function inkTo(sc: HTMLElement | null, id: string | null, instant = false): void {
  const ind = sc?.querySelector<HTMLElement>('.uv-nav__ind');
  const chip = id && sc ? sc.querySelector<HTMLElement>(`.uv-chip[data-cat="${id}"]`) : null;
  if (!sc || !ind || !chip) return;
  const vertical = getComputedStyle(sc).flexDirection === 'column';
  const [pos, size] = vertical ? (['top', 'height'] as const) : (['left', 'width'] as const);
  const from = { p: vertical ? ind.offsetTop : ind.offsetLeft, s: vertical ? ind.offsetHeight : ind.offsetWidth };
  const to = { p: vertical ? chip.offsetTop : chip.offsetLeft, s: vertical ? chip.offsetHeight : chip.offsetWidth };
  ind.style.cssText = vertical ? `top:${to.p}px;height:${to.s}px;left:0;width:100%` : `left:${to.p}px;width:${to.s}px`;
  const still = instant || readMotionTier() === 'none';
  if (!still && from.s && ind.animate) {
    const mid = { p: Math.min(from.p, to.p), s: Math.abs(to.p - from.p) + (to.p > from.p ? to.s : from.s) };
    ind.animate([{ [pos]: `${from.p}px`, [size]: `${from.s}px` }, { [pos]: `${mid.p}px`, [size]: `${mid.s}px`, offset: 0.45 }, { [pos]: `${to.p}px`, [size]: `${to.s}px` }], { duration: tokenMs('--uv-dur-ink', 460), easing: tok('--uv-ease-out', 'ease-out') });
  }
  // keep the active chip in view inside the strip (never scrolls the page)
  const d = chip.getBoundingClientRect(), r = sc.getBoundingClientRect();
  const behavior = still ? 'instant' : 'smooth';
  if (vertical) sc.scrollBy({ top: d.top + d.height / 2 - (r.top + r.height / 2), behavior });
  else sc.scrollBy({ left: d.left + d.width / 2 - (r.left + r.width / 2), behavior });
}

/** viewMorph (FLIP): visible thumbs travel from the list to the grid; the reading anchor is kept. */
export function viewMorph(apply: () => void, offset: number): void {
  const vis = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.bottom > -200 && r.top < window.innerHeight + 200;
  };
  const thumbs = [...document.querySelectorAll<HTMLElement>('.uv-main .uv-thumb')].filter(vis);
  const first = new Map(thumbs.map((t) => [t, t.getBoundingClientRect()]));
  const anchor = [...document.querySelectorAll<HTMLElement>('.uv-main .uv-item')].find((el) => el.getBoundingClientRect().top > offset);
  const aTop = anchor?.getBoundingClientRect().top ?? 0;
  apply();
  if (anchor) window.scrollBy(0, anchor.getBoundingClientRect().top - aTop);
  const tier = readMotionTier();
  if (tier === 'none') return;
  if (tier === 'lite') {
    document.querySelector('.uv-main')?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 220 });
    return;
  }
  const easing = tok('--uv-ease-out', 'ease-out');
  first.forEach((a, el) => {
    const b = el.getBoundingClientRect();
    if (!b.width) return;
    el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 520, easing });
  });
  document.querySelectorAll<HTMLElement>('.uv-main .uv-item__body').forEach((el) => vis(el) && el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 140, fill: 'backwards' }));
}

/**
 * tilePop (design L5274–5292, V-2 / I-2): a 64px ghost flies in an arc to the
 * cart. A photo ghost stays 2D (products are never 3D); a mosaic ghost (no
 * photo, generated art) keeps the design's 3D flip.
 */
export function tilePop(from: Element | null, target: Element | null, seed: string, img: string | null): Promise<void> {
  const tier = readMotionTier();
  if (!from || !target || tier === 'none') return Promise.resolve();
  const a = from.getBoundingClientRect(), t = target.getBoundingClientRect();
  const s = 64;
  const x0 = a.left + a.width / 2 - s / 2, y0 = a.top + a.height / 2 - s / 2;
  const dx = t.left + t.width / 2 - s / 2 - x0, dy = t.top + t.height / 2 - s / 2 - y0;
  const g = document.createElement('div');
  g.className = 'uv-ghost';
  g.style.cssText = `left:${x0}px;top:${y0}px`;
  if (img) {
    const im = document.createElement('img');
    im.src = img;
    im.alt = '';
    g.append(im);
  } else g.innerHTML = artSVG(seed, 2, 2);
  document.body.append(g);
  const lift = Math.min(dy * 0.5, 0) - 70;
  // plan §7.3.3: full = photo arc + scale (2D) / mosaic 3D flip; lite = the arc only
  const frames: Keyframe[] =
    tier === 'lite'
      ? [
          { transform: 'none', easing: 'cubic-bezier(.3,0,.6,.5)' },
          { transform: `translate(${dx * 0.5}px, ${lift}px)`, offset: 0.5, easing: 'cubic-bezier(.4,.5,.6,1)' },
          { transform: `translate(${dx}px, ${dy}px)`, opacity: 0.3 },
        ]
      : img
      ? [
          { transform: 'none', easing: 'cubic-bezier(.3,0,.6,.5)' },
          { transform: `translate(${dx * 0.5}px, ${lift}px) scale(.8)`, offset: 0.5, easing: 'cubic-bezier(.4,.5,.6,1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(.5)`, opacity: 0.3 },
        ]
      : [
          { transform: 'perspective(500px) none', easing: 'cubic-bezier(.3,0,.6,.5)' },
          { transform: `perspective(500px) translate(${dx * 0.5}px, ${lift}px) rotateY(90deg) scale(.8)`, offset: 0.5, easing: 'cubic-bezier(.4,.5,.6,1)' },
          { transform: `perspective(500px) translate(${dx}px, ${dy}px) rotateY(180deg) scale(.5)`, opacity: 0.3 },
        ];
  return g
    .animate(frames, { duration: tokenMs('--uv-dur-pop', 720), fill: 'forwards' })
    .finished.then(
      () => g.remove(),
      () => g.remove(),
    );
}

/** uvBump on the cart tile after an add. */
export function bump(el: Element | null): void {
  if (!el || readMotionTier() === 'none') return;
  el.classList.remove('is-bump');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('is-bump');
}
