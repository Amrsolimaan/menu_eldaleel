/**
 * R2 loader (plan §2.3, §2.9, §2.10, §2.14, §9.2). A diner scan never touches
 * Supabase: only the public data host.
 *
 *   (custom domain) h/<host>.json → s/<slug>.json (alias: ≤ 2 hops) →
 *   index + every a/<branchKey>.json in parallel → first visible shards, the
 *   rest lazily (category open, item URL, search hit, scroll in W3).
 *
 * Outcomes → store states: unknown slug / host / alias loop → not-found;
 * stopped pointer, non-serving state or `valid_until` passed → stopped;
 * network failure after one retry → offline; malformed data or a newer
 * schema this bundle cannot read → reload. Availability that cannot be read
 * means "everything available"; a failed shard leaves the menu usable.
 * Refresh (no polling): pointer re-check on tab resume after > 5 min hidden;
 * availability when it is > 60 s old on resume, or on demand (e.g. > 45 s
 * when the order summary opens).
 */
import { bindCart } from '../cart';
import { initBeacon, stopBeacon, updateBeacon } from '../beacon';
import { loadDict, resolveLang } from '../i18n';
import { windowActive } from '../hours';
import { replaceSlug, type Route } from '../router';
import { getMenuState, savedLang, setMenuState, updateMenu, type LivePointer, type MenuData } from '../store';
import type { Availability, Item, Shard } from '../types';
import { DATA_URL, SnapshotError, decodeAvailability, decodeHostMap, decodeIndex, decodePointer, decodeShard } from './decode';

const TIMEOUT_MS = 15_000;
const RETRY_MS = 800;
const MAX_HOPS = 2;
const POINTER_RECHECK_MS = 5 * 60_000;
const AVAIL_STALE_MS = 60_000;
const FIRST_SHARDS = 2;

type Got = { ok: true; text: string } | { ok: false; missing: boolean };

