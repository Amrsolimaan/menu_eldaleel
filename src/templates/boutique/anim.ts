/**
 * boutique motion helpers (run 1: M12 hangerSpring, M13 mirrorRise,
 * M14 mirrorSheen, M15 fitClose, M18 flyToBag, M20/M21 bagDrop + handles).
 *
 * - All durations read via `tokenMs()` (pitfall 20).
 * - Never calls imperative `.remove()` on React-owned nodes (pitfall 30);
 *   only ephemeral ghosts created by `flyToBag` are removed on finish.
 * - `hangerSpring` runs rAF only while alive, sets `will-change: transform`
 *   only while moving (C-11), stops when tab hidden (I-12), and is off in
 *   `lite` / `none`.
 */
import { readMotionTier, tokenMs } from '@/src/core/motion';

function tok(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function replayClass(el: Element | null, cls: string): void {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

// ── M12 hangerSpring (physics rAF loop) ──────────────────────────────────────

type Spring = { a: number; v: number };
const springs = new Map<HTMLElement, Spring>();
let raf = 0;
let lastT = 0;
let visBound = false;

function stopLoop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  springs.forEach((_, el) => {
    el.style.rotate = '';
    el.style.willChange = '';
  });
  springs.clear();
}

function bindVis() {
  if (visBound || typeof document === 'undefined') return;
  visBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
  });
}

function step(t: number) {
  if (document.hidden || readMotionTier() !== 'full') {
    stopLoop();
    return;
  }
  const dt = Math.min(0.032, Math.max(0.001, (t - lastT) / 1000));
  lastT = t;
  const K = parseFloat(tok('--lx-ang-swing-k', '70')) || 70;
  const C = parseFloat(tok('--lx-ang-swing-c', '5.5')) || 5.5;
  let alive = false;
  springs.forEach((s, el) => {
    if (!el.isConnected) {
      springs.delete(el);
      return;
    }
    s.v += (-K * s.a - C * s.v) * dt;
    s.a += s.v * dt;
    if (Math.abs(s.a) > 0.05 || Math.abs(s.v) > 0.05) {
      el.style.rotate = `${s.a.toFixed(2)}deg`;
      alive = true;
    } else {
      el.style.rotate = '';
      el.style.willChange = '';
      springs.delete(el);
    }
  });
  raf = alive ? requestAnimationFrame(step) : 0;
}

/** Kick one hanger or offer tag (impulse in deg/s). Only active in `full` tier. */
export function kickHanger(el: HTMLElement | null, impulse: number): void {
  if (!el || readMotionTier() !== 'full' || document.hidden) return;
  bindVis();
  const s = springs.get(el) ?? { a: 0, v: 0 };
  s.v += impulse;
  el.style.willChange = 'transform';
  springs.set(el, s);
  if (!raf) {
    lastT = performance.now();
    raf = requestAnimationFrame(step);
  }
}

/** Bind scroll-linked hangerSpring impulses to a rail (garments or offer tags). */
export function bindRailSpring(rail: HTMLElement | null): () => void {
  if (!rail) return () => {};
  let last = rail.scrollLeft;
  const onScroll = () => {
    const dx = rail.scrollLeft - last;
    last = rail.scrollLeft;
    if (!dx || readMotionTier() !== 'full') return;
    const r = rail.getBoundingClientRect();
    const imp = Math.max(-60, Math.min(60, dx * 1.4));
    rail.querySelectorAll<HTMLElement>(':scope > .lx-gar, :scope > .lx-otag').forEach((g) => {
      const b = g.getBoundingClientRect();
      if (b.right > r.left - 40 && b.left < r.right + 40) kickHanger(g, imp);
    });
  };
  rail.addEventListener('scroll', onScroll, { passive: true });
  return () => rail.removeEventListener('scroll', onScroll);
}

