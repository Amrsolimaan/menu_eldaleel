/**
 * Normalized domain model (plan §9.2, §1.3). The wire format is Appendix A of
 * plan_electronic_menu.md (snapshot contract v1, frozen by X1); decoders in
 * core/snapshot/decode.ts turn it into these types and every UI layer reads
 * only these. Every optional wire field that is absent already carries its
 * Appendix A default here, so templates never re-implement defaults.
 */

/** Active language of the page: Arabic, or the menu's configured second language. */
export type Lang = 'ar' | 'l2';

/** `{ar, l2?}` texts. `ar` may be missing only on `desc` / `allergens` (Appendix A "Names"). */
export type Text = { ar?: string; l2?: string };

/** Image renditions as absolute URLs (`-t` thumb, `-f` full). */
export type Img = { t: string; f: string };

/** Availability state (Appendix A, `a/<branchKey>.json`); missing = `A`. */
export type Avail = 'A' | 'L' | 'U';

/** `visible_windows` entry: `days` 0 = Sunday … 6 = Saturday (absent = every day), `HH:MM` local venue time. */
export type TimeWindow = { days: number[] | null; from: string | null; to: string | null };

/** Opening hours: weekday 0 = Sunday … 6 = Saturday → ranges; a missing day = closed. */
export type Hours = Partial<Record<number, { from: string; to: string }[]>>;

/** Auto-discount interval `[from, to)` in epoch ms (null = open end). */
export type OfferInterval = { from: number | null; to: number | null; price: number; offer: string };

export type Variant = {
  id: string;
  name: Text;
  /** Optional variant swatch colour (`#RRGGBB`, additive 0197); absent when unset/invalid. */
  color?: string;
  /** Variant's own image (V5); null = inherit item.img. */
  img: Img | null;
  /** Variant's own description; null = inherit item.desc. */
  desc: Text | null;
  /** Variant's own tags; empty = inherit item.tags. */
  tags: string[];
  /** Variant's own allergens; null = inherit item.allergens. */
  allergens: Text | null;
  /** Absent when the item's or variant's price is hidden (bit 8). */
  price: number | null;
  pricesByBranch: Record<string, number> | null;
  offerTl: OfferInterval[] | null;
  /** Present key = that branch's own timeline (an empty list = no offer there). */
  offerTlByBranch: Record<string, OfferInterval[]> | null;
  /** Hide availability badge for this variant (bit 16, `hide_badge: true`). */
  hideBadge: boolean;
  /** Explicit per-variant hide flags when emitted (absent = false, inherit item). */
  hideImg?: boolean;
  hideDesc?: boolean;
  /** Explicit visibility flag (absent = true; false = omitted from picker/pricing). */
  visible?: boolean;
};

export type Item = {
  id: string;
  /** Category id (from the shard that carried the item). */
  cat: string;
  name: Text;
  desc: Text | null;
  /** Item image, else its category image (Appendix A, X1 A-3); null = photo-less row. */
  img: Img | null;
  price: number | null;
  pricesByBranch: Record<string, number> | null;
  offerTl: OfferInterval[] | null;
  offerTlByBranch: Record<string, OfferInterval[]> | null;
  variants: Variant[];
  extras: string[];
  stockTracked: boolean;
  /** Sold by weight (X1 A-8); false = whole units only. */
  frac: boolean;
  /** MERGED menus: carrying branches; null = every branch of the menu. */
  branches: string[] | null;
  hideBadge: boolean;
  tags: string[];
  allergens: Text | null;
  windows: TimeWindow[] | null;
};

export type Category = {
  id: string;
  type: string | null;
  name: Text;
  img: Img | null;
  /** Curated doodle id (X1 A-7); null when absent or malformed (no icon, no placeholder). */
  icon: string | null;
  shards: string[];
  windows: TimeWindow[] | null;
};

export type MenuType = { id: string; name: Text; img: Img | null };
export type Branch = { id: string; name: string };
export type Extra = { id: string; name: Text; price: number; pricesByBranch: Record<string, number> | null };

export type OfferKind = 'DISCOUNT_AUTO' | 'DISCOUNT_MANUAL' | 'GIFT' | 'SPEND_THRESHOLD' | 'COMBO' | 'COMPETITION';

/** A reference to an item (optionally one variant) inside an offer. */
export type OfferRef = { item: string | null; variant: string | null };

export type OfferReward = {
  external: string | null;
  openChoice: boolean;
  maxValue: number | null;
  item: string | null;
  variant: string | null;
  qty: number | null;
};

