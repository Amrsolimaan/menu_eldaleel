/**
 * retail motion registry (design RT_ANIM L3701–3853; plan §7.3.4 tiers).
 * Durations, easings and angles are read from the tokens (tokenMs: pitfalls
 * rule 20); keyframes are the design's. `full` = design, `lite` = the 2D
 * fallback of §7.3.4, `none` = prefers-reduced-motion (the design's own
 * reduced path: fades or instant).
 * Owner decisions applied here: D1 the leaflet's bottom flap unfolds in 3D
 * (design.html snaps it flat in Chrome: the peek loop is removed one frame
 * before the class change so the transition runs); D3 the store dims with a
 * black overlay fading .45 → 0 instead of animating `filter: brightness`;
 * D20 shutterDrag stays enabled in `lite`.
 */
import { readMotionTier, tokenMs } from '@/src/core/motion';

const tok = (name: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
const deg = (name: string, fb: number) => {
  const v = parseFloat(tok(name, `${fb}deg`));
  return Number.isFinite(v) ? v : fb;
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

// ── shutter (intro) ─────────────────────────────────────────────────────────

export type ShutterParts = { scene: HTMLElement; door: HTMLElement; top: HTMLElement; store: HTMLElement | null; dim: HTMLElement | null; awning: HTMLElement | null };

/**
 * shutterOpen (design L3707): a short tug down (unlock), then the heavy rise
 * into the housing; the store behind brightens and settles; then the sign
 * wall slides up and the awning drops. `from` = the drag fraction it starts at.
 */
export async function shutterOpen(p: ShutterParts, from = 0): Promise<void> {
  const tier = readMotionTier();
  const lang = p.scene.querySelector<HTMLElement>('.rt-intro__lang');
  if (lang) lang.style.opacity = '0';
  if (tier === 'none') {
    await p.scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: tokenMs('--dur-base', 260), fill: 'forwards' }).finished;
    p.awning?.classList.remove('is-furled');
    return;
  }
  const dur = tokenMs('--rt-dur-shutter', 1500);
  if (tier === 'lite') {
    // 2D slide at half duration; no store dim / scale; the awning rests at its angle
    await p.door.animate([{ transform: `translateY(${-from * 100}%)` }, { transform: 'translateY(-102%)' }], { duration: dur * 0.5 * (1 - from * 0.6), easing: tok('--rt-ease-metal', 'ease'), fill: 'forwards' }).finished;
    p.awning?.classList.remove('is-furled');
    await p.top.animate([{ transform: 'none' }, { transform: 'translateY(-105%)' }], { duration: 280, easing: tok('--rt-ease-in', 'ease-in'), fill: 'forwards' }).finished;
    return;
  }
  const out = tok('--rt-ease-out', 'ease-out');
  p.store?.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: dur * 1.15, easing: out });
  const dimFrom = parseFloat(tok('--rt-dim-from', '.45')) || 0.45;
  p.dim?.animate([{ opacity: dimFrom }, { opacity: 0 }], { duration: dur * 1.15, easing: out });
  const kf: Keyframe[] =
    from > 0
      ? [{ transform: `translateY(${-from * 100}%)` }, { transform: 'translateY(-102%)' }]
      : [
          { transform: 'translateY(0)', easing: 'ease-out' },
          { transform: 'translateY(2.6%)', offset: 0.12, easing: 'ease-in-out' },
          { transform: 'translateY(1.2%)', offset: 0.2, easing: tok('--rt-ease-metal', 'ease') },
          { transform: 'translateY(-102%)' },
        ];
  await p.door.animate(kf, { duration: dur * (1 - from * 0.6), fill: 'forwards' }).finished;
  awningDrop(p.awning);
  await p.top.animate([{ transform: 'none' }, { transform: 'translateY(-105%)' }], { duration: 560, easing: tok('--rt-ease-in', 'ease-in'), fill: 'forwards' }).finished;
}

