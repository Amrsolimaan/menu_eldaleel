/**
 * Snapshot decoders (plan §1.3, §9.2) for Appendix A of
 * plan_electronic_menu.md (contract v1, frozen by X1).
 *
 * - Unknown keys are ignored; every optional field that is absent, null,
 *   blank or of the wrong type gets the default Appendix A states.
 * - A malformed entity (item, variant, category, offer, hours entry, …) is
 *   skipped alone; the menu never crashes on it.
 * - Only a broken core structure throws SnapshotError: `malformed` (not
 *   JSON / not the contract shape) or `newer` (a higher `schema` whose core
 *   cannot be read). The loader maps both to the reload system screen.
 */
import type {
  Availability,
  BusinessType,
  Category,
  Extra,
  HostMap,
  Hours,
  Img,
  Item,
  Lang,
  MenuIndex,
  Offer,
  OfferInterval,
  OfferKind,
  OfferRef,
  OfferReward,
  Place,
  Pointer,
  Shard,
  Socials,
  Text,
  Theme,
  TimeWindow,
  TopCard,
  TopPicks,
  Variant,
} from '../types';

export const SUPPORTED_SCHEMA = 1;

/** Public data host (R2 custom domain, plan §0.1). Build-time override for staging. */
export const DATA_URL = (process.env.NEXT_PUBLIC_MENU_DATA_URL || 'https://data.menu.eldaleel.online').replace(/\/+$/, '');

export class SnapshotError extends Error {
  constructor(readonly reason: 'malformed' | 'newer', detail: string) {
    super(`${reason}: ${detail}`);
  }
}

export const ID_RE = /^[a-z2-7]{13}$/;
export const MENU_KEY_RE = /^[0-9a-f]{20}$/;
export const HASH_RE = /^[0-9a-f]{16}$/;
/** Same rule as the menu Worker (`workers/menu/src/index.ts` SLUG_RE). */
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const IMG_PATH = /^i\/[0-9a-f]{20}\/[A-Za-z0-9_-]{1,64}-[tf]\.jpg$/;
const ICON_RE = /^[a-z][a-z0-9-]{0,31}$/;
const THEME_RE = /^[a-z0-9-]{2,32}$/;
const TZ_RE = /^(UTC|[A-Za-z]+(\/[A-Za-z0-9_+-]+){1,2})$/;
const L2_RE = /^[a-z]{2,3}$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

// ── primitives ──────────────────────────────────────────────────────────────

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);
const trimmed = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const money = (v: unknown): number | null => {
  const n = num(v);
  return n !== null && n >= 0 ? n : null;
};
const id = (v: unknown): string | null => (typeof v === 'string' && ID_RE.test(v) ? v : null);
const ids = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === 'string' && ID_RE.test(x));
const time = (v: unknown): number | null => {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};
const httpUrl = (v: unknown): string | null => {
  const s = trimmed(v);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
};

function parse(text: string, what: string): Rec {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('malformed', `${what}: not JSON`);
  }
  const r = rec(raw);
  if (!r) throw new SnapshotError('malformed', `${what}: not an object`);
  return r;
}

/** Higher schema = data newer than this bundle; lower / missing = malformed. */
function schemaOf(r: Rec, what: string): 'same' | 'newer' {
  const s = num(r.schema);
  if (s === SUPPORTED_SCHEMA) return 'same';
  if (s !== null && s > SUPPORTED_SCHEMA) return 'newer';
  throw new SnapshotError('malformed', `${what}: schema ${String(r.schema)}`);
}

/** Runs a core decoder; on a newer schema a failure means "this bundle is too old". */
function guarded<T>(r: Rec, what: string, run: () => T): T {
  const schema = schemaOf(r, what);
  try {
    return run();
  } catch (e) {
    if (schema === 'newer') throw new SnapshotError('newer', what);
    throw e;
  }
}

