'use client';
/**
 * ItemSheet (design L491–503, L2621–2669): photo flap, name, tags,
 * description, price, linked offer line, sizes (variants), extras, quantity
 * and the add button with priceRoll.
 * - The photo flap unfolds in 2D (V-1 / I-1: clip-path + brightness instead
 *   of the design's rotateX; products are never 3D). No photo → the art flap
 *   with the category doodle (same 2D reveal).
 * - Sizes come from `variants` (single axis): the contract has no group label,
 *   so the group uses the design's own «الحجم». Unavailable sizes are
 *   disabled; the first available one is preselected.
 * - Extras have no maximum in the catalog: the rule chip shows «اختياري» only.
 * - Allergens are published (`allergens`), so they show under the
 *   description (not in the design: diner safety, listed as a deviation).
 * - The sheet follows the item URL `/item/<id>` (shell); the share button
 *   uses the Web Share API, else copies the link.
 * - From 768px the sheet is a centered dialog (`.sheet--item`, restaurant.css):
 *   photo beside the text when the dialog is wide enough; phones keep the
 *   bottom sheet.
 * Prices: core/pricing only (display); the line goes to core/cart.
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { availabilityOf, availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { t } from '@/src/core/i18n';
import { activeOffers, displayPrice, extraPrice, extrasOf, lineUnit, unitPrice } from '@/src/core/pricing';
import type { Item } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { OptionGroup, type Option } from '@/src/ui/options';
import { PriceTag, Roll } from '@/src/ui/price';
import { Sheet } from '@/src/ui/sheet';
import { Stepper } from '@/src/ui/stepper';
import { toast } from '@/src/ui/toast';
import { unfoldFlap } from './anim';
import { rt } from './dict';
import { ItemTags, PlateArt } from './items';
import { RIcon, doodleOf, type Kit } from './kit';

/** Title of an active offer that names this item (its current discount card first). */
function offerLine(kit: Kit, item: Item): string | null {
  const p = displayPrice(kit.menu, item);
  const offers = activeOffers(kit.menu);
  const card =
    (p?.offer && offers.find((o) => o.id === p.offer)) ||
    offers.find(
      (o) =>
        o.combo?.items.some((l) => l.item === item.id) ||
        o.gift?.trigger.item === item.id ||
        o.gift?.reward.item === item.id ||
        (o.discount && !o.discount.all && o.discount.item === item.id),
    );
  return card ? kit.text(card.title) : null;
}

/** Keep `-t.jpg` on Save-Data or 2g/slow-2g connections (plan §2.14). */
function constrainedNetwork(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || c.effectiveType === 'slow-2g' || c.effectiveType === '2g');
}

function Flap({ kit, item, catIndex }: { kit: Kit; item: Item; catIndex: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => unfoldFlap(ref.current), []);
  if (item.img && !failed) {
    const small = constrainedNetwork();
    const src = small ? item.img.t : item.img.f;
    const dim = small ? 480 : 1080;
    return (
      <div className="flap" ref={ref}>
        <img src={src} alt="" width={dim} height={dim} decoding="async" onError={() => setFailed(true)} />
        <i className="flap__crease" />
      </div>
    );
  }
  const cat = kit.menu.index.categories.find((c) => c.id === item.cat);
  const doodle = doodleOf(cat?.icon ?? null);
  return (
    <div className="flap flap--art" ref={ref}>
      {doodle ? <RIcon id={doodle} /> : <PlateArt index={catIndex} />}
      <i className="flap__crease" />
    </div>
  );
}

