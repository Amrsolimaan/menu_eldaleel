/**
 * History router (plan §2.7, §9.2). One static shell serves every URL; this
 * module parses the location into a Route and moves between the menu, an
 * item (`/item/<id>`) and a category (`/c/<id>`) with pushState /
 * replaceState / popstate. No navigation ever reloads the page.
 *
 *   El-Daleel host   /<slug>[~<draft>][/item/<id> | /c/<id>]   (+ ?draft=<token>)
 *   custom domain    /[item/<id> | c/<id>]                     (slug from h/<host>.json)
 *   any host         ?table=N  ?lang=ar|l2  ?s=t|r / ?src=qr  ?motion=…
 */
import { SLUG_RE, ID_RE } from './snapshot/decode';

export type QrSource = 'qr_t' | 'qr_r' | 'qr';

export type Route = {
  /** El-Daleel's own host (slug in the path) or a customer domain (slug from the host map). */
  host: 'own' | 'custom';
  hostname: string;
  /** null on the own host's `/` (neutral entry screen) or when the path is not a menu URL. */
  slug: string | null;
  /** true when the path cannot be a menu URL (→ not-found, no fetch). */
  invalid: boolean;
  draft: string | null;
  itemId: string | null;
  catId: string | null;
  /** Table number from a per-table QR (integer 1–200), else null. */
  table: number | null;
  /** Explicit `?lang=` override (applied only if the menu has l2). */
  lang: 'ar' | 'l2' | null;
  /** Beacon source captured on boot: ?s=t → qr_t, ?s=r → qr_r, ?src=qr → qr. */
  qrSrc: QrSource | null;
};

const DRAFT_RE = /^[a-zA-Z0-9_-]{12,64}$/;

/** Same host rule as the boot script (core/boot.ts `bootKey`). */
export function isOwnHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'menu.eldaleel.online' || h === 'localhost' || h === '127.0.0.1' || /\.workers\.dev$/.test(h);
}

export function parseRoute(loc: { hostname: string; pathname: string; search: string }): Route {
  const q = new URLSearchParams(loc.search);
  const host = isOwnHost(loc.hostname) ? 'own' : 'custom';
  let segs: string[] = [];
  try {
    segs = loc.pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  } catch {
    segs = ['\u0000'];
  }
  const tableRaw = q.get('table');
  const tableNum = tableRaw && /^\d{1,3}$/.test(tableRaw) ? +tableRaw : 0;
  const table = tableNum >= 1 && tableNum <= 200 ? tableNum : null;
  const langQ = q.get('lang');
  const sParam = q.get('s');
  const qrSrc: QrSource | null =
    sParam === 't' ? 'qr_t' : sParam === 'r' ? 'qr_r' : q.get('src') === 'qr' ? 'qr' : null;
  const route: Route = {
    host,
    hostname: loc.hostname.toLowerCase(),
    slug: null,
    invalid: false,
    draft: null,
    itemId: null,
    catId: null,
    table,
    lang: langQ === 'ar' || langQ === 'l2' ? langQ : null,
    qrSrc,
  };
  if (host === 'own') {
    if (!segs.length) return route;
    const [head, ...rest] = segs;
    const [rawSlug, token] = head.split('~');
    const slug = rawSlug.toLowerCase();
    if (!SLUG_RE.test(slug)) return { ...route, invalid: true };
    route.slug = slug;
    const draft = token ?? q.get('draft');
    if (draft != null) {
      if (!DRAFT_RE.test(draft)) return { ...route, invalid: true };
      route.draft = draft;
    }
    segs = rest;
  }
  if (segs.length === 2 && (segs[0] === 'item' || segs[0] === 'c') && ID_RE.test(segs[1])) {
    if (segs[0] === 'item') route.itemId = segs[1];
    else route.catId = segs[1];
  } else if (segs.length) {
    return { ...route, invalid: true };
  }
  return route;
}

// ── live route store ─────────────────────────────────────────────────────────

let current: Route | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getRoute(): Route {
  if (!current) current = parseRoute(window.location);
  return current;
}

export function subscribeRoute(fn: () => void): () => void {
  if (!listeners.size) window.addEventListener('popstate', onPop);
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) window.removeEventListener('popstate', onPop);
  };
}

function onPop() {
  current = parseRoute(window.location);
  emit();
}

/** Canonical path of a route target (draft token kept in the path form). */
export function pathFor(route: Route, target: { itemId?: string | null; catId?: string | null }): string {
  const base = route.host === 'own' && route.slug ? `/${route.slug}${route.draft ? `~${route.draft}` : ''}` : '';
  const tail = target.itemId ? `/item/${target.itemId}` : target.catId ? `/c/${target.catId}` : '';
  return base + tail || '/';
}

/**
 * Moves to the menu root, an item or a category. Query parameters other than
 * `draft` (now in the path) are kept, so `?table=` survives every navigation.
 */
export function navigate(target: { itemId?: string | null; catId?: string | null }, opts: { replace?: boolean } = {}): void {
  const route = getRoute();
  const q = new URLSearchParams(window.location.search);
  q.delete('draft');
  const search = q.toString();
  const url = pathFor(route, target) + (search ? `?${search}` : '') + window.location.hash;
  if (opts.replace) window.history.replaceState(window.history.state, '', url);
  else window.history.pushState(null, '', url);
  current = { ...route, itemId: target.itemId ?? null, catId: target.itemId ? null : (target.catId ?? null) };
  emit();
}

/** After an alias redirect: rewrite the URL to the canonical slug (no reload, no history entry). */
export function replaceSlug(slug: string): void {
  const route = getRoute();
  if (route.host !== 'own' || route.slug === slug) return;
  current = { ...route, slug };
  const q = new URLSearchParams(window.location.search);
  q.delete('draft');
  const search = q.toString();
  window.history.replaceState(window.history.state, '', pathFor(current, route) + (search ? `?${search}` : '') + window.location.hash);
  emit();
}
