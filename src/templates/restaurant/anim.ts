/**
 * restaurant ANIM registry (design L2790–2920, plan §7.3.2). Every entry
 * keeps the design's keyframes, token durations, easings and angles, and
 * branches on the motion tier (core/motion):
 *   coverOpen    full 3D rotateY | lite 2D slide + fade along the spine (400 ms) | none fade 120 ms
 *   coverClose   full 3D rotateY | lite 2D fade-in | none instant
 *   coverDrag    full only (lite / none: the button only) — in cover.tsx
 *   pageTurn     full 3D chapter page | lite 2D fade in/out (220 ms each) | none jump
 *   langFlip     full 3D two-faced card | lite 2D crossfade card | none instant swap
 *   sheetUnfold  the item photo flap is revealed in 2D (V-1, I-1): clip-path + brightness, full only
 *   trayBump, scribbleDraw, ticketFlip, limitedPulse, steamRise, foilShimmer,
 *   arrowNudge, doodleDraw: CSS (restaurant.css) + tier rules there.
 *   stampPress   once, when an unavailable row enters the view (threshold .8).
 *   rowFlash     on arrival from the index.
 * The chapter page and the language card are non-item overlays (3D allowed,
 * plan §7.7); they are built here as plain DOM, like the design, and removed
 * when their animation ends. They never contain item photos.
 */
import { readMotionTier, tokenMs, type MotionTier } from '@/src/core/motion';

const css = () => getComputedStyle(document.documentElement);
const tok = (name: string, fallback = '') => css().getPropertyValue(name).trim() || fallback;
const ms = (name: string, fallback: number) => tokenMs(name, fallback);
/** Book direction (tokens.css `--turn-sign`): 1 in RTL (spine right), -1 in LTR. */
const sign = () => (document.documentElement.dir === 'ltr' ? -1 : 1);
const canAnimate = () => typeof document.body.animate === 'function';
const tier = (): MotionTier => (canAnimate() ? readMotionTier() : 'none');

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

/** `<span class="ic"><svg><use href="#id"/></svg></span>` from the inlined sprites. */
function iconEl(id: string): HTMLElement {
  const wrap = el('span', 'ic');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  wrap.append(svg);
  return wrap;
}

function overlay(...children: HTMLElement[]): HTMLElement {
  const layer = el('div', 'overlay3d');
  layer.setAttribute('aria-hidden', 'true');
  layer.append(...children);
  document.body.append(layer);
  return layer;
}

const EASE_OUT = () => tok('--ease-out-soft', 'cubic-bezier(.22, 1, .36, 1)');
const EASE_PAPER = () => tok('--ease-paper', 'cubic-bezier(.45, .05, .2, 1)');
const EASE_IN = () => tok('--ease-in', 'cubic-bezier(.55, 0, .75, .2)');
const EASE_SPRING = () => tok('--ease-spring', 'cubic-bezier(.34, 1.56, .64, 1)');

let activeTurn: { layer: HTMLElement; mid: ReturnType<typeof setTimeout> | null } | null = null;

// ── cover ────────────────────────────────────────────────────────────────────

export const coverOpenAngle = () => parseFloat(tok('--ang-cover-open', '168deg')) || 168;

