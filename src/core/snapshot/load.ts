/**
 * R2 loader (plan §1.3, §2.3, §2.9, §2.10, §2.14, §9.2). A diner scan never
 * touches Supabase: only the public data host.
 *
 *   (custom domain) h/<host>.json → s/<slug>.json (alias: ≤ 2 hops) →
 *   index + every a/<branchKey>.json in parallel → first visible shards, the
 *   rest lazily (category open, item URL, search hit, scroll in W3).
 *
 * Outcomes → store states: unknown slug / host / alias loop → not-found;
 * stopped pointer, non-serving state or `valid_until` passed → stopped (and
 * deletes that menu's cache); network failure or timeout → cached-data
 * fallback when a valid, non-expired published copy exists (`offline: true`),
 * else offline; malformed data or a newer schema this bundle cannot read →
 * reload. Drafts are never cached and never read from cache. Availability
 * that cannot be read means "everything available"; a failed shard leaves the
 * menu usable.
 *
 * Refresh (no polling): pointer re-check on tab resume after > 5 min hidden
 * (or on resume while showing a cached copy); availability when it is > 60 s
 * old on resume, or on demand (e.g. > 45 s when the order summary opens).
 */
import { bindCart } from '../cart';
import { initBeacon, stopBeacon, updateBeacon } from '../beacon';
import { loadDict, resolveLang } from '../i18n';
import { windowActive } from '../hours';
import { replaceSlug, type Route } from '../router';
import { getMenuState, savedLang, setMenuState, updateMenu, type LivePointer, type MenuData } from '../store';
import type { Availability, Item, MenuIndex, Pointer, Shard } from '../types';
import {
  deleteCachedMenu,
  deleteCachedMenuByKey,
  findCachedMenu,
  saveCachedAvail,
  saveCachedMenu,
  saveCachedPointer,
  saveCachedShard,
  touchCachedMenu,
} from './cache';
import {
  DATA_URL,
  HASH_RE,
  ID_RE,
  MENU_KEY_RE,
  SLUG_RE,
  SnapshotError,
  decodeAvailability,
  decodeHostMap,
  decodeIndex,
  decodePointer,
  decodeShard,
} from './decode';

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
  constructor(
    readonly status: 'not-found' | 'stopped' | 'reload' | 'offline',
    readonly menuKey: string | null = null,
    readonly slug: string | null = null,
  ) {
    super(status);
  }
}

function need(got: Got, missing: 'not-found' | 'reload'): string {
  if (got.ok) return got.text;
  throw new LoadFailure(got.missing ? missing : 'offline');
}

const serving = (p: LivePointer, now = Date.now()) => p.service.validUntil === null || now <= p.service.validUntil;

/** Pointer for `slug` (or its draft), following alias redirects. */
async function resolvePointer(
  slug: string,
  draft: string | null,
): Promise<{ slug: string; pointer: LivePointer; pointerText: string; aliases: string[] }> {
  const aliases: string[] = [];
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const text = need(await get(draft ? `s/${slug}~${draft}.json` : `s/${slug}.json`, !!draft), 'not-found');
    const p = decodePointer(text);
    if (p.kind === 'alias') {
      if (draft) throw new LoadFailure('not-found');
      aliases.push(slug);
      slug = p.redirect;
      continue;
    }
    if (p.kind === 'stopped') throw new LoadFailure('stopped', p.menuKey, slug);
    if (!serving(p)) throw new LoadFailure('stopped', p.menuKey, slug);
    return { slug, pointer: p, pointerText: text, aliases };
  }
  throw new LoadFailure('not-found');
}

async function fetchAvailability(branches: string[]): Promise<{ avail: Record<string, Availability>; texts: Record<string, string> }> {
  const avail: Record<string, Availability> = {};
  const texts: Record<string, string> = {};
  await Promise.all(
    branches.map(async (b) => {
      const got = await get(`a/${b}.json`);
      if (got.ok) {
        avail[b] = decodeAvailability(got.text);
        texts[b] = got.text;
      }
    }),
  );
  return { avail, texts };
}

