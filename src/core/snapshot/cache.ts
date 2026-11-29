/**
 * Data-level offline snapshot cache (plan §1.3 item 5).
 *
 * Persists only published (non-draft) menus in IndexedDB so large catalogs
 * never compete with localStorage's small quota (`ed_menu_boot:`,
 * `ed_menu_visit:`, `ed_menu_lang:`) or block the main thread.
 *
 * Rules:
 * - One version per menu (keyed by `menuKey`); a newer publish replaces the
 *   previous version completely.
 * - At most 3 most recently opened menus kept; older entries are evicted.
 * - Raw R2 JSON texts are stored and re-decoded through core/snapshot/decode.ts
 *   on read, so corrupt records or schema mismatches are discarded silently.
 * - Storage blocked, timed out, or full: silent no-op (never throws).
 */

const DB_NAME = 'ed_menu_cache';
const DB_VERSION = 1;
const STORE = 'menus';
const MAX_MENUS = 3;
const MAX_ALIASES = 4;
const IDB_TIMEOUT_MS = 2000;

export type CachedMenu = {
  v: 1;
  menuKey: string;
  slug: string;
  aliases: string[];
  host: string | null;
  indexHash: string;
  pointerText: string;
  indexText: string;
  shards: Record<string, string>;
  avail: Record<string, string>;
  availAt: number;
  openedAt: number;
};

export type CacheLookup = {
  host: 'own' | 'custom';
  hostname: string;
  slug: string | null;
  resolvedSlug?: string | null;
  menuKey?: string | null;
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function isValidShape(v: unknown): v is CachedMenu {
  if (!isObj(v)) return false;
  return (
    v.v === 1 &&
    typeof v.menuKey === 'string' &&
    typeof v.slug === 'string' &&
    Array.isArray(v.aliases) &&
    v.aliases.every((a) => typeof a === 'string') &&
    (v.host === null || typeof v.host === 'string') &&
    typeof v.indexHash === 'string' &&
    typeof v.pointerText === 'string' &&
    typeof v.indexText === 'string' &&
    isObj(v.shards) &&
    isObj(v.avail) &&
    typeof v.availAt === 'number' &&
    Number.isFinite(v.availAt) &&
    typeof v.openedAt === 'number' &&
    Number.isFinite(v.openedAt)
  );
}

function isQuotaError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name;
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

function mergeAliases(slug: string, lists: readonly (readonly string[])[]): string[] {
  const out: string[] = [];
  for (const list of lists) {
    for (const a of list) {
      if (a && a !== slug && !out.includes(a)) {
        out.push(a);
        if (out.length >= MAX_ALIASES) return out;
      }
    }
  }
  return out;
}

// ── IndexedDB lifecycle ─────────────────────────────────────────────────────

let dbPromise: Promise<IDBDatabase | null> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>): Promise<void> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  let idb: IDBFactory | undefined;
  try {
    idb = typeof window !== 'undefined' ? window.indexedDB : undefined;
  } catch {
    return Promise.resolve(null);
  }
  if (!idb) return Promise.resolve(null);
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    let settled = false;
    const done = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!db) dbPromise = null;
      resolve(db);
    };
    const timer = setTimeout(() => done(null), IDB_TIMEOUT_MS);
    try {
      const openReq = idb.open(DB_NAME, DB_VERSION);
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'menuKey' });
      };
      openReq.onsuccess = () => {
        const db = openReq.result;
        if (settled) {
          db.close();
          return;
        }
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        done(db);
      };
      openReq.onerror = () => done(null);
      openReq.onblocked = () => done(null);
    } catch {
      done(null);
    }
  });
  return dbPromise;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('idb request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('idb tx error'));
    tx.onabort = () => reject(tx.error ?? new Error('idb tx abort'));
  });
}

function withTimeout<T>(p: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, IDB_TIMEOUT_MS);
    p.then(
      (v) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(v);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      },
    );
  });
}

// ── matching ────────────────────────────────────────────────────────────────

function matchesLookup(raw: Record<string, unknown>, q: CacheLookup): boolean {
  const mk = typeof raw.menuKey === 'string' ? raw.menuKey : null;
  if (q.menuKey && mk === q.menuKey) return true;
  const slug = typeof raw.slug === 'string' ? raw.slug : null;
  const aliases = Array.isArray(raw.aliases) ? raw.aliases : [];
  for (const s of [q.resolvedSlug, q.slug]) {
    if (s && (slug === s || aliases.includes(s))) return true;
  }
  return q.host === 'custom' && typeof raw.host === 'string' && raw.host === q.hostname;
}

// ── public operations ───────────────────────────────────────────────────────

/**
 * Persists a published menu's latest version, replacing any older version for
 * the same `menuKey` and evicting menus beyond the 3 most recently opened.
 */