/** `name`-style text: `ar` required (Appendix A "Names"); `l2` optional. */
function name(v: unknown): Text | null {
  const r = rec(v);
  const ar = r && str(r.ar);
  if (!r || !ar) return null;
  const l2 = str(r.l2);
  return l2 ? { ar, l2 } : { ar };
}

/** `desc` / `allergens`: `{ar?, l2?}`, at least one present. */
function loose(v: unknown): Text | null {
  const r = rec(v);
  if (!r) return null;
  const ar = str(r.ar);
  const l2 = str(r.l2);
  if (!ar && !l2) return null;
  return { ...(ar ? { ar } : {}), ...(l2 ? { l2 } : {}) };
}

function img(v: unknown): Img | null {
  const r = rec(v);
  if (!r || typeof r.t !== 'string' || typeof r.f !== 'string' || !IMG_PATH.test(r.t) || !IMG_PATH.test(r.f)) return null;
  return { t: `${DATA_URL}/${r.t}`, f: `${DATA_URL}/${r.f}` };
}

function prices(v: unknown): Record<string, number> | null {
  const r = rec(v);
  if (!r) return null;
  const out: Record<string, number> = {};
  for (const [k, p] of Object.entries(r)) {
    const n = money(p);
    if (ID_RE.test(k) && n !== null) out[k] = n;
  }
  return Object.keys(out).length ? out : null;
}

function timeline(v: unknown): OfferInterval[] | null {
  if (!Array.isArray(v)) return null;
  const out: OfferInterval[] = [];
  for (const e of v) {
    const r = rec(e);
    const price = r && money(r.price);
    const offer = r && id(r.offer);
    if (!r || price === null || !offer) continue;
    out.push({ from: time(r.from), to: time(r.to), price, offer });
  }
  return out;
}

function timelines(v: unknown): Record<string, OfferInterval[]> | null {
  const r = rec(v);
  if (!r) return null;
  const out: Record<string, OfferInterval[]> = {};
  for (const [k, tl] of Object.entries(r)) {
    const list = timeline(tl);
    if (ID_RE.test(k) && list) out[k] = list;
  }
  return Object.keys(out).length ? out : null;
}

function windows(v: unknown): TimeWindow[] | null {
  if (!Array.isArray(v)) return null;
  const out: TimeWindow[] = [];
  for (const e of v) {
    const r = rec(e);
    if (!r) continue;
    const days = Array.isArray(r.days) ? r.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6) : null;
    const from = typeof r.from === 'string' && HHMM.test(r.from) ? r.from : null;
    const to = typeof r.to === 'string' && HHMM.test(r.to) ? r.to : null;
    if (!from && !to && !days) continue;
    out.push({ days: days && days.length ? days : null, from, to });
  }
  return out.length ? out : null;
}

function hours(v: unknown): Hours | null {
  const r = rec(v);
  if (!r) return null;
  const out: Hours = {};
  let any = false;
  for (let d = 0; d <= 6; d++) {
    const list: { from: string; to: string }[] = [];
    for (const e of arr(r[String(d)])) {
      const x = rec(e);
      if (x && typeof x.from === 'string' && typeof x.to === 'string' && HHMM.test(x.from) && HHMM.test(x.to)) list.push({ from: x.from, to: x.to });
    }
    if (list.length) {
      out[d] = list;
      any = true;
    }
  }
  return any ? out : null;
}

const langOf = (v: unknown): { default: Lang; l2: string | null } => {
  const r = rec(v);
  const l2 = r && typeof r.l2 === 'string' && L2_RE.test(r.l2) ? r.l2 : null;
  return { default: r?.default === 'l2' && l2 ? 'l2' : 'ar', l2 };
};

// ── pointer, host map, availability ─────────────────────────────────────────