type CacheFallback = { kind: 'ready'; data: MenuData } | { kind: 'stopped' } | { kind: 'miss' };

/**
 * Decodes a locally cached published menu after a network failure or timeout.
 * - Expired (`valid_until` passed): deletes the entry and returns `stopped`.
 * - Corrupt, draft, or unreadable: deletes the entry silently and returns `miss`.
 */
async function loadFromCache(route: Route, resolvedSlug: string | null, resolvedMenuKey: string | null): Promise<CacheFallback> {
  const rec = await findCachedMenu({
    host: route.host,
    hostname: route.hostname,
    slug: route.slug,
    resolvedSlug,
    menuKey: resolvedMenuKey,
  });
  if (!rec) return { kind: 'miss' };
  const discard = () => {
    void deleteCachedMenuByKey(rec.menuKey);
    return { kind: 'miss' } as const;
  };
  if (!MENU_KEY_RE.test(rec.menuKey) || !SLUG_RE.test(rec.slug) || !HASH_RE.test(rec.indexHash)) return discard();
  let pointer: Pointer;
  try {
    pointer = decodePointer(rec.pointerText);
  } catch {
    return discard();
  }
  if (pointer.kind !== 'live' || pointer.draft || pointer.menuKey !== rec.menuKey || pointer.index !== rec.indexHash) return discard();
  if (!serving(pointer)) {
    void deleteCachedMenuByKey(rec.menuKey);
    return { kind: 'stopped' };
  }
  let index: MenuIndex;
  try {
    index = decodeIndex(rec.indexText, pointer.menuKey);
  } catch {
    return discard();
  }
  const shards: Record<string, Shard> = {};
  const items: Record<string, Item> = {};
  try {
    for (const [hash, text] of Object.entries(rec.shards)) {
      if (!HASH_RE.test(hash) || typeof text !== 'string') return discard();
      const shard = decodeShard(text);
      shards[hash] = shard;
      for (const it of shard.items) items[it.id] = it;
    }
  } catch {
    return discard();
  }
  const avail: Record<string, Availability> = {};
  for (const [b, text] of Object.entries(rec.avail)) {
    if (!ID_RE.test(b) || typeof text !== 'string') return discard();
    avail[b] = decodeAvailability(text);
  }
  await loadDict(index.lang.l2);
  void touchCachedMenu(rec.menuKey);
  return {
    kind: 'ready',
    data: {
      slug: rec.slug,
      customHost: route.host === 'custom',
      draft: false,
      offline: true,
      pointer,
      index,
      lang: resolveLang(index, route.lang, savedLang(rec.slug)),
      branch: index.kind === 'BRANCH' ? (pointer.branches[0] ?? null) : null,
      avail,
      availAt: rec.availAt,
      shards,
      items,
    },
  };
}

// ── session ──────────────────────────────────────────────────────────────────

let session = 0;
let current: { key: string; route: Route } | null = null;
let shardJobs = new Map<string, Promise<boolean>>();
let hiddenAt: number | null = null;
let listening = false;
/** Carries alias slug(s) across the `replaceSlug` re-entry so they persist on the canonical cache record. */
const pendingAliases = new Map<string, string[]>();

const sessionKey = (r: Route) => `${r.host}|${r.hostname}|${r.slug ?? ''}|${r.draft ?? ''}`;