/** coverOpen: the cover turns around the spine and reveals the book (resolves when the scene may unmount). */
export async function coverOpen(scene: HTMLElement, cover: HTMLElement, fromAngle = 0): Promise<void> {
  const t = tier();
  const s = sign();
  if (t === 'none') {
    await scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms('--dur-instant', 120), fill: 'forwards' }).finished;
    return;
  }
  if (t === 'lite') {
    await scene.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${s * 40}%)` }], { duration: 400, easing: EASE_OUT(), fill: 'forwards' }).finished;
    return;
  }
  const dur = ms('--dur-cover', 1150);
  const book = document.querySelector('.book');
  const shade = scene.querySelector('.cover__shade');
  const dim = scene.querySelector('.cover-scene__dim');
  // the book is the whole menu (hundreds of rows/photos once it has been browsed): animating `filter` on it, or blurring its sticky bars
  // behind a scaling ancestor, re-rasterizes all of it each frame and the turn degrades to a jump. Transform + a viewport-sized dim only.
  const root = document.documentElement;
  root.classList.add('is-cover-anim');
  try {
    book?.animate([{ transform: 'scale(.965)' }, { transform: 'none' }], { duration: dur, easing: EASE_OUT() });
    // phones: the dim is 0 (the book fills the screen), so it plays the old brightness dip; desktop: it already is the table, leave it
    if (dim && getComputedStyle(dim).opacity === '0') dim.animate([{ opacity: 0.18 }, { opacity: 0 }], { duration: dur, easing: EASE_OUT() });
    shade?.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.5 }, { opacity: 0 }], { duration: dur });
    await cover.animate([{ transform: `rotateY(${fromAngle * s}deg)` }, { transform: `rotateY(${coverOpenAngle() * s}deg)` }], {
      duration: dur * (1 - Math.abs(fromAngle) / 180),
      easing: EASE_PAPER(),
      fill: 'forwards',
    }).finished;
    await scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished;
  } finally {
    root.classList.remove('is-cover-anim');
  }
}

/** coverClose: from the last page the cover closes back over the book. */
export async function coverClose(scene: HTMLElement, cover: HTMLElement): Promise<void> {
  const t = tier();
  cover.style.transform = 'none';
  if (t === 'none') return;
  if (t === 'lite') {
    await scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--dur-base', 260), easing: EASE_OUT() }).finished;
    return;
  }
  const a = coverOpenAngle() * sign();
  cover.style.transform = `rotateY(${a}deg)`;
  const root = document.documentElement;
  root.classList.add('is-cover-anim');
  const anim = cover.animate([{ transform: `rotateY(${a}deg)` }, { transform: 'rotateY(0deg)' }], { duration: ms('--dur-cover', 1150), easing: EASE_PAPER(), fill: 'forwards' });
  try {
    await anim.finished;
  } finally {
    root.classList.remove('is-cover-anim');
    cover.style.transform = 'rotateY(0deg)';
    // a lingering fill:forwards animation would override the inline transform the drag sets, so the reopened cover would not follow the finger
    anim.cancel();
  }
}

/** coverDrag release below 50°: the cover springs back shut. */
export function coverSettle(cover: HTMLElement, angle: number): void {
  const a = angle * sign();
  const done = () => {
    cover.style.transform = 'rotateY(0deg)';
  };
  if (!canAnimate()) return done();
  cover.animate([{ transform: `rotateY(${a}deg)` }, { transform: 'rotateY(0deg)' }], { duration: 420, easing: EASE_SPRING() }).finished.then(done, done);
}

/** Drag angle for a pointer delta (design coverDrag: 200° per cover width, clamped). */
export function dragAngle(dx: number, width: number): number {
  const max = parseFloat(tok('--ang-cover-drag-max', '165deg')) || 165;
  return Math.max(0, Math.min(max, (sign() * dx) / Math.max(1, width) * 200));
}

// ── pageTurn (ChapterPage) ───────────────────────────────────────────────────

export type ChapterInfo = { num: string; title: string; count: string | null; icon: string | null; img: string | null };

/**
 * pageTurn: the chapter page comes from behind, lies flat over the book and
 * turns forward over the spine; the content under it changes at 45 %.
 */
export async function pageTurn(info: ChapterInfo, forward: boolean, onMid: () => void): Promise<void> {
  if (activeTurn) {
    if (activeTurn.mid !== null) clearTimeout(activeTurn.mid);
    activeTurn.layer.remove();
    activeTurn = null;
  }
  const t = tier();
  if (t === 'none') return onMid();
  const page = el('div', 'chapter-page');
  page.append(el('div', 'chapter-page__pattern'), el('span', 'chapter-page__num', info.num));
  if (info.icon || info.img) {
    const art = el('span', 'chapter-page__art');
    if (info.icon) art.append(iconEl(info.icon));
    else {
      const img = document.createElement('img');
      img.src = info.img!;
      img.alt = '';
      img.className = 'chapter-page__img';
      art.append(img);
    }
    page.append(art);
  }
  page.append(el('h2', 'chapter-page__title', info.title));
  if (info.count) page.append(el('span', 'chapter-page__count', info.count));
  const shade = el('i', 'chapter-page__shade');
  page.append(shade);
  const layer = overlay(page);
  const turn = { layer, mid: null as ReturnType<typeof setTimeout> | null };
  activeTurn = turn;
  try {
    if (t === 'lite') {
      page.style.transform = 'none';
      await page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASE_OUT(), fill: 'forwards' }).finished;
      if (activeTurn !== turn) return;
      onMid();
      await page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: EASE_IN(), fill: 'forwards' }).finished;
      return;
    }
    const s = sign() * (forward ? 1 : -1);
    const a = parseFloat(tok('--ang-page-out', '100deg')) || 100;
    const dur = ms('--dur-page', 820);
    shade.animate([{ opacity: 0.9 }, { opacity: 0, offset: 0.4 }, { opacity: 0, offset: 0.62 }, { opacity: 0.9 }], { duration: dur, fill: 'forwards' });
    const anim = page.animate(
      [
        { transform: `rotateY(${-a * s}deg)`, easing: EASE_OUT() },
        { transform: 'rotateY(0deg)', offset: 0.4 },
        { transform: 'rotateY(0deg)', offset: 0.62, easing: EASE_IN() },
        { transform: `rotateY(${a * s}deg)` },
      ],
      { duration: dur, fill: 'forwards' },
    );
    turn.mid = setTimeout(() => {
      turn.mid = null;
      if (activeTurn === turn) onMid();
    }, dur * 0.45);
    try {
      await anim.finished;
    } catch {
      if (turn.mid !== null) {
        clearTimeout(turn.mid);
        turn.mid = null;
      }
      if (activeTurn === turn) onMid();
    }
  } finally {
    if (turn.mid !== null) clearTimeout(turn.mid);
    layer.remove();
    if (activeTurn === turn) activeTurn = null;
  }
}

// ── langFlip (LangFlipPage) ──────────────────────────────────────────────────

export type LangFace = { big: string; word: string; hint: string; dir: 'rtl' | 'ltr'; lang: string };

/** langFlip: the menu has two faces; the card turns 180° and the content swaps while it is covered. */
export async function langFlip(from: LangFace, to: LangFace, onSwap: () => void): Promise<void> {
  const t = tier();
  if (t === 'none') return onSwap();
  const face = (f: LangFace, back: boolean) => {
    const n = el('div', `lang-card__face${back ? ' lang-card__face--back' : ''}`);
    n.dir = f.dir;
    n.lang = f.lang;
    n.append(el('span', 'lang-card__big', f.big), el('span', 'lang-card__word', f.word), el('span', 'lang-card__hint', f.hint));
    return n;
  };
  const card = el('div', `lang-card${t === 'lite' ? ' lang-card--flat' : ''}`);
  const front = face(from, false);
  const back = face(to, true);
  card.append(front, back);
  const layer = overlay(card);
  const dur = ms('--dur-lang', 980);
  try {
    await card.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }], { duration: dur * 0.2, easing: EASE_OUT(), fill: 'forwards' }).finished;
    onSwap();
    if (t === 'lite') {
      front.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.3, fill: 'forwards' });
      await back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur * 0.3, fill: 'forwards' }).finished;
      await card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.2, easing: EASE_IN(), fill: 'forwards' }).finished;
      return;
    }
    const s = to.dir === 'ltr' ? -1 : 1;
    await card.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${180 * s}deg)` }], { duration: dur * 0.55, easing: EASE_PAPER(), fill: 'forwards' }).finished;
    await card.animate([{ opacity: 1, transform: `rotateY(${180 * s}deg) scale(1)` }, { opacity: 0, transform: `rotateY(${180 * s}deg) scale(1.06)` }], {
      duration: dur * 0.25,
      easing: EASE_IN(),
      fill: 'forwards',
    }).finished;
  } finally {
    layer.remove();
  }
}

