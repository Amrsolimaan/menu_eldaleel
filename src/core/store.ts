/**
 * Menu store (plan §9.1 rule 7, §9.2): one external store for the loaded
 * menu, read through `useSyncExternalStore` hooks. core/snapshot/load.ts
 * writes it; templates only read it (and call core actions). The state
 * machine maps 1:1 onto the neutral system screens:
 *   entry → `/` on El-Daleel's host; loading → first-visit skeleton;
 *   not-found / stopped / reload / offline → that system screen; ready → template.
 */
import { useSyncExternalStore } from 'react';
import type { Availability, Item, Lang, MenuIndex, Pointer, Shard } from './types';

export type LivePointer = Extract<Pointer, { kind: 'live' }>;

export type MenuData = {
  /** Canonical slug (after alias redirects; from the host map on custom domains). */
  slug: string;
  customHost: boolean;
  draft: boolean;
  /** True when serving a locally cached copy because the network failed or timed out. */
  offline: boolean;
  pointer: LivePointer;
  index: MenuIndex;
  lang: Lang;
  /** MERGED menus: the diner's branch filter (null = all branches). BRANCH menus: their branch. */
  branch: string | null;
  /** branchKey → availability; a branch without a readable file means everything is available. */
  avail: Record<string, Availability>;
  availAt: number;
  /** Loaded shards by hash, and every loaded item by id. */
  shards: Record<string, Shard>;
  items: Record<string, Item>;
};

export type MenuState =
  | { status: 'entry' }
  | { status: 'loading'; templateHint: string | null }
  | { status: 'not-found' | 'stopped' | 'reload' | 'offline' }
  | { status: 'ready'; data: MenuData };

let state: MenuState = { status: 'loading', templateHint: null };
const listeners = new Set<() => void>();

export const getMenuState = (): MenuState => state;

export function setMenuState(next: MenuState): void {
  state = next;
  listeners.forEach((l) => l());
}

/** Updates the ready menu (no-op in any other state). */
export function updateMenu(fn: (d: MenuData) => MenuData): void {
  if (state.status === 'ready') setMenuState({ status: 'ready', data: fn(state.data) });
}

export function subscribeMenu(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Build-time render has no data: it shows the first-visit skeleton. */
const SERVER_STATE: MenuState = { status: 'loading', templateHint: null };

export function useMenuState(): MenuState {
  return useSyncExternalStore(subscribeMenu, getMenuState, () => SERVER_STATE);
}

/** The loaded menu, or null while loading / on a system screen. */
export function useMenu(): MenuData | null {
  const s = useMenuState();
  return s.status === 'ready' ? s.data : null;
}

/** One loaded item (null until its shard is loaded). */
export function useItem(id: string | null): Item | null {
  const m = useMenu();
  return (id && m?.items[id]) || null;
}

// ── diner choices ───────────────────────────────────────────────────────────

const LANG_PREFIX = 'ed_menu_lang:';

export function savedLang(slug: string): string | null {
  try {
    return window.localStorage.getItem(LANG_PREFIX + slug);
  } catch {
    return null;
  }
}

/** Switches the active language (only `ar` when the menu has no l2) and remembers it for this menu. */
export function setLang(lang: Lang): void {
  updateMenu((d) => {
    const next: Lang = d.index.lang.l2 ? lang : 'ar';
    try {
      window.localStorage.setItem(LANG_PREFIX + d.slug, next);
    } catch {
      /* storage blocked: choice lasts for this page only */
    }
    return { ...d, lang: next };
  });
}

/** MERGED menus: filter by one carrying branch (null = all). Unknown ids are ignored. */
export function setBranch(branch: string | null): void {
  updateMenu((d) => {
    if (d.index.kind !== 'MERGED') return d;
    const ok = branch === null || d.index.branches.some((b) => b.id === branch);
    return ok ? { ...d, branch } : d;
  });
}