/** Gentle first-render kick on the first 6 garments (design L4498). */
export function kickInitialGarments(root: HTMLElement | null): () => void {
  if (!root || readMotionTier() !== 'full') return () => {};
  const id = setTimeout(() => {
    root.querySelectorAll<HTMLElement>('.lx-gar').forEach((g, i) => {
      if (i < 6) kickHanger(g, (i % 2 ? -1 : 1) * 26);
    });
  }, 300);
  return () => clearTimeout(id);
}

// ── M13 / M14 / M15 FittingMirror rise, sheen & close ────────────────────────

export function mirrorSheen(glass: HTMLElement | null, delay = 0): void {
  if (!glass || readMotionTier() !== 'full') return;
  const s = glass.querySelector<HTMLElement>('.lx-mirror__sheen');
  if (!s?.animate) return;
  s.animate([{ backgroundPosition: '120% 0' }, { backgroundPosition: '-40% 0' }], {
    duration: tokenMs('--lx-dur-mirror', 700) * 1.4,
    delay,
    easing: tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)'),
  });
}

export function mirrorRise(fit: HTMLElement | null): void {
  if (!fit?.animate) return;
  const tier = readMotionTier();
  if (tier === 'none') {
    fit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-fast', 180) });
    return;
  }
  const dur = tokenMs('--lx-dur-mirror', 700);
  const ease = tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)');
  fit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-base', 260) });
  fit.querySelector<HTMLElement>('.lx-mirror')?.animate(
    [{ transform: 'translateY(60px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: tier === 'lite' ? dur * 0.65 : dur, easing: ease },
  );
  fit.querySelector<HTMLElement>('.lx-fit__body')?.animate(
    [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: tier === 'lite' ? dur * 0.65 : dur, delay: tier === 'lite' ? 60 : 140, easing: ease, fill: 'backwards' },
  );
  if (tier === 'full') mirrorSheen(fit.querySelector<HTMLElement>('.lx-mirror__glass'), 380);
}

export function mirrorClose(fit: HTMLElement | null): Promise<void> {
  if (!fit?.animate || readMotionTier() === 'none') return Promise.resolve();
  return fit
    .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30px)' }], {
      duration: tokenMs('--dur-base', 260),
      easing: tok('--lx-ease-in', 'cubic-bezier(.6,0,.85,.3)'),
      fill: 'forwards',
    })
    .finished.then(() => undefined, () => undefined);
}

// ── M18 / M20 / M21 flyToBag + bagDrop + handles ─────────────────────────────

/**
 * Compute the PaperBag's resting viewport rect from its CSS position without
 * touching its `transform` or `transition`, so its 480ms spring entrance
 * (M19 / D2) is never cancelled on the first add.
 */
function bagRestingRect(bag: HTMLElement): { cx: number; top: number } | null {
  const cs = getComputedStyle(bag);
  const w = bag.offsetWidth || 78;
  const h = bag.offsetHeight || 92;
  const bottom = parseFloat(cs.bottom) || 34;
  const isRtl = document.documentElement.dir === 'rtl';
  const side = isRtl ? parseFloat(cs.left) : parseFloat(cs.right);
  const x = isRtl ? (Number.isFinite(side) ? side : 14) : window.innerWidth - (Number.isFinite(side) ? side : 14) - w;
  const y = window.innerHeight - bottom - h;
  return { cx: x + w / 2, top: y };
}