/** `s/<slug>.json` / `s/<slug>~<token>.json`: the four Appendix A shapes. */
export function decodePointer(text: string): Pointer {
  const r = parse(text, 'pointer');
  return guarded(r, 'pointer', () => {
    if (typeof r.redirect === 'string') {
      const target = r.redirect.toLowerCase();
      if (!SLUG_RE.test(target)) throw new SnapshotError('malformed', 'pointer: alias target');
      return { kind: 'alias', redirect: target };
    }
    const service = rec(r.service);
    const state = service?.state;
    // Appendix A: any other state, or a missing service, is treated as stopped.
    if (state !== 'ACTIVE' && state !== 'GRACE') {
      return { kind: 'stopped', menuKey: typeof r.menu === 'string' && MENU_KEY_RE.test(r.menu) ? r.menu : null };
    }
    if (typeof r.menu !== 'string' || !MENU_KEY_RE.test(r.menu) || typeof r.index !== 'string' || !HASH_RE.test(r.index)) {
      throw new SnapshotError('malformed', 'pointer: menu / index');
    }
    const theme = rec(r.theme);
    return {
      kind: 'live',
      menuKey: r.menu,
      version: num(r.version),
      publishedAt: str(r.published_at),
      index: r.index,
      lang: langOf(r.lang),
      branches: ids(r.branches),
      service: { state, validUntil: time(service?.valid_until) },
      draft: r.draft === true,
      themeId: theme && typeof theme.id === 'string' && THEME_RE.test(theme.id) ? theme.id : null,
    };
  });
}

/** `h/<hostname>.json` = `{schema, hostname, slug, menu}`. */
export function decodeHostMap(text: string): HostMap {
  const r = parse(text, 'host map');
  return guarded(r, 'host map', () => {
    const slug = typeof r.slug === 'string' ? r.slug.toLowerCase() : '';
    if (!SLUG_RE.test(slug) || typeof r.menu !== 'string' || !MENU_KEY_RE.test(r.menu)) {
      throw new SnapshotError('malformed', 'host map: slug / menu');
    }
    return { hostname: str(r.hostname) ?? '', slug, menuKey: r.menu };
  });
}

/** `a/<branchKey>.json`; anything unreadable = everything available (never blocks browsing). */
export function decodeAvailability(text: string): Availability {
  let r: Rec | null = null;
  try {
    r = rec(JSON.parse(text));
  } catch {
    /* fall through */
  }
  const pick = (v: unknown) => {
    const out: Record<string, 'U' | 'L'> = {};
    for (const [k, s] of Object.entries(rec(v) ?? {})) if (ID_RE.test(k) && (s === 'U' || s === 'L')) out[k] = s;
    return out;
  };
  return { seq: num(r?.seq) ?? 0, items: pick(r?.items), variants: pick(r?.variants) };
}

// ── index ───────────────────────────────────────────────────────────────────

function place(v: unknown, l2On: boolean): Place {
  const r = rec(v) ?? {};
  const socials: Socials = {};
  const s = rec(r.socials);
  if (s) for (const k of ['facebook', 'instagram', 'tiktok', 'website'] as const) {
    const u = httpUrl(s[k]);
    if (u) socials[k] = u;
  }
  const tag = name(r.tagline);
  const wifi = rec(r.wifi);
  const wifiName = wifi && str(wifi.name);
  const tz = typeof r.tz === 'string' && TZ_RE.test(r.tz) ? r.tz : 'Africa/Cairo';
  return {
    name: trimmed(r.name),
    address: trimmed(r.address),
    map: httpUrl(r.map),
    hours: hours(r.hours),
    phones: arr(r.phones).map(trimmed).filter((p): p is string => !!p),
    socials,
    priceNote: trimmed(r.price_note),
    // X6 siblings of the Arabic strings; ignored unless the menu's l2 is on.
    nameL2: l2On ? trimmed(r.name_l2) : null,
    addressL2: l2On ? trimmed(r.address_l2) : null,
    priceNoteL2: l2On ? trimmed(r.price_note_l2) : null,
    tagline: tag && !l2On ? { ar: tag.ar } : tag,
    // Already trimmed by the builder: shown and copied exactly as given.
    wifi: wifiName ? { name: wifiName, pass: str(wifi.pass) } : null,
    latin: trimmed(r.latin),
    monogram: trimmed(r.monogram),
    tz,
    logo: img(r.logo),
    cover: img(r.cover),
  };
}