function startLiveBeacon(data: MenuData, route: Route): void {
  initBeacon({
    menuKey: data.pointer.menuKey,
    slug: data.slug,
    branch: data.branch,
    lang: data.lang,
    src: route.qr ? 'qr' : data.customHost ? 'domain' : 'link',
    customHost: data.customHost,
  });
}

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
  let resolvedSlug: string | null = route.slug;
  let resolvedMenuKey: string | null = null;
  try {
    let slug = route.slug;
    if (route.host === 'custom') {
      const hostMap = decodeHostMap(need(await get(`h/${route.hostname}.json`), 'not-found'));
      slug = hostMap.slug;
      resolvedSlug = hostMap.slug;
      resolvedMenuKey = hostMap.menuKey;
    }
    const resolved = await resolvePointer(slug!, route.draft);
    if (mine !== session) return;
    resolvedSlug = resolved.slug;
    resolvedMenuKey = resolved.pointer.menuKey;
    if (resolved.slug !== slug) {
      if (resolved.aliases.length && !route.draft) pendingAliases.set(resolved.slug, resolved.aliases);
      replaceSlug(resolved.slug);
    }
    const { pointer } = resolved;
    setMenuState({ status: 'loading', templateHint: pointer.themeId });
    const [indexText, availRes] = await Promise.all([
      get(`m/${pointer.menuKey}/${pointer.index}.json`).then((g) => need(g, 'reload')),
      fetchAvailability(pointer.branches),
      loadDict(pointer.lang.l2),
    ]);
    if (mine !== session) return;
    const index = decodeIndex(indexText, pointer.menuKey);
    if (index.lang.l2 !== pointer.lang.l2) await loadDict(index.lang.l2);
    const availAt = Date.now();
    const data: MenuData = {
      slug: resolved.slug,
      customHost: route.host === 'custom',
      draft: pointer.draft || !!route.draft,
      offline: false,
      pointer,
      index,
      lang: resolveLang(index, route.lang, savedLang(resolved.slug)),
      branch: index.kind === 'BRANCH' ? (pointer.branches[0] ?? null) : null,
      avail: availRes.avail,
      availAt,
      shards: {},
      items: {},
    };
    if (mine !== session) return;
    bindCart(pointer.menuKey);
    setMenuState({ status: 'ready', data });
    if (!data.draft) {
      const carried = pendingAliases.get(data.slug) ?? [];
      pendingAliases.delete(data.slug);
      void saveCachedMenu({
        v: 1,
        menuKey: pointer.menuKey,
        slug: data.slug,
        aliases: [...resolved.aliases, ...carried],
        host: route.host === 'custom' ? route.hostname : null,
        indexHash: pointer.index,
        pointerText: resolved.pointerText,
        indexText,
        shards: {},
        avail: availRes.texts,
        availAt,
        openedAt: availAt,
      });
      startLiveBeacon(data, route);
    }
    listen();
    void ensureRouteData(route);
  } catch (e) {
    if (mine !== session) return;
    const status = e instanceof LoadFailure ? e.status : e instanceof SnapshotError ? 'reload' : 'offline';
    if (status === 'stopped') {
      if (!route.draft) {
        void deleteCachedMenu({
          host: route.host,
          hostname: route.hostname,
          slug: route.slug,
          resolvedSlug: (e instanceof LoadFailure ? e.slug : null) ?? resolvedSlug,
          menuKey: (e instanceof LoadFailure ? e.menuKey : null) ?? resolvedMenuKey,
        });
      }
      setMenuState({ status: 'stopped' });
      return;
    }
    if (status === 'offline' && !route.draft) {
      const fallback = await loadFromCache(route, resolvedSlug, resolvedMenuKey);
      if (mine !== session) return;
      if (fallback.kind === 'ready') {
        bindCart(fallback.data.pointer.menuKey);
        setMenuState({ status: 'ready', data: fallback.data });
        listen();
        return;
      }
      if (fallback.kind === 'stopped') {
        setMenuState({ status: 'stopped' });
        return;
      }
    }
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
  const indexHash = menu.pointer.index;
  const isDraft = menu.draft;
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
      if (d.pointer.index !== indexHash) return d;
      const items: Record<string, Item> = { ...d.items };
      for (const it of s.items) items[it.id] = it;
      return { ...d, shards: { ...d.shards, [hash]: s }, items };
    });
    if (!isDraft && got.ok) void saveCachedShard(menuKey, indexHash, hash, got.text);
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
  const menuKey = menu.pointer.menuKey;
  const indexHash = menu.pointer.index;
  const isDraft = menu.draft;
  const { avail, texts } = await fetchAvailability(menu.pointer.branches);
  if (mine !== session) return;
  const availAt = Date.now();
  updateMenu((d) => (d.pointer.index === indexHash ? { ...d, avail: { ...d.avail, ...avail }, availAt } : d));
  if (!isDraft && Object.keys(texts).length > 0) void saveCachedAvail(menuKey, indexHash, texts, availAt);
}