// ── item sheet flap (2D, V-1) ────────────────────────────────────────────────

/** sheetUnfold photo flap, 2D: revealed from its crease by clip-path + brightness (full tier only). */
export function unfoldFlap(flap: HTMLElement | null): void {
  if (!flap || tier() !== 'full') return;
  const dur = ms('--dur-sheet', 480);
  flap.animate([{ clipPath: 'inset(100% 0 0 0)', filter: 'brightness(.7)' }, { clipPath: 'inset(0 0 0 0)', filter: 'none' }], {
    duration: dur * 1.1,
    delay: dur * 0.25,
    easing: EASE_SPRING(),
    fill: 'backwards',
  });
}

// ── 2D effects ───────────────────────────────────────────────────────────────

/** trayBump: restart the CSS bump on the tray bag. */
export function trayBump(tray: HTMLElement | null): void {
  if (!tray) return;
  tray.classList.remove('is-bump');
  void tray.offsetWidth;
  tray.classList.add('is-bump');
}

/** stampPress: presses each `.stamp` once it is 80 % visible (tier `none`: the CSS shows it static). */
export function observeStamps(root: HTMLElement): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    root.querySelectorAll('.stamp').forEach((s) => s.classList.add('is-pressed'));
    return () => {};
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-pressed');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.8 },
  );
  root.querySelectorAll('.stamp:not(.is-pressed)').forEach((s) => io.observe(s));
  return () => io.disconnect();
}

/** rowFlash: a short highlight on the row the diner arrived at (none in tier `none`). */
export function flash(el: Element): void {
  if (readMotionTier() === 'none') return;
  el.classList.remove('is-flash');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('is-flash');
}