/** GET with a timeout and one retry on network errors / 5xx; 4xx = missing. */
async function get(path: string, noStore = false): Promise<Got> {
  for (let attempt = 0; ; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${DATA_URL}/${path}`, { signal: ctrl.signal, cache: noStore ? 'no-store' : 'default', credentials: 'omit' });
      if (res.ok) return { ok: true, text: await res.text() };
      if (res.status >= 400 && res.status < 500) return { ok: false, missing: true };
    } catch {
      /* network error or timeout: retry once */
    } finally {
      clearTimeout(timer);
    }
    if (attempt >= 1) return { ok: false, missing: false };
    await new Promise((r) => setTimeout(r, RETRY_MS));
  }
}

class LoadFailure extends Error {
  constructor(readonly status: 'not-found' | 'stopped' | 'reload' | 'offline') {
    super(status);
  }
}

function need(got: Got, missing: 'not-found' | 'reload'): string {
  if (got.ok) return got.text;
  throw new LoadFailure(got.missing ? missing : 'offline');
}

const serving = (p: LivePointer, now = Date.now()) => p.service.validUntil === null || now <= p.service.validUntil;

/** Pointer for `slug` (or its draft), following alias redirects. */
async function resolvePointer(slug: string, draft: string | null): Promise<{ slug: string; pointer: LivePointer }> {
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const text = need(await get(draft ? `s/${slug}~${draft}.json` : `s/${slug}.json`, !!draft), 'not-found');
    const p = decodePointer(text);
    if (p.kind === 'alias') {
      if (draft) throw new LoadFailure('not-found');
      slug = p.redirect;
      continue;
    }
    if (p.kind === 'stopped' || !serving(p)) throw new LoadFailure('stopped');
    return { slug, pointer: p };
  }
  throw new LoadFailure('not-found');
}

async function fetchAvailability(branches: string[]): Promise<Record<string, Availability>> {
  const out: Record<string, Availability> = {};
  await Promise.all(
    branches.map(async (b) => {
      const got = await get(`a/${b}.json`);
      if (got.ok) out[b] = decodeAvailability(got.text);
    }),
  );
  return out;
}

// ── session ──────────────────────────────────────────────────────────────────

let session = 0;
let current: { key: string; route: Route } | null = null;
let shardJobs = new Map<string, Promise<boolean>>();
let hiddenAt: number | null = null;
let listening = false;

const sessionKey = (r: Route) => `${r.host}|${r.hostname}|${r.slug ?? ''}|${r.draft ?? ''}`;

/**
 * Loads the menu the route points at (idempotent for the same menu: an item
 * / category change inside it only loads the shard it needs).
 */
export async function startMenu(route: Route): Promise<void> {
  const key = sessionKey(route);
  if (current?.key === key) {
    current.route = route;
    await ensureRouteData(route);
    return;
  }
  const mine = ++session;
  current = { key, route };
  shardJobs = new Map();
  stopBeacon();
  if (route.host === 'own' && !route.slug && !route.invalid) return setMenuState({ status: 'entry' });
  if (route.invalid) return setMenuState({ status: 'not-found' });
  setMenuState({ status: 'loading', templateHint: null });
  try {
    let slug = route.slug;
    if (route.host === 'custom') {
      slug = decodeHostMap(need(await get(`h/${route.hostname}.json`), 'not-found')).slug;
    }
    const resolved = await resolvePointer(slug!, route.draft);
    if (mine !== session) return;
    if (resolved.slug !== slug) replaceSlug(resolved.slug);
    const { pointer } = resolved;
    setMenuState({ status: 'loading', templateHint: pointer.themeId });
    const [indexText, avail] = await Promise.all([
      get(`m/${pointer.menuKey}/${pointer.index}.json`).then((g) => need(g, 'reload')),
      fetchAvailability(pointer.branches),
      loadDict(pointer.lang.l2),
    ]);
    if (mine !== session) return;
    const index = decodeIndex(indexText, pointer.menuKey);
    if (index.lang.l2 !== pointer.lang.l2) await loadDict(index.lang.l2);
    const data: MenuData = {
      slug: resolved.slug,
      customHost: route.host === 'custom',
      draft: pointer.draft || !!route.draft,
      pointer,
      index,
      lang: resolveLang(index, route.lang, savedLang(resolved.slug)),
      branch: index.kind === 'BRANCH' ? (pointer.branches[0] ?? null) : null,
      avail,
      availAt: Date.now(),
      shards: {},
      items: {},
    };
    if (mine !== session) return;
    bindCart(pointer.menuKey);
    setMenuState({ status: 'ready', data });
    if (!data.draft) {
      initBeacon({
        menuKey: pointer.menuKey,
        slug: data.slug,
        branch: data.branch,
        lang: data.lang,
        src: route.qr ? 'qr' : data.customHost ? 'domain' : 'link',
        customHost: data.customHost,
      });
    }
    listen();
    void ensureRouteData(route);
  } catch (e) {
    if (mine !== session) return;
    const status = e instanceof LoadFailure ? e.status : e instanceof SnapshotError ? 'reload' : 'offline';
    setMenuState({ status });
  }
}

/** Keeps the beacon's language / branch in step with the diner's choices. */
export function syncBeacon(d: MenuData): void {
  updateBeacon({ lang: d.lang, branch: d.branch });
}

// ── shards ──────────────────────────────────────────────────────────────────

const ready = (): MenuData | null => {
  const s = getMenuState();
  return s.status === 'ready' ? s.data : null;
};

/** Loads one shard (memoized; a failure can be retried later). */
export function loadShard(hash: string): Promise<boolean> {
  const menu = ready();
  if (!menu) return Promise.resolve(false);
  if (menu.shards[hash]) return Promise.resolve(true);
  const running = shardJobs.get(hash);
  if (running) return running;
  const mine = session;
  const menuKey = menu.pointer.menuKey;
  const job = (async () => {
    const got = await get(`m/${menuKey}/${hash}.json`);
    let shard: Shard | null = null;
    try {
      shard = got.ok ? decodeShard(got.text) : null;
    } catch {
      shard = null;
    }
    if (!shard || mine !== session) {
      shardJobs.delete(hash);
      return false;
    }
    const s = shard;
    updateMenu((d) => {
      const items: Record<string, Item> = { ...d.items };
      for (const it of s.items) items[it.id] = it;
      return { ...d, shards: { ...d.shards, [hash]: s }, items };
    });
    return true;
  })();
  shardJobs.set(hash, job);
  return job;
}

/** Loads every part of a category (category tap, scroll near it, `/c/<id>`). */
export async function loadCategory(catId: string): Promise<boolean> {
  const cat = ready()?.index.categories.find((c) => c.id === catId);
  if (!cat) return false;
  const results = await Promise.all(cat.shards.map(loadShard));
  return results.every(Boolean);
}

/**
 * Makes one item available (item URL, search hit): one shard through
 * `item_shard` when published, else category by category until found.
 */
export async function loadItem(itemId: string): Promise<Item | null> {
  const menu = ready();
  if (!menu) return null;
  if (menu.items[itemId]) return menu.items[itemId];
  const hash = menu.index.itemShard?.[itemId];
  if (hash) {
    await loadShard(hash);
  } else {
    for (const c of menu.index.categories) {
      await loadCategory(c.id);
      if (ready()?.items[itemId]) break;
    }
  }
  return ready()?.items[itemId] ?? null;
}

/** Categories shown now (visible_windows on the venue clock). */
export function visibleCategories(menu: MenuData, now = Date.now()) {
  return menu.index.categories.filter((c) => windowActive(c.windows, menu.index.place.tz, now));
}

/** Initial shards: the route's target first, then the first visible category shards. */
async function ensureRouteData(route: Route): Promise<void> {
  const menu = ready();
  if (!menu) return;
  const jobs: Promise<unknown>[] = [];
  if (route.itemId) jobs.push(loadItem(route.itemId));
  if (route.catId) jobs.push(loadCategory(route.catId));
  for (const h of visibleCategories(menu).flatMap((c) => c.shards).slice(0, FIRST_SHARDS)) jobs.push(loadShard(h));
  await Promise.all(jobs);
}

// ── refresh rules (no polling) ───────────────────────────────────────────────

/** Re-reads availability when it is older than `maxAgeMs` (WhatsApp summary: 45 s). */
export async function refreshAvailability(maxAgeMs = AVAIL_STALE_MS): Promise<void> {
  const menu = ready();
  if (!menu || Date.now() - menu.availAt <= maxAgeMs) return;
  const mine = session;
  const avail = await fetchAvailability(menu.pointer.branches);
  if (mine === session) updateMenu((d) => ({ ...d, avail: { ...d.avail, ...avail }, availAt: Date.now() }));
}

/** Tab resumed after a long pause: is the menu still live, and still the same version? */
async function recheckPointer(): Promise<void> {
  const menu = ready();
  const route = current?.route;
  if (!menu || !route) return;
  const mine = session;
  try {
    const { pointer } = await resolvePointer(menu.slug, route.draft);
    if (mine !== session) return;
    if (pointer.index === menu.pointer.index) {
      updateMenu((d) => ({ ...d, pointer }));
      return refreshAvailability(0);
    }
    const [text, avail] = await Promise.all([get(`m/${pointer.menuKey}/${pointer.index}.json`).then((g) => need(g, 'reload')), fetchAvailability(pointer.branches)]);
    const index = decodeIndex(text, pointer.menuKey);
    await loadDict(index.lang.l2);
    if (mine !== session) return;
    shardJobs = new Map();
    updateMenu((d) => ({
      ...d,
      pointer,
      index,
      lang: index.lang.l2 ? d.lang : 'ar',
      branch: index.kind === 'BRANCH' ? (pointer.branches[0] ?? null) : index.branches.some((b) => b.id === d.branch) ? d.branch : null,
      avail,
      availAt: Date.now(),
      shards: {},
      items: {},
    }));
    void ensureRouteData(route);
  } catch (e) {
    if (mine !== session) return;
    if (e instanceof LoadFailure && e.status === 'stopped') {
      stopBeacon();
      setMenuState({ status: 'stopped' });
    }
    // offline / transient failures keep the menu already on screen
  }
}

function listen(): void {
  if (listening) return;
  listening = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (away > POINTER_RECHECK_MS) void recheckPointer();
    else void refreshAvailability(AVAIL_STALE_MS);
  });
}
