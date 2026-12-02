/**
 * Shared per-variant detail-view resolver (outside the 17 phases;
 * plan_variant_settings.md V5/V6). Used by restaurant, universal and retail —
 * no per-template copies.
 *
 * Rules:
 * 1. Visible variants only (`visible !== false`). If none visible, the item
 *    behaves as a plain item. One visible variant keeps Pitfall 27 pricing
 *    while applying its own image/description/tags/allergens/hide-flags.
 * 2. Selected variant overrides image, description, tags, allergens, price
 *    (offer_tl first, then menu price; never the dead parent price) and
 *    availability/hide-flags; absent fields fall back to the parent item.
 * 3. Lists/cards, top picks and OG tags stay on item-level image/tags and
 *    `displayPrice` (not this resolver).
 */
import { availabilityOf, availabilityView } from './availability';
import { discountBadgeForPrice, displayPrice, unitPrice, type Price } from './pricing';
import type { MenuData } from './store';
import type { Avail, Img, Item, Text, Variant } from './types';

export type VariantView = {
  /** Selected visible variant, or null when no selectable variant is active. */
  variant: Variant | null;
  /** Detail image: variant.img else item.img; null when hidden or absent. */
  img: Img | null;
  /** Detail description: variant.desc else item.desc; null when hidden or absent. */
  desc: Text | null;
  /** Detail tags: variant.tags when non-empty, else item.tags. */
  tags: string[];
  /** Detail allergens: variant.allergens else item.allergens. */
  allergens: Text | null;
  /** Detail price: selected variant's price (`from: false`), or `displayPrice` when none is selectable. */
  price: (Price & { from?: boolean }) | null;
  /** Active discount badge for `price` (only while orderable and discounted). */
  discount: { kind: 'PERCENT' | 'FIXED'; value: number } | null;
  /** Resolved availability for the active selection (honours item and variant `hideBadge`). */
  avail: { state: Avail; badge: 'L' | 'U' | null; orderable: boolean };
  /** True when the current selection (or plain item) can be added to the cart. */
  canAdd: boolean;
};

/** Visible variants of an item (variants with `visible: false` omitted). */
export function visibleVariants(item: Item): Variant[] {
  return item.variants.filter((v) => v.visible !== false);
}

/** First visible variant that is currently orderable (not `U`), else null. */
export function firstOrderableVariant(menu: MenuData, item: Item): Variant | null {
  return visibleVariants(item).find((v) => availabilityOf(menu, item, v.id) !== 'U') ?? null;
}

/**
 * Whether any visible selection of this item can display a photo. Detail sheets
 * use this to reserve a fixed 1:1 media box across variant swaps (CLS = 0).
 */
export function hasAnyPhoto(item: Item): boolean {
  const vars = visibleVariants(item);
  if (vars.length) return vars.some((v) => !v.hideImg && !!(v.img ?? item.img));
  return !!item.img;
}

/** Resolves the detail-view fields for an item and its currently selected variant. */
export function resolveVariantView(
  menu: MenuData,
  item: Item,
  variant: Variant | null = null,
  now = Date.now(),
): VariantView {
  const vars = visibleVariants(item);
  const v = variant && variant.visible !== false && vars.some((x) => x.id === variant.id) ? variant : null;
  let avail = availabilityView(menu, item, v?.id ?? null);
  if (!v && vars.length && vars.every((x) => availabilityOf(menu, item, x.id) === 'U')) {
    const hideAll = item.hideBadge || vars.every((x) => x.hideBadge);
    avail = { state: 'U', badge: hideAll ? null : 'U', orderable: false };
  }
  const canAdd = vars.length ? !!v && avail.orderable : avail.orderable;

  let img: Img | null;
  let desc: Text | null;
  let tags: string[];
  let allergens: Text | null;
  let price: (Price & { from?: boolean }) | null;

  if (v) {
    img = v.hideImg ? null : (v.img ?? item.img);
    desc = v.hideDesc ? null : (v.desc ?? item.desc);
    tags = v.tags.length ? v.tags : item.tags;
    allergens = v.allergens ?? item.allergens;
    const vp = unitPrice(menu, item, v.id, now);
    price = vp ? { ...vp, from: false } : null;
  } else {
    img = item.img;
    desc = item.desc;
    tags = item.tags;
    allergens = item.allergens;
    price = displayPrice(menu, item, now);
  }

  const discount = avail.orderable && price ? discountBadgeForPrice(menu, price) : null;
  return { variant: v, img, desc, tags, allergens, price, discount, avail, canAdd };
}