function ref(r: Rec | null): OfferRef {
  return { item: id(r?.item), variant: id(r?.var) };
}

function reward(v: unknown): OfferReward {
  const r = rec(v);
  return {
    external: str(r?.external),
    openChoice: r?.open_choice === true,
    maxValue: money(r?.max_value),
    item: id(r?.item),
    variant: id(r?.var),
    qty: money(r?.qty),
  };
}

const OFFER_KINDS: readonly OfferKind[] = ['DISCOUNT_AUTO', 'DISCOUNT_MANUAL', 'GIFT', 'SPEND_THRESHOLD', 'COMBO', 'COMPETITION'];

function offer(v: unknown): Offer | null {
  const r = rec(v);
  const oid = id(r?.id);
  const title = name(r?.title);
  if (!r || !oid || !title || !OFFER_KINDS.includes(r.kind as OfferKind)) return null;
  const kind = r.kind as OfferKind;
  const w = rec(r.window);
  const out: Offer = {
    id: oid,
    kind,
    title,
    sub: name(r.sub),
    window: { from: time(w?.from), to: time(w?.to) },
    branches: Array.isArray(r.branches) ? ids(r.branches) : null,
    cashier: r.cashier === true,
    discount: null,
    gift: null,
    spend: null,
    combo: null,
    competition: null,
  };
  if (kind === 'DISCOUNT_AUTO' || kind === 'DISCOUNT_MANUAL') {
    const d = rec(r.discount);
    const value = money(d?.value);
    if (!d || (d.kind !== 'PERCENT' && d.kind !== 'FIXED') || value === null) return null;
    out.discount = { kind: d.kind, value, all: d.all === true, ...ref(d) };
  } else if (kind === 'GIFT') {
    const g = rec(r.gift);
    const t = rec(g?.trigger);
    if (!g || !t) return null;
    out.gift = { trigger: { ...ref(t), any: t.any === true, qty: money(t.qty) ?? 1 }, reward: reward(g.reward) };
  } else if (kind === 'SPEND_THRESHOLD') {
    const s = rec(r.spend);
    const min = money(s?.min);
    if (!s || min === null) return null;
    out.spend = { min, reward: reward(s.reward) };
  } else if (kind === 'COMBO') {
    const c = rec(r.combo);
    const price = money(c?.price);
    if (!c || price === null) return null;
    const items = arr(c.items).flatMap((e) => {
      const x = rec(e);
      const line = ref(x);
      return x && line.item ? [{ ...line, qty: money(x.qty) ?? 1 }] : [];
    });
    if (!items.length) return null;
    out.combo = { price, items };
  } else {
    const c = rec(r.competition);
    out.competition = { prize: str(c?.prize), minSpend: money(c?.min_spend) };
  }
  return out;
}

function theme(v: unknown): Theme {
  const r = rec(v);
  const raw = r && typeof r.id === 'string' && THEME_RE.test(r.id) ? r.id : null;
  const opts: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(rec(r?.opts) ?? {})) if (/^[a-z][a-z0-9_-]{0,31}$/.test(k)) opts[k] = ids(list);
  const occasion = r && typeof r.occasion === 'string' && THEME_RE.test(r.occasion) ? r.occasion : null;
  const ow = rec(r?.occasion_window);
  return {
    id: raw && raw !== 'default' ? raw : 'restaurant',
    opts,
    occasion,
    occasionWindow: occasion && ow ? { from: time(ow.from), to: time(ow.to) } : null,
  };
}