export function saveCachedMenu(input: CachedMenu): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    const write = async (clearOthers: boolean) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const all = await req<unknown[]>(store.getAll());
      if (clearOthers) {
        store.clear();
        store.put(input);
        await txDone(tx);
        return;
      }
      const existingRaw = all.find((r) => isObj(r) && r.menuKey === input.menuKey);
      const existing = isValidShape(existingRaw) ? existingRaw : null;
      // Same published version: preserve immutable shards already cached for this indexHash.
      // New published version: replace completely (drop all old shards).
      const shards = existing && existing.indexHash === input.indexHash ? { ...existing.shards, ...input.shards } : { ...input.shards };
      const record: CachedMenu = {
        ...input,
        aliases: mergeAliases(input.slug, [input.aliases, existing?.aliases ?? [], existing && existing.slug !== input.slug ? [existing.slug] : []]),
        host: input.host ?? existing?.host ?? null,
        shards,
      };
      const claimedSlugs = new Set([record.slug, ...record.aliases]);
      const survivors: CachedMenu[] = [record];
      for (const raw of all) {
        if (!isObj(raw) || raw.menuKey === record.menuKey) continue;
        if (!isValidShape(raw)) {
          if (typeof raw.menuKey === 'string') store.delete(raw.menuKey);
          continue;
        }
        if (raw.slug === record.slug) {
          store.delete(raw.menuKey);
          continue;
        }
        const nextHost = record.host && raw.host === record.host ? null : raw.host;
        const nextAliases = raw.aliases.filter((a) => !claimedSlugs.has(a));
        if (nextHost !== raw.host || nextAliases.length !== raw.aliases.length) {
          const updated: CachedMenu = { ...raw, host: nextHost, aliases: nextAliases };
          store.put(updated);
          survivors.push(updated);
        } else {
          survivors.push(raw);
        }
      }
      store.put(record);
      if (survivors.length > MAX_MENUS) {
        survivors.sort((a, b) => b.openedAt - a.openedAt);
        for (const old of survivors.slice(MAX_MENUS)) store.delete(old.menuKey);
      }
      await txDone(tx);
    };
    try {
      await write(false);
    } catch (err) {
      if (isQuotaError(err)) {
        try {
          await write(true);
        } catch {
          /* storage full: silent no-op */
        }
      }
    }
  });
}

/** Appends one loaded shard to the menu's cached entry if the version still matches. */
export function saveCachedShard(menuKey: string, indexHash: string, hash: string, text: string): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const raw = await req<unknown>(store.get(menuKey));
      if (!isValidShape(raw) || raw.indexHash !== indexHash) return;
      store.put({ ...raw, shards: { ...raw.shards, [hash]: text } });
      await txDone(tx);
    } catch {
      /* storage blocked or full: silent no-op */
    }
  });
}

/** Merges refreshed branch availability into the menu's cached entry. */
export function saveCachedAvail(menuKey: string, indexHash: string, avail: Record<string, string>, availAt: number): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const raw = await req<unknown>(store.get(menuKey));
      if (!isValidShape(raw) || raw.indexHash !== indexHash) return;
      store.put({ ...raw, avail: { ...raw.avail, ...avail }, availAt });
      await txDone(tx);
    } catch {
      /* storage blocked or full: silent no-op */
    }
  });
}

/** Updates the cached pointer text (e.g. refreshed `valid_until`) for the same version. */
export function saveCachedPointer(menuKey: string, indexHash: string, pointerText: string, slug: string): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const raw = await req<unknown>(store.get(menuKey));
      if (!isValidShape(raw) || raw.indexHash !== indexHash) return;
      const aliases = mergeAliases(slug, [raw.aliases, raw.slug !== slug ? [raw.slug] : []]);
      store.put({ ...raw, slug, aliases, pointerText, openedAt: Date.now() });
      await txDone(tx);
    } catch {
      /* storage blocked or full: silent no-op */
    }
  });
}

/** Bumps `openedAt` on a cache hit so LRU order reflects the 3 most recently opened menus. */
export function touchCachedMenu(menuKey: string): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const raw = await req<unknown>(store.get(menuKey));
      if (!isValidShape(raw)) return;
      store.put({ ...raw, openedAt: Date.now() });
      await txDone(tx);
    } catch {
      /* silent no-op */
    }
  });
}

/** Looks up the cached copy matching this route; discards a corrupt match silently. */
export async function findCachedMenu(lookup: CacheLookup): Promise<CachedMenu | null> {
  const db = await openDb();
  if (!db) return null;
  const all = await withTimeout(
    (async () => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        return await req<unknown[]>(tx.objectStore(STORE).getAll());
      } catch {
        return [] as unknown[];
      }
    })(),
    [] as unknown[],
  );
  const objs = all.filter(isObj);
  // Most specific match first: menuKey → canonical slug → alias → custom host.
  const slugs = [lookup.resolvedSlug, lookup.slug].filter((s): s is string => !!s);
  const match =
    (lookup.menuKey ? objs.find((r) => r.menuKey === lookup.menuKey) : undefined) ??
    objs.find((r) => typeof r.slug === 'string' && slugs.includes(r.slug)) ??
    objs.find((r) => Array.isArray(r.aliases) && slugs.some((s) => (r.aliases as unknown[]).includes(s))) ??
    (lookup.host === 'custom' ? objs.find((r) => r.host === lookup.hostname) : undefined);
  if (!match) return null;
  if (!isValidShape(match)) {
    if (typeof match.menuKey === 'string') void deleteCachedMenuByKey(match.menuKey);
    return null;
  }
  return match;
}

/** Deletes any cached entry matching this menu (used when a live pointer says stopped). */
export function deleteCachedMenu(lookup: CacheLookup): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const all = await req<unknown[]>(store.getAll());
      for (const raw of all) {
        if (isObj(raw) && typeof raw.menuKey === 'string' && matchesLookup(raw, lookup)) {
          store.delete(raw.menuKey);
        }
      }
      await txDone(tx);
    } catch {
      /* silent no-op */
    }
  });
}

/** Deletes one cached menu by its primary key (used to discard corrupt or expired entries). */
export function deleteCachedMenuByKey(menuKey: string): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(menuKey);
      await txDone(tx);
    } catch {
      /* silent no-op */
    }
  });
}