function ItemBody({ kit, item, catIndex, onAdded, onShare }: { kit: Kit; item: Item; catIndex: number; onAdded: (from: Element | null, img: string | null) => void; onShare: () => void }) {
  const { menu, d, num, money } = kit;
  const view = availabilityView(menu, item);
  const unavailable = !view.orderable;
  const variants = item.variants;
  const firstOk = variants.find((v) => availabilityOf(menu, item, v.id) !== 'U') ?? null;
  const [variantId, setVariantId] = useState<string | null>(firstOk?.id ?? null);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const step = item.frac ? 0.25 : 1;
  const [qty, setQty] = useState(item.frac ? 0.5 : 1);
  const extras = useMemo(() => extrasOf(menu, item), [menu, item]);
  const price = displayPrice(menu, item);
  const unit = lineUnit(menu, { itemId: item.id, variantId, extraIds, qty });
  const total = unit !== null ? money(Math.round(unit * qty * 100) / 100) : null;
  const desc = kit.text(item.desc);
  const allergens = kit.text(item.allergens);
  const offer = offerLine(kit, item);
  const sizeOk = !variants.length || (variantId !== null && availabilityOf(menu, item, variantId) !== 'U');
  const flap = useRef<HTMLDivElement>(null);

  const variantOptions: Option[] = variants.map((v) => {
    const p = unitPrice(menu, item, v.id);
    return {
      id: v.id,
      label: kit.text(v.name),
      disabled: unavailable || availabilityOf(menu, item, v.id) === 'U',
      price: p ? (
        <>
          {p.was !== null ? <s className="opt__was">{num(p.was)}</s> : null}
          {money(p.now)}
        </>
      ) : undefined,
    };
  });
  const extraOptions: Option[] = extras.map((x) => {
    const p = extraPrice(menu, x.id);
    return { id: x.id, label: kit.text(x.name), disabled: unavailable, price: p !== null && p > 0 ? `+ ${money(p)}` : undefined };
  });

  const submit = () => {
    if (unavailable || !sizeOk) return;
    if (add({ itemId: item.id, variantId: variantId ?? undefined, extraIds, qty })) {
      const img = flap.current?.querySelector('img') ?? null;
      onAdded(img, img ? (item.img?.t ?? null) : null);
    }
  };

  return (
    <>
      <div className="sheet__scroll">
        <div ref={flap}>
          <Flap kit={kit} item={item} catIndex={catIndex} />
        </div>
        <div className="sheet__body">
          <h2 className="sheet__title">{kit.text(item.name)}</h2>
          <div className="sheet__tags">
            <ItemTags kit={kit} item={item} inOffer={false} />
          </div>
          {desc ? <p className="sheet__desc">{desc}</p> : null}
          {allergens ? <p className="sheet__allergens">{rt(d, 'allergens', { a: allergens })}</p> : null}
          {price ? (
            <div>
              <PriceTag menu={menu} price={price} />
            </div>
          ) : null}
          {offer ? (
            <div className="sheet__offer">
              <RIcon id="d-tag" />
              {offer}
            </div>
          ) : null}
          {variants.length ? (
            <OptionGroup name={`v-${item.id}`} title={d.size} rule={d.required} required options={variantOptions} value={variantId ? [variantId] : []} onChange={(v) => setVariantId(v[0] ?? null)} />
          ) : null}
          {extras.length ? <OptionGroup name={`x-${item.id}`} title={d.addons} rule={d.optional} multiple options={extraOptions} value={extraIds} onChange={setExtraIds} /> : null}
        </div>
        <div className="sheet__cta">
          {!unavailable ? (
            <Stepper
              value={qty}
              display={num(qty)}
              min={step}
              max={20}
              step={step}
              label={d.qty}
              minusLabel={d.less}
              plusLabel={d.more}
              onChange={(n) => setQty(Math.max(step, n))}
            />
          ) : null}
          <button type="button" className="btn btn--primary btn--grow" disabled={unavailable || !sizeOk} onClick={submit}>
            {unavailable ? (
              d.unavailableNow
            ) : (
              <>
                <span>{d.addToPicks}</span>
                {total ? (
                  <>
                    <span className="sheet__dot" aria-hidden="true">
                      ·
                    </span>
                    <Roll text={total} />
                  </>
                ) : null}
              </>
            )}
          </button>
        </div>
      </div>
      <button type="button" className="icon-btn sheet__share" aria-label={d.share} onClick={onShare}>
        <Icon id="i-share" />
      </button>
    </>
  );
}

export function ItemSheet({
  kit,
  item,
  catIndex,
  onClose,
  onAdded,
  shareUrl,
}: {
  kit: Kit;
  /** null = closed. */
  item: Item | null;
  catIndex: number;
  onClose: () => void;
  onAdded: (from: Element | null, img: string | null) => void;
  shareUrl: () => string;
}) {
  // keep the last item while the sheet folds away
  const [shown, setShown] = useState<Item | null>(item);
  if (item && item !== shown) setShown(item);
  const share = async () => {
    if (!shown) return;
    const url = shareUrl();
    const title = kit.text(shown.name);
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return;
    }
    navigator.clipboard?.writeText(url).then(
      () => toast(kit.d.linkCopied),
      () => {},
    );
  };
  return (
    <Sheet open={!!item} onClose={onClose} label={shown ? kit.text(shown.name) : ''} className="sheet--item" closeLabel={kit.d.close}>
      {shown ? <ItemBody key={shown.id} kit={kit} item={shown} catIndex={catIndex} onAdded={onAdded} onShare={() => void share()} /> : null}
    </Sheet>
  );
}

/** Line text of a cart line's options (variant, extras, note), shared by the picks sheet and the waiter view. */
export function lineOptions(kit: Kit, l: { itemId: string; variantId?: string; extraIds: string[]; note?: string }): string {
  const it = kit.menu.items[l.itemId];
  const v = it?.variants.find((x) => x.id === l.variantId);
  const ex = l.extraIds.map((id) => kit.text(kit.menu.index.extras.find((e) => e.id === id)?.name)).filter(Boolean);
  const parts = [v ? kit.text(v.name) : null, ...ex].filter(Boolean) as string[];
  const sep = kit.menu.lang === 'ar' ? '، ' : ', ';
  return [parts.join(sep), l.note ? `${t(kit.core, 'note')}: ${l.note}` : null].filter(Boolean).join(' · ');
}
