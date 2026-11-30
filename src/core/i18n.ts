/**
 * i18n & direction (plan §2.12, §9.2). Arabic plus one optional configurable
 * second language (`lang.l2`); `lang.default` may be `ar` or `l2`. Arabic and
 * English core strings are bundled; fr / de / tr / es load lazily only when
 * they are the menu's l2; any other l2 code uses English UI strings.
 */
import { ar, type Dict } from './dict/ar';
import { en } from './dict/en';
import { normalize } from './search';
import type { Lang, MenuIndex, Text } from './types';

const RTL_CODES = new Set(['ar', 'he', 'fa', 'ur', 'ku', 'ps', 'sd', 'yi']);
const LAZY: Record<string, () => Promise<{ dict: Dict }>> = {
  fr: () => import('./dict/fr'),
  de: () => import('./dict/de'),
  tr: () => import('./dict/tr'),
  es: () => import('./dict/es'),
};
const loaded: Record<string, Dict> = { ar, en };

/** Native name of a language, for the switcher (fallback: upper-case code). */
const NATIVE: Record<string, string> = { ar: 'العربية', en: 'English', fr: 'Français', de: 'Deutsch', tr: 'Türkçe', es: 'Español' };
export const langLabel = (code: string): string => NATIVE[code] ?? code.toUpperCase();

/** ISO code of the active language (`ar`, or the menu's l2 code). */
export const isoCode = (index: MenuIndex, lang: Lang): string => (lang === 'ar' ? 'ar' : (index.lang.l2 ?? 'en'));
export const dirOf = (iso: string): 'rtl' | 'ltr' => (RTL_CODES.has(iso) ? 'rtl' : 'ltr');

/**
 * Active language (plan §2.12): explicit `?lang=` → the diner's saved choice
 * → the menu's `lang.default`. `l2` is possible only when the menu has l2.
 */
export function resolveLang(index: MenuIndex, explicit: Lang | null, saved: string | null): Lang {
  if (!index.lang.l2) return 'ar';
  if (explicit) return explicit;
  if (saved === 'ar' || saved === 'l2') return saved;
  return index.lang.default;
}

/** Dictionary for the active language; l2 dictionaries must be loaded first (loadDict). */
export function dictFor(index: MenuIndex, lang: Lang): Dict {
  const code = isoCode(index, lang);
  return loaded[code] ?? en;
}

/** Loads the l2 dictionary when one exists for the code (no-op otherwise). */
export async function loadDict(code: string | null): Promise<void> {
  if (!code || loaded[code] || !LAZY[code]) return;
  try {
    loaded[code] = (await LAZY[code]()).dict;
  } catch {
    /* offline: English strings stay in use */
  }
}

type StringKey = { [K in keyof Dict]: Dict[K] extends string ? K : never }[keyof Dict];

/** `t(dict, 'table', {n: 7})` → «ترابيزة ٧» (numbers are passed pre-formatted by the caller). */
export function t(dict: Dict, key: StringKey, vars?: Record<string, string | number>): string {
  let s = dict[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Text in the active language with the safe fallback (l2 → ar, ar → l2 for `desc`). */
export function pick(text: Text | null | undefined, lang: Lang): string {
  if (!text) return '';
  return (lang === 'l2' ? (text.l2 ?? text.ar) : (text.ar ?? text.l2)) ?? '';
}

/** A plain-string pair (X6 place texts): the l2 text in l2 mode, the Arabic one when it is empty. */
export function pickStr(ar: string | null, l2: string | null, lang: Lang): string {
  return (lang === 'l2' ? (l2 ?? ar) : ar) ?? '';
}

// ── numbers, money, time (design: ar-EG with Arabic-Indic digits) ────────────

const numberFormats = new Map<string, Intl.NumberFormat>();
function locale(index: MenuIndex, lang: Lang): string {
  return lang === 'ar' ? 'ar-EG-u-nu-arab' : `${isoCode(index, lang)}-u-nu-latn`;
}

export function formatNumber(n: number, index: MenuIndex, lang: Lang): string {
  const loc = locale(index, lang);
  let f = numberFormats.get(loc);
  if (!f) {
    try {
      f = new Intl.NumberFormat(loc, { maximumFractionDigits: 2 });
    } catch {
      f = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
    }
    numberFormats.set(loc, f);
  }
  return f.format(n);
}

/** Currency label: the published `currency`, else the Appendix A default (`ج.م`; `EGP` in l2). */
export function currencyLabel(index: MenuIndex, lang: Lang): string {
  return index.currency ?? (lang === 'ar' ? ar.currency : en.currency);
}

/** «١٩٠ ج.م» in Arabic, «EGP 190» otherwise (design `money()`, L2359). */
export function formatMoney(v: number, index: MenuIndex, lang: Lang): string {
  const n = formatNumber(v, index, lang);
  const c = currencyLabel(index, lang);
  return lang === 'ar' ? `${n} ${c}` : `${c} ${n}`;
}

/** `HH:MM` venue time in the active language (design `fmtTime`). */
export function formatTime(hhmm: string, index: MenuIndex, lang: Lang): string {
  const d = new Date(Date.UTC(2026, 0, 1, +hhmm.slice(0, 2), +hhmm.slice(3, 5)));
  try {
    return new Intl.DateTimeFormat(locale(index, lang), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(d);
  } catch {
    return hhmm;
  }
}

// ── tags (the 10 POS presets, kMenuPredefinedTags) ───────────────────────────

export type TagKey = keyof Dict['tag'];
/** Visual style family a template maps to its badge (plan §7.4 "Tags / badges"). */
export type TagStyle = 'best' | 'new' | 'chef' | 'spicy' | 'veg' | 'limited' | 'neutral';

const PRESETS = new Map<string, TagKey>((Object.keys(ar.tag) as TagKey[]).map((k) => [normalize(ar.tag[k]), k]));
const STYLE: Record<TagKey, TagStyle> = {
  best: 'best',
  new: 'new',
  chef: 'chef',
  spicy: 'spicy',
  veg: 'veg',
  healthy: 'veg',
  glutenFree: 'veg',
  limited: 'limited',
  kids: 'best',
  special: 'best',
};

/** A preset tag translates into l2; an unknown tag renders verbatim with the neutral style. */
export function tagInfo(tag: string, dict: Dict, lang: Lang): { key: TagKey | null; style: TagStyle; label: string } {
  const key = PRESETS.get(normalize(tag)) ?? null;
  if (!key) return { key, style: 'neutral', label: tag };
  return { key, style: STYLE[key], label: lang === 'ar' ? tag : dict.tag[key] };
}
