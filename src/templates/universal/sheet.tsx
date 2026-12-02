'use client';
/**
 * Detail sheet (design L1962–1974, L5005–5039): media, badges, name,
 * description, price, linked offer, variants, extras, note, quantity and the
 * add button with priceRoll.
 * - Photo framed 1:1 and never cropped (pitfalls "Never crop 1:1 item
 *   photos"); a photo-less item shows its mosaic in the design's 16/10 frame
 *   (generated art, not a product image).
 * - Variants (owner D2): neutral group label «اختر النوع» and the full
 *   absolute price on each option (struck list price under an offer);
 *   unavailable variants disabled, the first available one preselected.
 * - Extras: no maximum in the catalog, the rule chip says «اختياري».
 * - Note: client-only, goes into the WhatsApp text (G-27, I-8).
 * - Phones: bottom sheet; from 768px a centered dialog, photo beside the
 *   text when wide (shared ui/sheet hooks, opt-in by class).
 */
import { useMemo, useState } from 'react';
import { availabilityOf, availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { activeOffers, extraPrice, extrasOf, lineUnit, unitPrice } from '@/src/core/pricing';
import type { Img, Item } from '@/src/core/types';
import { firstOrderableVariant, hasAnyPhoto, resolveVariantView, visibleVariants, type VariantView } from '@/src/core/variant';
import { Icon } from '@/src/ui/icon';
import { OptionGroup, type Option } from '@/src/ui/options';
import { Roll } from '@/src/ui/price';
import { Sheet } from '@/src/ui/sheet';
import { Stepper } from '@/src/ui/stepper';
import { toast } from '@/src/ui/toast';
import { SwapMedia } from '@/src/ui/variant-media';
import { Mosaic } from './art';
import { ut } from './dict';
import { Badges, Price } from './items';
import { UIcon, type Kit } from './kit';

const NOTE_MAX = 140;

function offerLine(kit: Kit, item: Item, price: VariantView['price'], variantId: string | null): string | null {
  const offers = activeOffers(kit.menu);
  const card =
    (price?.offer && offers.find((o) => o.id === price.offer)) ||
    offers.find(
      (o) =>
        o.combo?.items.some((l) => l.item === item.id && (!l.variant || l.variant === variantId)) ||
        (o.gift?.trigger.item === item.id && (!o.gift.trigger.variant || o.gift.trigger.variant === variantId)) ||
        (o.gift?.reward.item === item.id && (!o.gift.reward.variant || o.gift.reward.variant === variantId)) ||
        (o.discount && !o.discount.all && o.discount.item === item.id && (!o.discount.variant || o.discount.variant === variantId)),
    );
  return card ? kit.text(card.title) : null;
}

function DetailMedia({ kit, item, img, reservePhoto }: { kit: Kit; item: Item; img: Img | null; reservePhoto: boolean }) {
  return (
    <div className={`uv-detail__media${img || reservePhoto ? ' is-photo' : ''}`}>
      <SwapMedia img={img} fallback={<Mosaic seed={kit.seed(item.id)} cols={8} rows={5} />} />
    </div>
  );
}

function Body({ kit, item, top, gift, onAdded, onShare }: { kit: Kit; item: Item; top: boolean; gift: boolean; onAdded: (from: Element | null, img: string | null) => void; onShare: () => void }) {
  const { menu, d, num, money } = kit;
  const itemOff = !availabilityView(menu, item).orderable;
  const variants = useMemo(() => visibleVariants(item), [item]);
  const firstOk = useMemo(() => firstOrderableVariant(menu, item), [menu, item]);
  const [variantId, setVariantId] = useState<string | null>(firstOk?.id ?? null);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const step = item.frac ? 0.25 : 1;
  const [qty, setQty] = useState(item.frac ? 0.5 : 1);
  const extras = useMemo(() => extrasOf(menu, item), [menu, item]);
  const selectedVariant = variants.find((v) => v.id === variantId) ?? null;
  const resolved = resolveVariantView(menu, item, selectedVariant);
  const off = !resolved.canAdd;
  const reservePhoto = useMemo(() => hasAnyPhoto(item), [item]);
  const unit = lineUnit(menu, { itemId: item.id, variantId: resolved.variant?.id ?? null, extraIds, qty });
  const total = unit !== null ? money(Math.round(unit * qty * 100) / 100) : null;
  const desc = kit.text(resolved.desc);
  const allergens = kit.text(resolved.allergens);
  const offer = offerLine(kit, item, resolved.price, resolved.variant?.id ?? null);

  const variantOptions: Option[] = variants.map((v) => {
    const p = unitPrice(menu, item, v.id);
    const out = availabilityOf(menu, item, v.id) === 'U';
    return {
      id: v.id,
      label: kit.text(v.name),
      disabled: itemOff || out,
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
    return { id: x.id, label: kit.text(x.name), disabled: off, price: p !== null && p > 0 ? `+ ${money(p)}` : undefined };
  });
  const submit = (btn: Element) => {
    if (off) return;
    const clean = note.trim().slice(0, NOTE_MAX);
    if (add({ itemId: item.id, variantId: resolved.variant?.id, extraIds, qty, note: clean || undefined })) {
      const img = btn.closest('.uv-sheet')?.querySelector('.uv-detail__media img:not([data-prev])') ?? null;
      onAdded(img ?? btn.closest('.uv-sheet')?.querySelector('.uv-detail__media') ?? null, img ? (resolved.img?.t ?? null) : null);
    }
  };
  return (
    <>
      <div className="sheet__scroll uv-detail">
        <DetailMedia kit={kit} item={item} img={resolved.img} reservePhoto={reservePhoto} />
        <div className="uv-detail__body">
          <div className="uv-detail__badges">
            <Badges kit={kit} item={item} top={top} gift={gift} tags={resolved.tags} avail={resolved.avail} discount={resolved.discount} />
          </div>
          <h2 className="uv-detail__title">{kit.text(item.name)}</h2>
          {desc ? <p className="uv-detail__desc">{desc}</p> : null}
          {allergens ? <p className="uv-detail__desc">{ut(d, 'allergens', { a: allergens })}</p> : null}
          {resolved.price ? (
            <div>
              <Price kit={kit} item={item} price={resolved.price} />
            </div>
          ) : null}
          {offer ? (
            <div className="uv-offerbox">
              <UIcon id="u-tag" />
              {offer}
            </div>
          ) : null}
          {variants.length ? <OptionGroup name={`uv-v-${item.id}`} title={d.chooseType} rule={d.required} required options={variantOptions} value={resolved.variant ? [resolved.variant.id] : []} onChange={(v) => setVariantId(v[0] ?? null)} /> : null}
          {extras.length ? <OptionGroup name={`uv-x-${item.id}`} title={d.addons} rule={d.optional} multiple options={extraOptions} value={extraIds} onChange={setExtraIds} /> : null}
          {off ? null : <textarea className="uv-note" rows={2} maxLength={NOTE_MAX} placeholder={d.notePh} aria-label={kit.core.note} value={note} onChange={(e) => setNote(e.target.value)} />}
        </div>
        <div className="uv-detail__foot">
          {off ? null : <Stepper value={qty} display={num(qty)} min={step} max={20} step={step} label={d.qty} minusLabel={d.less} plusLabel={d.more} onChange={(n) => setQty(Math.max(step, n))} />}
          <button type="button" className="uv-btn uv-btn--ink uv-detail__add" disabled={off} onClick={(e) => submit(e.currentTarget)}>
            {off ? (
              d.unavailable
            ) : (
              <>
                <span>{d.addToOrder}</span>
                {total ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <Roll text={total} />
                  </>
                ) : null}
              </>
            )}
          </button>
        </div>
      </div>
      <button type="button" className="uv-detail__share" aria-label={d.share} onClick={onShare}>
        <Icon id="i-share" />
      </button>
    </>
  );
}

export function DetailSheet({ kit, item, tops, gifts, onClose, onAdded, shareUrl }: { kit: Kit; item: Item | null; tops: Set<string>; gifts: Set<string>; onClose: () => void; onAdded: (from: Element | null, img: string | null, item: Item) => void; shareUrl: () => string }) {
  const [shown, setShown] = useState<Item | null>(item);
  if (item && item !== shown) setShown(item);
  const share = async () => {
    if (!shown) return;
    const url = shareUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: kit.text(shown.name), url });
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
    <Sheet open={!!item} onClose={onClose} label={shown ? kit.text(shown.name) : ''} className="uv-sheet uv-sheet--detail" closeLabel={kit.d.close}>
      {shown ? <Body key={shown.id} kit={kit} item={shown} top={tops.has(shown.id)} gift={gifts.has(shown.id)} onAdded={(f, i) => onAdded(f, i, shown)} onShare={() => void share()} /> : null}
    </Sheet>
  );
}