/** Tab resumed after a long pause (or while showing a cached copy): re-verify live state. */
async function recheckPointer(): Promise<void> {
  const menu = ready();
  const route = current?.route;
  if (!menu || !route) return;
  const mine = session;
  const wasOffline = menu.offline;
  try {
    const { slug, pointer, pointerText, aliases } = await resolvePointer(menu.slug, route.draft);
    if (mine !== session) return;
    if (pointer.index === menu.pointer.index) {
      updateMenu((d) => ({ ...d, slug, pointer, offline: false }));
      if (!menu.draft) {
        void saveCachedPointer(pointer.menuKey, pointer.index, pointerText, slug);
        if (wasOffline) {
          const latest = ready();
          if (latest) startLiveBeacon(latest, route);
        }
      }
      await refreshAvailability(0);
      if (wasOffline) void ensureRouteData(route);
      return;
    }
    const [indexText, availRes] = await Promise.all([
      get(`m/${pointer.menuKey}/${pointer.index}.json`).then((g) => need(g, 'reload')),
      fetchAvailability(pointer.branches),
    ]);
    const index = decodeIndex(indexText, pointer.menuKey);
    await loadDict(index.lang.l2);
    if (mine !== session) return;
    const availAt = Date.now();
    shardJobs = new Map();
    const nextLang = index.lang.l2 ? menu.lang : 'ar';
    const nextBranch = index.kind === 'BRANCH' ? (pointer.branches[0] ?? null) : index.branches.some((b) => b.id === menu.branch) ? menu.branch : null;
    updateMenu((d) => ({
      ...d,
      slug,
      offline: false,
      pointer,
      index,
      lang: nextLang,
      branch: nextBranch,
      avail: availRes.avail,
      availAt,
      shards: {},
      items: {},
    }));
    if (!menu.draft) {
      void saveCachedMenu({
        v: 1,
        menuKey: pointer.menuKey,
        slug,
        aliases: slug !== menu.slug ? [menu.slug, ...aliases] : aliases,
        host: route.host === 'custom' ? route.hostname : null,
        indexHash: pointer.index,
        pointerText,
        indexText,
        shards: {},
        avail: availRes.texts,
        availAt,
        openedAt: availAt,
      });
      if (wasOffline) {
        const latest = ready();
        if (latest) startLiveBeacon(latest, route);
      }
    }
    void ensureRouteData(route);
  } catch (e) {
    if (mine !== session) return;
    if (e instanceof LoadFailure && e.status === 'stopped') {
      if (!menu.draft) {
        void deleteCachedMenu({
          host: route.host,
          hostname: route.hostname,
          slug: route.slug,
          resolvedSlug: e.slug ?? menu.slug,
          menuKey: e.menuKey ?? menu.pointer.menuKey,
        });
      }
      stopBeacon();
      setMenuState({ status: 'stopped' });
      return;
    }
    if (!serving(menu.pointer)) {
      if (!menu.draft) void deleteCachedMenuByKey(menu.pointer.menuKey);
      stopBeacon();
      setMenuState({ status: 'stopped' });
      return;
    }
    // offline / transient failures keep the menu already on screen and mark it stale
    if (!(e instanceof SnapshotError) && !(e instanceof LoadFailure && (e.status === 'not-found' || e.status === 'reload'))) {
      updateMenu((d) => (d.offline ? d : { ...d, offline: true }));
    }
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
    if (away > POINTER_RECHECK_MS || ready()?.offline) void recheckPointer();
    else void refreshAvailability(AVAIL_STALE_MS);
  });
}
