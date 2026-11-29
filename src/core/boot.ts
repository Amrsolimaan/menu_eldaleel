/**
 * Source of the inline <head> boot script (plan §2.3, §7.3.1).
 * It runs synchronously before first paint and:
 *  1. sets `data-motion` (detectMotionTier below; core/motion.ts watches it);
 *  2. on a repeat visit, restores dir / lang / data-template and the brand +
 *     derived custom properties saved for this menu (so even engines without
 *     color-mix() paint the right colors immediately).
 * First visit: nothing to restore → the neutral first-visit skeleton paints.
 *
 * `boot` and `bootKey` are stringified with Function#toString, so they must
 * stay self-contained (no references outside their own bodies).
 */

/** Storage key for the menu being opened: `s:<slug>` on El-Daleel hosts, `h:<hostname>` on custom domains. */
export function bootKey(loc: { hostname: string; pathname: string }): string {
  const h = (loc.hostname || '').toLowerCase();
  const own = h === 'menu.eldaleel.online' || h === 'localhost' || h === '127.0.0.1' || /\.workers\.dev$/.test(h);
  if (!own) return 'h:' + h;
  let seg = (loc.pathname || '/').split('/')[1] || '';
  seg = seg.split('~')[0];
  try {
    seg = decodeURIComponent(seg).toLowerCase();
  } catch {
    seg = '';
  }
  return 's:' + seg;
}

/** Shape saved by the data engine (W2) after a successful load. */
export type BootCache = {
  v: 1;
  dir: 'rtl' | 'ltr';
  lang: string;
  template: string;
  vars: Record<string, string>;
};

export const BOOT_STORAGE_PREFIX = 'ed_menu_boot:';

// ── motion tier detection (plan §7.3.1) ─────────────────────────────────────

export type MotionTier = 'full' | 'lite' | 'none';

/** The slice of `window` the detector reads (typed so it stays testable). */
export type MotionEnv = {
  location: { search: string };
  matchMedia?: (q: string) => { matches: boolean };
  navigator?: {
    hardwareConcurrency?: number;
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  CSS?: { supports?: (property: string, value: string) => boolean };
};

/**
 * Self-contained on purpose: it is stringified into the inline <head> boot
 * script, so it must not reference anything outside its own body.
 * First match wins (plan §7.3.1): `?motion=` override → reduced motion
 * (`none`) → Save-Data / slow connection / ≤ 2 GB / ≤ 4 cores / no
 * color-mix() (`lite`) → `full`. Missing APIs count as "no signal".
 */
export function detectMotionTier(w: MotionEnv): MotionTier {
  try {
    const q = /[?&]motion=(full|lite|none)(?:&|$)/.exec(w.location.search);
    if (q) return q[1] as MotionTier;
    if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'none';
    const n = w.navigator || {};
    const c = n.connection || {};
    if (c.saveData === true) return 'lite';
    if (typeof c.effectiveType === 'string' && /^(slow-2g|2g|3g)$/.test(c.effectiveType)) return 'lite';
    if (typeof n.deviceMemory === 'number' && n.deviceMemory <= 2) return 'lite';
    if (typeof n.hardwareConcurrency === 'number' && n.hardwareConcurrency > 0 && n.hardwareConcurrency <= 4) return 'lite';
    if (w.CSS && typeof w.CSS.supports === 'function' && !w.CSS.supports('color', 'color-mix(in oklab, red, blue)')) return 'lite';
  } catch {
    /* fall through */
  }
  return 'full';
}


function boot(detect: (w: MotionEnv) => MotionTier, keyOf: (l: Location) => string): void {
  const d = document.documentElement;
  try {
    d.setAttribute('data-motion', detect(window as unknown as MotionEnv));
  } catch {
    /* keep server default */
  }
  try {
    const raw = window.localStorage.getItem('ed_menu_boot:' + keyOf(window.location));
    if (!raw) return;
    const c = JSON.parse(raw);
    if (!c || c.v !== 1) return;
    if (c.dir === 'rtl' || c.dir === 'ltr') d.setAttribute('dir', c.dir);
    if (typeof c.lang === 'string' && /^[a-z]{2,3}$/.test(c.lang)) d.setAttribute('lang', c.lang);
    if (typeof c.template === 'string' && /^[a-z]{2,32}$/.test(c.template)) d.setAttribute('data-template', c.template);
    const v = c.vars;
    if (v && typeof v === 'object') {
      for (const k in v) {
        if (/^--[a-z0-9-]{1,40}$/.test(k) && typeof v[k] === 'string' && /^(?:#[0-9a-fA-F]{6}|rgb\(\d{1,3} \d{1,3} \d{1,3} \/ [\d.]{1,5}\))$/.test(v[k])) {
          d.style.setProperty(k, v[k]);
        }
      }
    }
  } catch {
    /* storage blocked or corrupt: first-visit behaviour */
  }
}

/** The exact inline script placed in <head> by app/layout.tsx. */
export const BOOT_SCRIPT = `(${boot.toString()})(${detectMotionTier.toString()},${bootKey.toString()});`;

/** Saves the boot cache for the current menu (called by the data engine in W2). */
export function saveBootCache(cache: BootCache): void {
  try {
    window.localStorage.setItem(BOOT_STORAGE_PREFIX + bootKey(window.location), JSON.stringify(cache));
  } catch {
    /* storage blocked: next visit is a first visit */
  }
}
