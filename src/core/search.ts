/**
 * Search (plan §1.2 "Search index", I-4, §9.2). `index.search` keys were
 * built by the POS with `normalizeArabicText` (Flutter
 * catalog_resolution/domain/arabic_normalizer.dart); `normalize()` is that
 * exact fold plus a tashkeel / tatweel strip, applied to both the query and
 * the keys, so «كشرى», «كُشري» and «كشري» all match. Names are searched in
 * every category without loading shards; descriptions only in loaded items.
 */
import type { Item } from './types';

const TASHKEEL = /[ً-ْٰـ]/g;

/** Flutter normalizeArabicText (trim, collapse spaces, lower case, alef/hamza/taa/yaa folds) + tashkeel/tatweel strip. */
export function normalize(input: string): string {
  return input
    .replace(TASHKEEL, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

const folded = new WeakMap<Record<string, string>, [string, string][]>();

/**
 * Item ids matching `query` (best first: name prefix, then word prefix, then
 * substring; descriptions of loaded items last). Empty query → [].
 */
export function searchItems(
  search: Record<string, string>,
  query: string,
  loaded: Iterable<Item> = [],
  limit = 60,
): string[] {
  const q = normalize(query);
  if (!q) return [];
  let keys = folded.get(search);
  if (!keys) {
    keys = Object.entries(search).map(([id, key]) => [id, normalize(key)]);
    folded.set(search, keys);
  }
  const ranked: [number, string][] = [];
  for (const [id, key] of keys) {
    const at = key.indexOf(q);
    if (at < 0) continue;
    ranked.push([at === 0 ? 0 : key[at - 1] === ' ' ? 1 : 2, id]);
  }
  ranked.sort((a, b) => a[0] - b[0]);
  const out = ranked.map((r) => r[1]);
  const seen = new Set(out);
  for (const it of loaded) {
    if (out.length >= limit) break;
    if (seen.has(it.id)) continue;
    const d = `${it.desc?.ar ?? ''} ${it.desc?.l2 ?? ''}`;
    if (d.trim() && normalize(d).includes(q)) {
      out.push(it.id);
      seen.add(it.id);
    }
  }
  return out.slice(0, limit);
}
