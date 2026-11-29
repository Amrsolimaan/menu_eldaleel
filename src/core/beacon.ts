/**
 * Beacon v1 batcher (plan §2.11), matched to the menu Worker's
 * `handleBeacon` (workers/menu/src/index.ts, BEACON CONTRACT v1).
 * - One data point per (type, key) per flush, never per tap; caps: items 120,
 *   cats 40, offers 30, searches 20, wa.items 50, ≤ 250 points, ≤ 16 KB.
 * - `first: true` exactly once per page session; `v` = visit id per Cairo day
 *   (localStorage), `nd: true` only on the visit that created today's id.
 * - Sent as text/plain via sendBeacon (a CORS simple request: no preflight,
 *   survives pagehide), fetch keepalive as the fallback.
 * - Off for draft previews, stopped menus, prerendering, and before init.
 * - Flush: every 60 s while visible, on hidden / pagehide, and right before
 *   WhatsApp opens. An empty batch is never sent.
 */
import { normalize } from './search';

export type BeaconSrc = 'qr' | 'qr_t' | 'qr_r' | 'link' | 'domain';

export type BeaconCtx = {
  menuKey: string;
  slug: string;
  /** BRANCH menu: its branch; MERGED: the selected branch, else null. */
  branch: string | null;
  lang: 'ar' | 'l2';
  src: BeaconSrc;
  customHost: boolean;
};

const CAP = { items: 120, cats: 40, offers: 30, searches: 20, waItems: 50 };
const MAX_POINTS = 250;
const MAX_BYTES = 16 * 1024;
const FLUSH_MS = 60_000;
/** Inclusive upper edges of the cart value buckets 1..19 (20 = above 10000). */
const EDGES = [25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1250, 1500, 2000, 3000, 5000, 10000];

let ctx: BeaconCtx | null = null;
let firstSent = false;
let visit: { id: string; nd: boolean } | null = null;
const items = new Map<string, [number, 0 | 1]>();
const cats = new Map<string, number>();
const offers = new Map<string, number>();
const searches = new Map<string, [number, 0 | 1]>();
let wa: { vb: number; n: number; items: [string, number][] } | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSearch: { term: string; noResult: boolean } | null = null;

function endpoint(customHost: boolean): string {
  const configured = process.env.NEXT_PUBLIC_BEACON_URL;
  if (configured) return configured;
  return customHost ? '/b' : 'https://eldaleel-menu.eldaleel.workers.dev/b';
}

const cairoDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

function visitId(menuKey: string): { id: string; nd: boolean } {
  const key = 'ed_menu_visit:' + menuKey;
  const day = cairoDay();
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    if (saved && saved.day === day && typeof saved.id === 'string' && /^[a-z0-9]{8,32}$/.test(saved.id)) return { id: saved.id, nd: false };
  } catch {
    /* fall through: new id */
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const id = Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  try {
    window.localStorage.setItem(key, JSON.stringify({ day, id }));
  } catch {
    /* storage blocked: the id lives for this page */
  }
  return { id, nd: true };
}

const device = (): 'm' | 't' | 'd' => (window.innerWidth < 768 ? 'm' : window.innerWidth < 1024 ? 't' : 'd');
const bump = (m: Map<string, number>, k: string, cap: number) => {
  if (m.has(k) || m.size < cap) m.set(k, Math.min(1000, (m.get(k) ?? 0) + 1));
};

/** Starts the batcher for a live, served menu (never for drafts or stopped menus). */
export function initBeacon(next: BeaconCtx): void {
  const prerendering = (document as Document & { prerendering?: boolean }).prerendering === true;
  if (prerendering) {
    document.addEventListener('prerenderingchange', () => initBeacon(next), { once: true });
    return;
  }
  const fresh = !ctx || ctx.menuKey !== next.menuKey;
  ctx = next;
  if (fresh) {
    visit = visitId(next.menuKey);
    firstSent = false;
  }
  if (!timer) {
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') flush();
    }, FLUSH_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    window.addEventListener('pagehide', () => flush());
  }
  if (fresh) flush();
}

/** Updates language / branch without starting a new visit. */
export function updateBeacon(patch: Partial<Pick<BeaconCtx, 'branch' | 'lang'>>): void {
  if (ctx) ctx = { ...ctx, ...patch };
}