const BUSINESS: readonly BusinessType[] = ['RETAIL', 'ALL'];
const TOP_MAX = 10;

/**
 * Index `top` («الأكثر طلبًا», additive): malformed parts are dropped, never an
 * error. A card / pick must name a known category and, when `item_shard` is
 * published, a known item; at most 10 cards, each id once. Null = feature off.
 */
function top(v: unknown, cats: Set<string>, itemShard: Record<string, string> | null): TopPicks | null {
  const r = rec(v);
  if (!r) return null;
  const known = (iid: string | null): iid is string => !!iid && (!itemShard || iid in itemShard);
  const seen = new Set<string>();
  const items: TopCard[] = [];
  for (const e of arr(r.items)) {
    const c = rec(e);
    const iid = id(c?.id);
    const cat = id(c?.cat);
    const cname = name(c?.name);
    if (!c || !known(iid) || !cat || !cats.has(cat) || !cname || seen.has(iid) || items.length >= TOP_MAX) continue;
    seen.add(iid);
    items.push({
      id: iid,
      cat,
      name: cname,
      price: money(c.price),
      img: img(c.img),
      hasVariants: c.has_variants === true,
      branches: Array.isArray(c.branches) ? ids(c.branches) : null,
      windows: windows(c.visible_windows),
    });
  }
  const byCat: Record<string, string> = {};
  for (const [k, val] of Object.entries(rec(r.by_cat) ?? {})) {
    const iid = id(val);
    if (cats.has(k) && known(iid)) byCat[k] = iid;
  }
  return items.length || Object.keys(byCat).length ? { items, byCat } : null;
}

/**
 * `m/<menuKey>/<indexHash>.json`. `expectedKey` = the pointer's menu key
 * (a mismatch is malformed: never show another menu's data).
 */
export function decodeIndex(text: string, expectedKey: string): MenuIndex {
  const r = parse(text, 'index');
  return guarded(r, 'index', () => {
    if (r.menu !== expectedKey || !Array.isArray(r.categories)) throw new SnapshotError('malformed', 'index: menu / categories');
    const lang = langOf(r.lang);
    const d = rec(r.display);
    const o = rec(r.ordering);
    const idn = rec(r.identity);
    const categories: Category[] = [];
    for (const e of r.categories) {
      const c = rec(e);
      const cid = id(c?.id);
      const cname = name(c?.name);
      const shards = arr(c?.shards).filter((h): h is string => typeof h === 'string' && HASH_RE.test(h));
      if (!c || !cid || !cname || !shards.length) continue;
      categories.push({
        id: cid,
        type: id(c.type),
        name: cname,
        img: img(c.img),
        // Optional (X1 A-7): missing or malformed = no icon, never an error.
        icon: typeof c.icon === 'string' && ICON_RE.test(c.icon) ? c.icon : null,
        shards,
        windows: windows(c.visible_windows),
      });
    }
    const search: Record<string, string> = {};
    for (const [k, s] of Object.entries(rec(r.search) ?? {})) if (ID_RE.test(k) && typeof s === 'string') search[k] = s;
    let itemShard: Record<string, string> | null = null;
    const is = rec(r.item_shard);
    if (is) {
      itemShard = {};
      for (const [k, h] of Object.entries(is)) if (ID_RE.test(k) && typeof h === 'string' && HASH_RE.test(h)) itemShard[k] = h;
    }
    const currency = trimmed(r.currency);
    return {
      menuKey: expectedKey,
      kind: r.kind === 'MERGED' ? 'MERGED' : 'BRANCH',
      lang,
      place: place(r.place, !!lang.l2),
      identity: { primary: str(idn?.primary), accent: str(idn?.accent) },
      display: { showLimited: d?.show_limited !== false, averagePrice: d?.average_price === true },
      ordering: { mode: str(o?.mode) ?? 'WHATSAPP', number: trimmed(o?.number) },
      currency,
      businessType: BUSINESS.includes(r.business_type as BusinessType) ? (r.business_type as BusinessType) : 'RESTAURANT',
      theme: theme(r.theme),
      branches: arr(r.branches).flatMap((e) => {
        const b = rec(e);
        const bid = id(b?.id);
        return bid ? [{ id: bid, name: str(b?.name) ?? '' }] : [];
      }),
      types: arr(r.types).flatMap((e) => {
        const t = rec(e);
        const tid = id(t?.id);
        const tname = name(t?.name);
        return tid && tname ? [{ id: tid, name: tname, img: img(t?.img) }] : [];
      }),
      categories,
      extras: arr(r.extras).flatMap((e): Extra[] => {
        const x = rec(e);
        const xid = id(x?.id);
        const xname = name(x?.name);
        const price = money(x?.price);
        return xid && xname && price !== null ? [{ id: xid, name: xname, price, pricesByBranch: prices(x?.prices_by_branch) }] : [];
      }),
      offers: arr(r.offers).map(offer).filter((x): x is Offer => !!x),
      search,
      itemShard,
      top: top(r.top, new Set(categories.map((c) => c.id)), itemShard),
    };
  });
}