export function flyToBag(fromEl: Element | null, img: string | null, tint: number, color?: string | null): Promise<void> {
  const tier = readMotionTier();
  const panelBag = window.innerWidth >= 1100 ? document.getElementById('lx-panel-bag') : null;
  const bag = panelBag ?? document.getElementById('lx-paper-bag');
  if (tier === 'none' || !bag || !fromEl) return Promise.resolve();
  const target = panelBag
    ? (() => {
        const b = panelBag.getBoundingClientRect();
        return b.width ? { cx: b.left + b.width / 2, top: b.top } : null;
      })()
    : bagRestingRect(bag);
  if (!target) return Promise.resolve();
  const a = fromEl.getBoundingClientRect();
  if (!a.width || !a.height) return Promise.resolve();
  const w = Math.min(110, a.width);
  const hh = w * 1.3;
  const x0 = a.left + a.width / 2 - w / 2;
  const y0 = a.top + a.height / 2 - hh / 2;
  const dx = target.cx - w / 2 - x0;
  const dy = target.top + 20 - hh / 2 - y0;

  const ghost = document.createElement('div');
  ghost.className = 'lx-fly';
  ghost.dataset.tint = String(tint);
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.left = `${x0}px`;
  ghost.style.top = `${y0}px`;
  ghost.style.width = `${w}px`;
  ghost.style.height = `${hh}px`;
  if (color) ghost.style.setProperty('--lx-fly-bg', color);
  if (img) {
    const pic = document.createElement('img');
    pic.src = img;
    pic.alt = '';
    ghost.append(pic);
  }
  document.body.append(ghost);

  const dur = tokenMs('--lx-dur-bag', 760);
  const keyframes: Keyframe[] =
    tier === 'lite'
      ? [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.45 - 36}px) scale(.65)`, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) scale(.28)`, opacity: 0.5 },
        ]
      : [
          { transform: 'none', easing: 'cubic-bezier(.3,0,.6,.4)' },
          { transform: `translate(${dx * 0.45}px, ${dy * 0.3 - 80}px) rotate(-10deg) scale(.7, .5)`, offset: 0.5, easing: 'cubic-bezier(.4,.6,.6,1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(.25, .12)`, opacity: 0.6 },
        ];
  const anim = ghost.animate(keyframes, { duration: tier === 'lite' ? dur * 0.65 : dur, fill: 'forwards' });
  return anim.finished.then(
    () => ghost.remove(),
    () => ghost.remove(),
  );
}

export function triggerBagDrop(): void {
  if (readMotionTier() === 'none') return;
  const el = (window.innerWidth >= 1100 ? document.getElementById('lx-panel-bag') : null) ?? document.getElementById('lx-paper-bag');
  replayClass(el, 'is-drop');
}

// ── G6: 3D Wardrobe intro (M1–M5, M28) & DrawerPull (M7) ─────────────────────

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const done = (a?: Animation | null) => (a ? a.finished.then(() => undefined, () => undefined) : Promise.resolve());
const tokNum = (name: string, fb: number) => parseFloat(tok(name, '')) || fb;

/**
 * M1 wardrobeOpen + M2 wardrobeDolly (D6 floor fade + D7 black dim overlay).
 * Never calls imperative `.remove()` on React-owned DOM (pitfall 30); callers
 * unmount `Wardrobe` via React state after this promise resolves.
 */