/** Stops sending (menu stopped while open). Pending counts are dropped. */
export function stopBeacon(): void {
  ctx = null;
}

export function trackItem(id: string, unavailable: boolean): void {
  if (!ctx) return;
  const cur = items.get(id);
  if (!cur && items.size >= CAP.items) return;
  items.set(id, [Math.min(1000, (cur?.[0] ?? 0) + 1), unavailable || cur?.[1] === 1 ? 1 : 0]);
}
export const trackCategory = (id: string) => ctx && bump(cats, id, CAP.cats);
export const trackOffer = (id: string) => ctx && bump(offers, id, CAP.offers);

/** Search term, counted 1 s after typing stops (≤ 40 chars, normalized). */
export function trackSearch(term: string, noResult: boolean): void {
  if (!ctx) return;
  pendingSearch = { term, noResult };
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(commitSearch, 1000);
}

function commitSearch(): void {
  searchTimer = null;
  const p = pendingSearch;
  pendingSearch = null;
  const term = p ? normalize(p.term).slice(0, 40) : '';
  if (!term) return;
  const cur = searches.get(term);
  if (!cur && searches.size >= CAP.searches) return;
  searches.set(term, [Math.min(1000, (cur?.[0] ?? 0) + 1), p!.noResult ? 1 : 0]);
}

/** Cart value bucket (0 = no priced value). */
export function valueBucket(total: number, priced: boolean): number {
  if (!priced || !(total > 0)) return 0;
  const i = EDGES.findIndex((e) => total <= e);
  return i < 0 ? 20 : i + 1;
}

/** WhatsApp send: records the cart block and flushes immediately (before wa.me opens). */
export function trackWhatsApp(total: number, priced: boolean, lines: { itemId: string; qty: number; comboOfferId?: string }[]): void {
  if (!ctx) return;
  const per = new Map<string, number>();
  for (const l of lines) if (!l.comboOfferId) per.set(l.itemId, (per.get(l.itemId) ?? 0) + Math.max(1, Math.round(l.qty)));
  wa = {
    vb: valueBucket(total, priced),
    n: Math.min(500, Math.max(1, Math.round(lines.reduce((n, l) => n + l.qty, 0)))),
    items: [...per].slice(0, CAP.waItems),
  };
  flush();
}

export function flush(): void {
  if (!ctx || !visit) return;
  if (searchTimer) {
    clearTimeout(searchTimer);
    commitSearch();
  }
  const body: Record<string, unknown> = { k: ctx.menuKey, s: ctx.slug, v: visit.id, l: ctx.lang, d: device(), src: ctx.src };
  if (ctx.branch) body.b = ctx.branch;
  let points = 0;
  if (!firstSent) {
    body.first = true;
    if (visit.nd) body.nd = true;
    points++;
  }
  const take = <T>(list: T[]) => {
    const room = Math.max(0, MAX_POINTS - points);
    const out = list.slice(0, room);
    points += out.length;
    return out;
  };
  if (wa) {
    body.wa = { ...wa, items: take(wa.items) };
    points++;
  }
  const itemList = take([...items].map(([id, [n, u]]) => [id, n, u]));
  const catList = take([...cats]);
  const offerList = take([...offers]);
  const searchList = take([...searches].map(([t, [n, nr]]) => [t, n, nr]));
  if (itemList.length) body.items = itemList;
  if (catList.length) body.cats = catList;
  if (offerList.length) body.offers = offerList;
  if (searchList.length) body.searches = searchList;
  if (!points) return; // never an empty beacon
  let text = JSON.stringify(body);
  while (text.length > MAX_BYTES && Array.isArray(body.items) && (body.items as unknown[]).length) {
    (body.items as unknown[]).splice(-10);
    text = JSON.stringify(body);
  }
  const url = endpoint(ctx.customHost);
  let sent = false;
  try {
    sent = navigator.sendBeacon?.(url, new Blob([text], { type: 'text/plain;charset=UTF-8' })) ?? false;
  } catch {
    sent = false;
  }
  if (!sent) {
    fetch(url, { method: 'POST', body: text, keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, mode: 'cors', credentials: 'omit' }).catch(() => {});
  }
  if (body.first) firstSent = true;
  visit = { ...visit, nd: false };
  items.clear();
  cats.clear();
  offers.clear();
  searches.clear();
  wa = null;
}