// ── category shard ──────────────────────────────────────────────────────────

function variant(v: unknown): Variant | null {
  const r = rec(v);
  const vid = id(r?.id);
  const vname = name(r?.name);
  if (!r || !vid || !vname || r.visible === false) return null;
  const hidePrice = r.hide_price === true;
  const rawColor = typeof r.color === 'string' ? r.color.trim() : '';
  const color = HEX_COLOR_RE.test(rawColor) ? rawColor.toUpperCase() : null;
  return {
    id: vid,
    name: vname,
    ...(color ? { color } : {}),
    img: img(r.img),
    desc: loose(r.desc),
    tags: arr(r.tags).map(trimmed).filter((t): t is string => !!t),
    allergens: loose(r.allergens),
    price: hidePrice ? null : money(r.price),
    pricesByBranch: hidePrice ? null : prices(r.prices_by_branch),
    offerTl: hidePrice ? null : timeline(r.offer_tl),
    offerTlByBranch: hidePrice ? null : timelines(r.offer_tl_by_branch),
    hideBadge: r.hide_badge === true,
    ...(r.hide_img === true ? { hideImg: true } : {}),
    ...(r.hide_desc === true ? { hideDesc: true } : {}),
  };
}

function item(v: unknown, cat: string): Item | null {
  const r = rec(v);
  const iid = id(r?.id);
  const iname = name(r?.name);
  if (!r || !iid || !iname) return null;
  return {
    id: iid,
    cat,
    name: iname,
    desc: loose(r.desc),
    img: img(r.img),
    price: money(r.price),
    pricesByBranch: prices(r.prices_by_branch),
    offerTl: timeline(r.offer_tl),
    offerTlByBranch: timelines(r.offer_tl_by_branch),
    variants: arr(r.variants).map(variant).filter((x): x is Variant => !!x),
    extras: ids(r.extras),
    stockTracked: r.stock_tracked === true,
    frac: r.frac === true,
    branches: Array.isArray(r.branches) ? ids(r.branches) : null,
    hideBadge: r.hide_badge === true,
    tags: arr(r.tags).map(trimmed).filter((t): t is string => !!t),
    allergens: loose(r.allergens),
    windows: windows(r.visible_windows),
  };
}

/** `m/<menuKey>/<shardHash>.json` = `{schema, cat, part, items}`. */
export function decodeShard(text: string): Shard {
  const r = parse(text, 'shard');
  return guarded(r, 'shard', () => {
    const cat = id(r.cat);
    if (!cat || !Array.isArray(r.items)) throw new SnapshotError('malformed', 'shard: cat / items');
    return { cat, part: num(r.part) ?? 0, items: r.items.map((x) => item(x, cat)).filter((x): x is Item => !!x) };
  });
}