/** shutterClose (design L3727): the sign wall slides down, the door falls with a bounce, the awning furls. */
export async function shutterClose(p: ShutterParts): Promise<void> {
  const tier = readMotionTier();
  const settle = () => {
    p.door.getAnimations().forEach((a) => a.cancel());
    p.top.getAnimations().forEach((a) => a.cancel());
    p.door.style.transform = 'translateY(0)';
    p.top.style.transform = 'none';
    p.awning?.classList.add('is-furled');
  };
  if (tier === 'none') return settle();
  if (tier === 'lite') {
    settle();
    await p.scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-base', 260) }).finished;
    return;
  }
  const a = deg('--rt-ang-awning', 30);
  const f = deg('--rt-ang-awning-furled', -100);
  const aw = p.awning;
  aw?.animate([{ transform: `rotateX(${a}deg)` }, { transform: `rotateX(${f}deg)` }], { duration: 500, easing: tok('--rt-ease-in', 'ease-in'), fill: 'forwards' }).finished.then(() => {
    aw.classList.add('is-furled');
    aw.getAnimations().forEach((x) => x.cancel());
  });
  await p.top.animate([{ transform: 'translateY(-105%)' }, { transform: 'none' }], { duration: 520, easing: tok('--rt-ease-out', 'ease-out'), fill: 'forwards' }).finished;
  await p.door.animate(
    [
      { transform: 'translateY(-102%)', easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: 'translateY(0)', offset: 0.8, easing: 'ease-out' },
      { transform: 'translateY(-2.2%)', offset: 0.9, easing: 'ease-in' },
      { transform: 'translateY(0)' },
    ],
    { duration: tokenMs('--rt-dur-shutter', 1500) * 0.85, fill: 'forwards' },
  ).finished;
  settle();
}

/**
 * shutterDrag (design L3743): drag the shutter up by hand; past 30 % it
 * finishes on its own, else it drops back (ease-drop). Enabled in full and
 * lite (owner D20), off in none. Returns a cleanup.
 */
export function shutterDrag(p: ShutterParts, busy: () => boolean, onOpen: (from: number) => void): () => void {
  let y0: number | null = null;
  let f = 0;
  const door = p.door;
  const down = (e: PointerEvent) => {
    if (readMotionTier() === 'none' || (e.target as Element).closest('button') || busy()) return;
    y0 = e.clientY;
    try {
      door.setPointerCapture?.(e.pointerId);
    } catch {
      /* synthetic pointer */
    }
    door.style.cursor = 'grabbing';
  };
  const move = (e: PointerEvent) => {
    if (y0 === null) return;
    f = Math.max(0, Math.min(0.9, (y0 - e.clientY) / door.offsetHeight));
    door.style.transform = `translateY(${-f * 100}%)`;
  };
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    door.style.cursor = '';
    if (f > 0.3) onOpen(f);
    else if (f > 0) {
      const from = f;
      door.animate([{ transform: `translateY(${-from * 100}%)` }, { transform: 'translateY(0)' }], { duration: 380, easing: tok('--rt-ease-drop', 'ease-out') }).finished.then(() => {
        door.style.transform = 'translateY(0)';
      });
    }
    f = 0;
  };
  door.addEventListener('pointerdown', down);
  door.addEventListener('pointermove', move);
  door.addEventListener('pointerup', end);
  door.addEventListener('pointercancel', end);
  return () => {
    door.removeEventListener('pointerdown', down);
    door.removeEventListener('pointermove', move);
    door.removeEventListener('pointerup', end);
    door.removeEventListener('pointercancel', end);
  };
}

/** awningDrop (3D, design L3754): the awning falls from the wall and wobbles to its rest angle. lite / none: static. */
export function awningDrop(aw: HTMLElement | null): void {
  if (!aw) return;
  aw.classList.remove('is-furled');
  if (readMotionTier() !== 'full') return;
  const a = deg('--rt-ang-awning', 30);
  const f = deg('--rt-ang-awning-furled', -100);
  aw.animate(
    [
      { transform: `rotateX(${f}deg)` },
      { transform: `rotateX(${a + 22}deg)`, offset: 0.55 },
      { transform: `rotateX(${a - 8}deg)`, offset: 0.75 },
      { transform: `rotateX(${a + 3}deg)`, offset: 0.9 },
      { transform: `rotateX(${a}deg)` },
    ],
    { duration: tokenMs('--rt-dur-awning', 1050), easing: tok('--rt-ease-out', 'ease-out') },
  );
}

// ── leaflet (3D) ────────────────────────────────────────────────────────────

/**
 * leafletUnfold / leafletFold (design L3763): the bottom flap unfolds, then
 * the top flap (reverse to fold); CSS transitions on the panels, 720 ms each.
 * `folds` = 1 when the leaflet has only the bottom flap (2–3 entries),
 * 2 for the full tri-fold. D1: the peek loop is removed and its style
 * committed one frame before `is-step1`, so the bottom flap's transform
 * transition starts from 180° (design.html loses it in Chrome).
 */