export type Offer = {
  id: string;
  kind: OfferKind;
  title: Text;
  /** Optional owner-written sub-line (X6 `sub`); null = none (the card shows its generated line). */
  sub: Text | null;
  /** Validity window in epoch ms; null ends = open. */
  window: { from: number | null; to: number | null };
  /** Branch-only offer of a MERGED menu; null = every branch. */
  branches: string[] | null;
  /** DISCOUNT_MANUAL: applied by the cashier. */
  cashier: boolean;
  discount: ({ kind: 'PERCENT' | 'FIXED'; value: number; all: boolean } & OfferRef) | null;
  gift: { trigger: OfferRef & { any: boolean; qty: number }; reward: OfferReward } | null;
  spend: { min: number; reward: OfferReward } | null;
  combo: { price: number; items: (OfferRef & { qty: number })[] } | null;
  competition: { prize: string | null; minSpend: number | null } | null;
};

export type Socials = Partial<Record<'facebook' | 'instagram' | 'tiktok' | 'website', string>>;

export type Place = {
  /** Place name (falls back to the menu title in the builder); null = neutral label. */
  name: string | null;
  address: string | null;
  /** Validated http(s) map URL. */
  map: string | null;
  /** null = no hours published (hide open-now and the schedule, D-1). */
  hours: Hours | null;
  phones: string[];
  socials: Socials;
  priceNote: string | null;
  /** Second-language texts (X6): absent = the Arabic text above is used. */
  nameL2: string | null;
  addressL2: string | null;
  priceNoteL2: string | null;
  tagline: Text | null;
  /** Shown and copied exactly as published (already trimmed by the builder). */
  wifi: { name: string; pass: string | null } | null;
  latin: string | null;
  monogram: string | null;
  /** IANA zone; Appendix A default `Africa/Cairo`. */
  tz: string;
  logo: Img | null;
  cover: Img | null;
};

export type BusinessType = 'RESTAURANT' | 'RETAIL' | 'ALL';

export type Theme = {
  /** Raw `theme.id` (resolved to a shipped template by templates/registry.ts); default `restaurant`. */
  id: string;
  opts: Record<string, string[]>;
  occasion: string | null;
  occasionWindow: { from: number | null; to: number | null } | null;
};

export type MenuIndex = {
  menuKey: string;
  kind: 'MERGED' | 'BRANCH';
  lang: { default: Lang; l2: string | null };
  place: Place;
  identity: { primary: string | null; accent: string | null };
  display: { showLimited: boolean; averagePrice: boolean };
  ordering: { mode: string; number: string | null };
  /** Published currency text; null = Appendix A default (`ج.م`, `EGP` in l2). See i18n.currencyLabel. */
  currency: string | null;
  businessType: BusinessType;
  theme: Theme;
  branches: Branch[];
  types: MenuType[];
  categories: Category[];
  extras: Extra[];
  offers: Offer[];
  /** itemId → normalized "ar l2" search key. */
  search: Record<string, string>;
  /** itemId → shard hash (X1 S-3); null = locate by loading category shards. */
  itemShard: Record<string, string> | null;
  /** «الأكثر طلبًا» picks (index `top`, additive); null = feature off. */
  top: TopPicks | null;
};

/**
 * One global «الأكثر طلبًا» card: a first-paint copy of the shard item (the
 * shard item at `item_shard[id]` stays authoritative once loaded).
 */
export type TopCard = {
  id: string;
  /** Category whose shards hold the item. */
  cat: string;
  name: Text;
  price: number | null;
  img: Img | null;
  hasVariants: boolean;
  branches: string[] | null;
  windows: TimeWindow[] | null;
};

/** Index `top`: the ordered global strip and one pick per category (categoryId → itemId). */
export type TopPicks = { items: TopCard[]; byCat: Record<string, string> };

export type ServiceState = 'ACTIVE' | 'GRACE' | 'STOPPED';

export type Pointer =
  | {
      kind: 'live';
      menuKey: string;
      version: number | null;
      publishedAt: string | null;
      index: string;
      lang: { default: Lang; l2: string | null };
      branches: string[];
      service: { state: ServiceState; validUntil: number | null };
      draft: boolean;
      /** First-paint template hint (X5 mirror); null = wait for the index. */
      themeId: string | null;
    }
  | { kind: 'alias'; redirect: string }
  | { kind: 'stopped'; menuKey: string | null };

export type HostMap = { hostname: string; slug: string; menuKey: string };

export type Shard = { cat: string; part: number; items: Item[] };

export type Availability = { seq: number; items: Record<string, 'U' | 'L'>; variants: Record<string, 'U' | 'L'> };