export async function wardrobeOpen(
  scene: HTMLElement | null,
  room: HTMLElement | null,
  dim: HTMLElement | null,
  from = 0,
): Promise<void> {
  if (!scene) return;
  const tier = readMotionTier();
  const foot = scene.querySelector<HTMLElement>('.lx-ward__foot');
  const lang = scene.querySelector<HTMLElement>('.lx-ward__lang');
  if (foot) foot.style.opacity = '0';
  if (lang) lang.style.opacity = '0';

  if (tier === 'none' || !scene.animate) {
    await done(scene.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }));
    return;
  }

  const a = tokNum('--lx-ang-door', 108);
  const dur = tokenMs('--lx-dur-doors', 1300);
  const easeDoor = tok('--lx-ease-door', 'cubic-bezier(.55,.05,.2,1)');
  const easeOut = tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)');
  const easeIn = tok('--lx-ease-in', 'cubic-bezier(.6,0,.85,.3)');
  const L1 = scene.querySelector<HTMLElement>('.lx-door--l');
  const R1 = scene.querySelector<HTMLElement>('.lx-door--r');
  const ward = scene.querySelector<HTMLElement>('.lx-ward');
  const bg = scene.querySelector<HTMLElement>('.lx-ward-bg');
  const plaque = scene.querySelector<HTMLElement>('.lx-ward__plaque');

  if (tier === 'lite') {
    const ld = Math.round(dur * 0.35);
    await Promise.all([
      done(L1?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ld, easing: easeOut, fill: 'forwards' })),
      done(R1?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ld, easing: easeOut, fill: 'forwards' })),
      done(plaque?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(ld * 0.6), fill: 'forwards' })),
      done(scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ld, delay: Math.round(ld * 0.35), easing: easeOut, fill: 'forwards' })),
    ]);
    return;
  }

  // full tier: exact M1 doors swing + shade + plaque fade
  const k = Math.max(0.05, 1 - from / a);
  scene.querySelectorAll<HTMLElement>('.lx-door__shade').forEach((s) => {
    s.animate([{ opacity: 0 }, { opacity: 0.8 }], { duration: dur * k, fill: 'forwards' });
  });
  plaque?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.3, fill: 'forwards' });
  await Promise.all([
    done(
      L1?.animate([{ transform: `rotateY(${-from}deg)` }, { transform: `rotateY(${-a}deg)` }], {
        duration: dur * k,
        easing: easeDoor,
        fill: 'forwards',
      }),
    ),
    done(
      R1?.animate([{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${a}deg)` }], {
        duration: dur * k,
        delay: from ? 0 : 90,
        easing: easeDoor,
        fill: 'forwards',
      }),
    ),
  ]);

  // M2 wardrobeDolly: camera enters wardrobe, D6 floor+wall fade together, D7 dim overlay instead of filter
  const dd = tokenMs('--lx-dur-dolly', 900);
  room?.animate([{ transform: 'scale(.9)' }, { transform: 'none' }], { duration: dd, easing: easeOut });
  if (dim) {
    dim.style.display = 'block';
    void done(dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dd, easing: easeOut, fill: 'forwards' })).then(() => {
      dim.style.display = '';
      dim.getAnimations().forEach((x) => x.cancel());
    });
  }
  await Promise.all([
    done(
      ward?.animate([{ transform: 'translateZ(0)', opacity: 1 }, { transform: 'translateZ(700px)', opacity: 0 }], {
        duration: dd,
        easing: easeIn,
        fill: 'forwards',
      }),
    ),
    done(bg?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dd, fill: 'forwards' })),
  ]);

  // Post-dolly kick on the first 6 garments (design L4518)
  room?.querySelectorAll<HTMLElement>('.lx-gar').forEach((g, i) => {
    if (i < 6) kickHanger(g, (i % 2 ? -1 : 1) * 30);
  });
}

/**
 * M3 wardrobeDrag (active in `full` AND `lite` per D24; disabled in `none`).
 * Horizontal pointer drag pulls both doors open; release > 38deg triggers open.
 */
export function bindWardrobeDrag(
  scene: HTMLElement | null,
  isBusy: () => boolean,
  onOpenFrom: (ang: number) => void,
): () => void {
  if (!scene || readMotionTier() === 'none') return () => {};
  let x0: number | null = null;
  let pid: number | null = null;
  let ang = 0;
  const maxAng = () => tokNum('--lx-ang-door', 108) * 0.9;
  const L1 = () => scene.querySelector<HTMLElement>('.lx-door--l');
  const R1 = () => scene.querySelector<HTMLElement>('.lx-door--r');

  const onDown = (e: PointerEvent) => {
    if (isBusy() || (e.target instanceof Element && e.target.closest('button'))) return;
    x0 = e.clientX;
    pid = e.pointerId;
    try {
      scene.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events */
    }
  };
  const onMove = (e: PointerEvent) => {
    if (x0 === null) return;
    const w = scene.offsetWidth || 390;
    ang = Math.max(0, Math.min(maxAng(), (Math.abs(e.clientX - x0) / w) * 260));
    const l = L1();
    const r = R1();
    if (l) l.style.transform = `rotateY(${-ang}deg)`;
    if (r) r.style.transform = `rotateY(${ang}deg)`;
  };
  const onEnd = () => {
    if (x0 === null) return;
    x0 = null;
    if (pid !== null) {
      try {
        scene.releasePointerCapture(pid);
      } catch {
        /* ignore */
      }
      pid = null;
    }
    const cur = ang;
    ang = 0;
    if (cur > 38) {
      onOpenFrom(cur);
    } else if (cur > 0) {
      const l = L1();
      const r = R1();
      const spring = tok('--lx-ease-spring', 'cubic-bezier(.34,1.5,.64,1)');
      if (l) {
        void done(l.animate([{ transform: `rotateY(${-cur}deg)` }, { transform: 'rotateY(0)' }], { duration: 420, easing: spring })).then(() => {
          l.style.transform = '';
        });
      }
      if (r) {
        void done(r.animate([{ transform: `rotateY(${cur}deg)` }, { transform: 'rotateY(0)' }], { duration: 420, easing: spring })).then(() => {
          r.style.transform = '';
        });
      }
    }
  };
  scene.addEventListener('pointerdown', onDown);
  scene.addEventListener('pointermove', onMove);
  scene.addEventListener('pointerup', onEnd);
  scene.addEventListener('pointercancel', onEnd);
  return () => {
    scene.removeEventListener('pointerdown', onDown);
    scene.removeEventListener('pointermove', onMove);
    scene.removeEventListener('pointerup', onEnd);
    scene.removeEventListener('pointercancel', onEnd);
  };
}

/** M4 wardrobeClose: from footer button, wardrobe dollies back and doors shut. */
export async function wardrobeClose(scene: HTMLElement | null): Promise<void> {
  if (!scene) return;
  const tier = readMotionTier();
  const foot = scene.querySelector<HTMLElement>('.lx-ward__foot');
  const lang = scene.querySelector<HTMLElement>('.lx-ward__lang');
  const L1 = scene.querySelector<HTMLElement>('.lx-door--l');
  const R1 = scene.querySelector<HTMLElement>('.lx-door--r');
  const ward = scene.querySelector<HTMLElement>('.lx-ward');
  const clearDoors = () => {
    [L1, R1].forEach((d) => {
      if (!d) return;
      d.classList.remove('is-start-open');
      d.getAnimations().forEach((x) => x.cancel());
      d.style.transform = '';
    });
    if (foot) foot.style.opacity = '';
    if (lang) lang.style.opacity = '';
  };

  if (tier === 'none' || !scene.animate) {
    clearDoors();
    return;
  }
  if (tier === 'lite') {
    clearDoors();
    await done(scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)') }));
    return;
  }

  const a = tokNum('--lx-ang-door', 108);
  const dd = tokenMs('--lx-dur-dolly', 900);
  const dur = tokenMs('--lx-dur-doors', 1300);
  const easeOut = tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)');
  const easeDoor = tok('--lx-ease-door', 'cubic-bezier(.55,.05,.2,1)');

  await done(ward?.animate([{ transform: 'translateZ(600px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dd, easing: easeOut }));
  await Promise.all([
    done(L1?.animate([{ transform: `rotateY(${-a}deg)` }, { transform: 'rotateY(0)' }], { duration: dur, easing: easeDoor, fill: 'forwards' })),
    done(R1?.animate([{ transform: `rotateY(${a}deg)` }, { transform: 'rotateY(0)' }], { duration: dur, delay: 80, easing: easeDoor, fill: 'forwards' })),
  ]);
  clearDoors();
}

/** M5 wardrobeFlip: doors close, brass plaque flips 3D for the new language, doors reopen. */
export async function wardrobeFlip(
  scene: HTMLElement | null,
  nextName: string,
  onSwap: () => void,
): Promise<void> {
  const tier = readMotionTier();
  if (!scene || tier === 'none' || !scene.animate) {
    onSwap();
    return;
  }
  const plq = scene.querySelector<HTMLElement>('.lx-ward__plaque');
  const easeIn = tok('--lx-ease-in', 'cubic-bezier(.6,0,.85,.3)');
  const easeOut = tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)');

  if (tier === 'lite') {
    await done(scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' }));
    onSwap();
    const b = plq?.querySelector<HTMLElement>('.lx-plaque b');
    if (b) b.textContent = nextName;
    await wait(120);
    await done(scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }));
    return;
  }

  const a = tokNum('--lx-ang-door', 108);
  const d = Math.round(tokenMs('--lx-dur-doors', 1300) * 0.6);
  const easeDoor = tok('--lx-ease-door', 'cubic-bezier(.55,.05,.2,1)');
  const L1 = scene.querySelector<HTMLElement>('.lx-door--l');
  const R1 = scene.querySelector<HTMLElement>('.lx-door--r');

  scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
  await Promise.all([
    done(L1?.animate([{ transform: `rotateY(${-a}deg)` }, { transform: 'rotateY(0)' }], { duration: d, easing: easeDoor, fill: 'forwards' })),
    done(R1?.animate([{ transform: `rotateY(${a}deg)` }, { transform: 'rotateY(0)' }], { duration: d, easing: easeDoor, fill: 'forwards' })),
  ]);
  onSwap();
  await done(plq?.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { duration: 180, easing: easeIn, fill: 'forwards' }));
  const b = plq?.querySelector<HTMLElement>('.lx-plaque b');
  if (b) b.textContent = nextName;
  await done(plq?.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0)' }], { duration: 220, easing: easeOut, fill: 'forwards' }));
  await wait(160);
  await Promise.all([
    done(L1?.animate([{ transform: 'rotateY(0)' }, { transform: `rotateY(${-a}deg)` }], { duration: d, easing: easeDoor, fill: 'forwards' })),
    done(R1?.animate([{ transform: 'rotateY(0)' }, { transform: `rotateY(${a}deg)` }], { duration: d, easing: easeDoor, fill: 'forwards' })),
  ]);
  await done(scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }));
}

/** M7 drawerPull: 3D oak drawer pulls out over scrim, scrolls at midpoint, slides back in. */
export async function runDrawerPull(layer: HTMLElement | null, onMid: () => void): Promise<void> {
  const tier = readMotionTier();
  if (!layer || tier === 'none' || !layer.animate) {
    onMid();
    return;
  }
  const box = layer.querySelector<HTMLElement>('.lx-pull__box');
  const easeOut = tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)');
  const easeIn = tok('--lx-ease-in', 'cubic-bezier(.6,0,.85,.3)');

  if (tier === 'lite') {
    await done(layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: easeOut, fill: 'forwards' }));
    onMid();
    await wait(90);
    await done(layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: easeIn, fill: 'forwards' }));
    return;
  }

  const dur = tokenMs('--lx-dur-drawer', 1050);
  const z = tokNum('--lx-drawer-z', 420);
  const ang = tokNum('--lx-ang-drawer', 20);
  const s0 = tok('--lx-pull-scrim-0', 'rgb(30 26 22 / 0)');
  const s1 = tok('--lx-pull-scrim', 'rgb(30 26 22 / .82)');

  layer.animate([{ backgroundColor: s0 }, { backgroundColor: s1 }], { duration: dur * 0.35, fill: 'forwards' });
  await done(
    box?.animate(
      [
        { transform: `translateZ(${-z}px) translateY(10%) rotateX(-4deg)`, opacity: 0 },
        { transform: `translateZ(${-z * 0.9}px) rotateX(-6deg)`, opacity: 1, offset: 0.2 },
        { transform: `translateZ(40px) translateY(8%) rotateX(${-ang}deg)`, opacity: 1 },
      ],
      { duration: dur * 0.5, easing: easeOut, fill: 'forwards' },
    ),
  );
  onMid();
  await wait(dur * 0.12);
  layer.animate([{ backgroundColor: s1 }, { backgroundColor: s0 }], { duration: dur * 0.38, fill: 'forwards' });
  await done(
    box?.animate(
      [
        { transform: `translateZ(40px) translateY(8%) rotateX(${-ang}deg)`, opacity: 1 },
        { transform: `translateZ(${-z}px) translateY(20%) rotateX(-4deg)`, opacity: 0 },
      ],
      { duration: dur * 0.38, easing: easeIn, fill: 'forwards' },
    ),
  );
}