export async function leafletToggle(lf: HTMLElement, open: boolean, folds: 1 | 2): Promise<void> {
  const step = tokenMs('--rt-dur-fold', 720);
  const instant = readMotionTier() === 'none';
  if (open) {
    if (lf.classList.contains('is-peek')) {
      lf.classList.remove('is-peek');
      const flap = lf.querySelector<HTMLElement>('.rt-lf-bottom');
      if (flap) void getComputedStyle(flap).transform;
      await frame();
    }
    lf.classList.add('is-step1');
    if (folds === 2) {
      if (!instant) await wait(step * 0.7);
      lf.classList.add('is-open');
    }
    if (!instant) await wait(step);
  } else {
    if (folds === 2) {
      lf.classList.remove('is-open');
      if (!instant) await wait(step * 0.7);
    }
    lf.classList.remove('is-step1');
    if (!instant) await wait(step);
  }
}

// ── aisle accordion (3D) ────────────────────────────────────────────────────

export type AisleLabel = { word: string; no: string; name: string; count: string | null };

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function labelOf(l: AisleLabel): HTMLElement {
  const label = el('div', 'rt-acc__label');
  const no = el('span', 'rt-acc__no');
  no.append(el('small', '', l.word), document.createTextNode(l.no));
  label.append(no, el('b', '', l.name));
  if (l.count) label.append(el('span', '', l.count));
  return label;
}

/**
 * aisleAccordion (design L3772): six paper strips fold in like an accordion
 * over the screen, the aisle sign shows, the page jumps under it, the strips
 * fold away. lite: a 2D paper plate fades over the jump; none: jump only.
 */
export async function aisleAccordion(l: AisleLabel, onMid: () => void): Promise<void> {
  const tier = readMotionTier();
  if (tier === 'none') return onMid();
  const layer = el('div', `rt-acc${tier === 'lite' ? ' rt-acc--lite' : ''}`);
  layer.setAttribute('aria-hidden', 'true');
  // owner D18c: on desktop (>= 1100px) the accordion covers the main column only
  if (window.innerWidth >= 1100) {
    const main = document.querySelector<HTMLElement>('.rt-main');
    const bar = document.querySelector<HTMLElement>('.rt-bar');
    if (main) {
      const r = main.getBoundingClientRect();
      layer.style.left = `${Math.round(r.left)}px`;
      layer.style.right = 'auto';
      layer.style.width = `${Math.round(r.width)}px`;
      layer.style.top = `${Math.round(bar?.getBoundingClientRect().bottom ?? 72)}px`;
      layer.style.marginInline = '0';
      layer.style.maxWidth = 'none';
    }
  }
  const label = labelOf(l);
  if (tier === 'lite') {
    layer.append(label);
    document.body.append(layer);
    await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'forwards' }).finished;
    label.style.opacity = '1';
    onMid();
    await wait(tokenMs('--rt-dur-aisle', 1000) * 0.2);
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished;
    layer.remove();
    return;
  }
  const n = 6;
  const dur = tokenMs('--rt-dur-aisle', 1000);
  const half = dur * 0.38;
  const ease = tok('--rt-ease-paper', 'ease');
  const strips = Array.from({ length: n }, () => el('i', 'rt-acc__strip'));
  layer.append(...strips, label);
  document.body.append(layer);
  await Promise.all(strips.map((s, i) => s.animate([{ transform: `rotateX(${i % 2 ? -90 : 90}deg)` }, { transform: 'rotateX(0deg)' }], { duration: half, delay: i * 32, easing: ease, fill: 'both' }).finished));
  label.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: tok('--rt-ease-out', 'ease-out'), fill: 'forwards' });
  onMid();
  await wait(dur * 0.2);
  label.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
  await Promise.all(strips.map((s, i) => s.animate([{ transform: 'rotateX(0deg)' }, { transform: `rotateX(${i % 2 ? 90 : -90}deg)` }], { duration: half, delay: (n - 1 - i) * 32, easing: ease, fill: 'forwards' }).finished));
  layer.remove();
}

// ── tile flip (3D, language) ────────────────────────────────────────────────

/**
 * tileFlip (design L3787): a diagonal wave of brand tiles flips over the
 * screen, the sign plate names the new language, the swap happens, the wave
 * flips away. Phone column width as the design (W = min(viewport, 480); the
 * tablet / desktop overlay is W9). lite: 2D crossfade + plate; none: swap.
 */
export async function tileFlip(plate: { big: string; name: string }, onSwap: () => void): Promise<void> {
  const tier = readMotionTier();
  if (tier === 'none') return onSwap();
  // owner D18d: full viewport with ≈ 90 px tiles from 768 px; phone stays 6 columns in the 480 px column
  const wide = window.innerWidth >= 768;
  const W = wide ? window.innerWidth : Math.min(window.innerWidth, parseFloat(tok('--rt-w', '480px')) || 480);
  const cols = wide ? Math.max(6, Math.round(W / 90)) : 6;
  const size = W / cols;
  const rows = Math.ceil(window.innerHeight / size) + 1;
  const dur = tokenMs('--rt-dur-tiles', 1300);
  const per = dur * 0.3;
  const stg = (dur * 0.2) / (rows + cols);
  const layer = el('div', `rt-tiles${tier === 'lite' ? ' rt-tiles--lite' : ''}`);
  layer.setAttribute('aria-hidden', 'true');
  layer.style.setProperty('--cols', String(cols));
  layer.style.setProperty('--tile', `${size}px`);
  const tiles: { r: number; c: number; e: HTMLElement }[] = [];
  if (tier === 'full') {
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const gold = (r * 7 + c * 3) % 11 === 0;
        const e = el('i', `rt-tile${gold ? ' rt-tile--gold' : (r + c) % 2 ? ' rt-tile--a' : ' rt-tile--b'}`);
        tiles.push({ r, c, e });
      }
    layer.append(...tiles.map((t) => t.e));
  }
  const pl = el('div', 'rt-tiles__plate');
  pl.setAttribute('aria-hidden', 'true');
  pl.append(el('b', '', plate.big), el('span', '', plate.name));
  document.body.append(layer, pl);
  const drop = tok('--rt-ease-drop', 'ease-out');
  if (tier === 'lite') {
    await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' }).finished;
  } else {
    await Promise.all(tiles.map((t) => t.e.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(0deg)' }], { duration: per, delay: (t.r + t.c) * stg, easing: tok('--rt-ease-out', 'ease-out'), fill: 'both' }).finished));
  }
  pl.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: drop, fill: 'forwards' });
  onSwap();
  await wait(dur * 0.14);
  pl.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.06)' }], { duration: 160, fill: 'forwards' });
  if (tier === 'lite') {
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished;
  } else {
    await Promise.all(tiles.map((t) => t.e.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(90deg)' }], { duration: per, delay: (t.r + t.c) * stg, easing: tok('--rt-ease-in', 'ease-in'), fill: 'forwards' }).finished));
  }
  layer.remove();
  pl.remove();
}

// ── product sheet lid (3D, lid only) ────────────────────────────────────────

/** boxLidOpen (design L3806): the kraft lid with its ribbon lifts open and fades; the product stays 2D. lite / none: no lid. */
export function lidOpen(lid: HTMLElement | null, onDone?: () => void): (() => void) | undefined {
  if (!lid) return;
  if (readMotionTier() !== 'full') {
    if (onDone) onDone();
    else lid.style.display = 'none';
    return;
  }
  let cancelled = false;
  const a = tok('--rt-ang-lid', '118deg');
  const anim = lid.animate(
    [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-6deg)', offset: 0.15 }, { transform: `rotateX(${a})`, opacity: 1, offset: 0.8 }, { transform: `rotateX(${a})`, opacity: 0 }],
    { duration: tokenMs('--rt-dur-lid', 700), delay: 260, easing: tok('--rt-ease-paper', 'ease'), fill: 'both' },
  );
  anim.finished.then(
    () => {
      if (cancelled) return;
      if (onDone) onDone();
      else lid.style.display = 'none';
    },
    () => {},
  );
  return () => {
    cancelled = true;
    anim.cancel();
  };
}

// ── register (2D: flyToRegister / registerBump / receiptFeed) ───────────────

/** Visible register + its paper slot (desktop panel when shown, else the fixed bottom bar). */
function activeRegister(): { root: HTMLElement; slot: HTMLElement; paper: HTMLElement | null } | null {
  for (const sel of ['.rt-panel__reg', '#rt-register']) {
    const root = document.querySelector<HTMLElement>(sel);
    if (!root || getComputedStyle(root).display === 'none') continue;
    const slot = root.querySelector<HTMLElement>('.rt-register__slot');
    if (slot) return { root, slot, paper: root.querySelector<HTMLElement>('.rt-register__paper') };
  }
  return null;
}

/**
 * flyToRegister (2D, design L3814): a 64 px rounded ghost arcs from the
 * product to the register's paper slot. Owner D2: we never toggle the
 * register's transition or transform to measure the slot — subtracting its
 * current translateY (DOMMatrixReadOnly.m42) gives the exact resting slot
 * while letting the 480 ms spring entrance run uninterrupted.
 * lite: shorter arc (no spin); none: no flight.
 */
export function flyToRegister(fromEl: Element | null, img: string | null, tint: number): Promise<void> {
  const tier = readMotionTier();
  const target = activeRegister();
  if (!target || !fromEl || tier === 'none') return Promise.resolve();
  const ty = new DOMMatrixReadOnly(getComputedStyle(target.root).transform).m42;
  const to = target.slot.getBoundingClientRect();
  const fr = fromEl.getBoundingClientRect();
  const size = 64;
  const x0 = fr.left + fr.width / 2 - size / 2;
  const y0 = fr.top + fr.height / 2 - size / 2;
  const dx = to.left + to.width / 2 - size / 2 - x0;
  const dy = to.top - ty - size / 2 - y0;
  const ghost = el('div', 'rt-fly');
  ghost.setAttribute('data-anim', 'flyToRegister');
  ghost.setAttribute('data-tint', String(tint));
  ghost.style.left = `${x0}px`;
  ghost.style.top = `${y0}px`;
  if (img) {
    const im = document.createElement('img');
    im.src = img;
    im.alt = '';
    ghost.append(im);
  }
  document.body.append(ghost);
  const dur = tokenMs('--rt-dur-fly', 720);
  const kf: Keyframe[] =
    tier === 'lite'
      ? [
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.5}px, ${Math.min(dy * 0.25, -48)}px) scale(.7)`, opacity: 0.92, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0 },
        ]
      : [
          { transform: 'translate(0,0) rotate(0) scale(1)', easing: 'cubic-bezier(.3,0,.7,.4)' },
          { transform: `translate(${dx * 0.4}px, ${Math.min(dy * 0.3, -110)}px) rotate(-14deg) scale(.9)`, offset: 0.45, easing: 'cubic-bezier(.3,.6,.6,1)' },
          { transform: `translate(${dx}px, ${dy}px) rotate(8deg) scale(.32)`, opacity: 0.85, offset: 0.9 },
          { transform: `translate(${dx}px, ${dy + 18}px) rotate(0) scale(.2)`, opacity: 0 },
        ];
  return ghost.animate(kf, { duration: tier === 'lite' ? dur * 0.55 : dur, fill: 'forwards' }).finished.then(
    () => ghost.remove(),
    () => ghost.remove(),
  );
}

/** registerBump (2D, design L3829): bag icon springs after an item lands. */
export function registerBump(): void {
  if (readMotionTier() === 'none') return;
  const target = activeRegister();
  if (target) replay(target.root, 'is-bump');
}

/** receiptFeed (2D, design L3831): the tiny thermal slip prints from the slot in 6 jumps, holds, then retracts. */
export function receiptFeed(storeName: string, line: string, price: string): void {
  const target = activeRegister();
  const paper = target?.paper;
  if (!paper) return;
  paper.replaceChildren(el('b', '', storeName), el('span', '', line), el('span', '', price));
  if (readMotionTier() === 'none') return;
  const down = !!paper.closest('.rt-panel__reg');
  const hid = down ? 'translateY(-100%)' : 'translateY(100%)';
  const show = down ? 'translateY(0%)' : 'translateY(6%)';
  paper.getAnimations().forEach((a) => a.cancel());
  paper.animate(
    [
      { transform: hid, easing: 'steps(6, end)' },
      { transform: show, offset: 0.28 },
      { transform: show, offset: 0.82, easing: tok('--rt-ease-in', 'ease-in') },
      { transform: hid },
    ],
    { duration: 2600, fill: 'forwards' },
  );
}

// ── small 2D effects ────────────────────────────────────────────────────────

/** Restart a CSS animation class (signSwing, rowFlash). */
export function replay(elm: Element | null, cls: string): void {
  if (!elm) return;
  elm.classList.remove(cls);
  void (elm as HTMLElement).offsetWidth;
  elm.classList.add(cls);
}

/** Pause infinite loops while their element is off screen (owner D5, I-12): toggles `is-off`. Returns a cleanup. */
export function pauseOffscreen(elm: Element | null): () => void {
  if (!elm || typeof IntersectionObserver === 'undefined') return () => {};
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting)));
  io.observe(elm);
  return () => io.disconnect();
}
