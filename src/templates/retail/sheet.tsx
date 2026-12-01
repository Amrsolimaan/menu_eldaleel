'use client';
/**
 * retail ProductSheet (design L1072–1122, JS L3450–3515): the kraft box lid
 * that opens in 3D over the product (lid only; the product stays 2D, §7.7),
 * tags, name, price, description, allergens (owner D24), the linked offer,
 * then the choices:
 * - variants as the design's shelf radios with the full price on each option,
 *   neutral label «اختار النوع» (owner D14; no racks / size chips / colours);
 *   unavailable variants disabled, the first available one preselected;
 * - weight (`frac`): the design's chips ٠٫٢٥ / ٠٫٥ / ١ / ٢ كيلو and «/ كيلو»
 *   (owner D9: the POS sells fractional items by the kilo), stepper 0.25;
 * - extras as «خدمات إضافية», optional (no maximum in the catalog, D-10).
 * Prices (pitfall 27): the selected variant's price, never the parent's.
 * The photo is framed 1:1 and never cropped (pitfall 18).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { availabilityOf, availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { tagInfo } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { activeOffers, displayPrice, extraPrice, extrasOf, lineUnit, round2, unitPrice } from '@/src/core/pricing';
import type { Item } from '@/src/core/types';
import { OptionGroup, type Option } from '@/src/ui/options';
import { Roll } from '@/src/ui/price';
import { Sheet } from '@/src/ui/sheet';
import { Stepper } from '@/src/ui/stepper';
import { lidOpen } from './anim';
import { Starburst } from './art';
import { rt } from './dict';
import { ProductMedia } from './items';
import { RIcon, burstOf, placeName, qtyText, type AddedInfo, type Kit } from './kit';

const WEIGHTS = [0.25, 0.5, 1, 2];

/** The offer card linked to this item (its price offer, else a gift / combo / discount naming it). */
function offerLine(kit: Kit, item: Item, variantId: string | null): string | null {
  const p = variantId ? unitPrice(kit.menu, item, variantId) : displayPrice(kit.menu, item);
  const offers = activeOffers(kit.menu);
  const card =
    (p?.offer && offers.find((o) => o.id === p.offer)) ||
    offers.find((o) => o.combo?.items.some((l) => l.item === item.id) || o.gift?.trigger.item === item.id || o.gift?.reward.item === item.id || (o.discount && !o.discount.all && o.discount.item === item.id));
  if (!card) return null;
  const sub = kit.text(card.sub);
  return sub ? `${kit.text(card.title)} — ${sub}` : kit.text(card.title);
}

function Body({ kit, item, aisle, onAdded }: { kit: Kit; item: Item; aisle: string | null; onAdded: (info: AddedInfo) => void }) {
  const { menu, d, num, money } = kit;
  const view = availabilityView(menu, item);
  const out = !view.orderable;
  const firstOk = item.variants.find((v) => availabilityOf(menu, item, v.id) !== 'U') ?? null;
  const [variantId, setVariantId] = useState<string | null>(firstOk?.id ?? null);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const step = item.frac ? 0.25 : 1;
  const max = item.frac ? 10 : 20;
  const [qty, setQty] = useState(1);
  const [lid] = useState(() => readMotionTier() === 'full');
  const lidRef = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  useEffect(() => lidOpen(lidRef.current), []);
  const extras = useMemo(() => extrasOf(menu, item), [menu, item]);
  const burst = out ? null : burstOf(kit, item);
  // price line (design priceLine L3458): the selected variant, else the item; struck list price under an offer
  const p = item.variants.length ? (variantId ? unitPrice(menu, item, variantId) : displayPrice(menu, item)) : displayPrice(menu, item);
  const unit = lineUnit(menu, { itemId: item.id, variantId, extraIds, qty });
  const total = unit !== null ? money(round2(unit * qty)) : null;
  const desc = kit.text(item.desc);
  const allergens = kit.text(item.allergens);
  const offer = offerLine(kit, item, variantId);
  const sizeOk = !item.variants.length || (variantId !== null && availabilityOf(menu, item, variantId) !== 'U');
  const tags = item.tags.map((t) => tagInfo(t, kit.core, menu.lang)).filter((t) => t.key !== 'limited' && t.key !== 'new');
  const isNew = item.tags.some((t) => tagInfo(t, kit.core, menu.lang).key === 'new');

  const variantOptions: Option[] = item.variants.map((v) => {
    const vp = unitPrice(menu, item, v.id);
    return {
      id: v.id,
      label: kit.text(v.name),
      disabled: out || availabilityOf(menu, item, v.id) === 'U',
      price: vp ? (
        <>
          {vp.was !== null ? <s className="opt__was">{num(vp.was)}</s> : null}
          {money(vp.now)}
        </>
      ) : undefined,
    };
  });
  const extraOptions: Option[] = extras.map((x) => {
    const xp = extraPrice(menu, x.id);
    return { id: x.id, label: kit.text(x.name), disabled: out, price: xp !== null && xp > 0 ? `+ ${money(xp)}` : undefined };
  });
  const submit = () => {
    if (out || !sizeOk) return;
    if (add({ itemId: item.id, variantId: variantId ?? undefined, extraIds, qty })) {
      onAdded({ from: media.current?.querySelector('img, .rt-pack') ?? null, item, qty, unit });
    }
  };
  return (
    <div className="sheet__scroll rt-sheet__scroll">
      <div className="rt-sheet__media" ref={media}>
        <ProductMedia kit={kit} item={item} full />
        {burst ? <Starburst face={burst} /> : null}
        {out && view.badge === 'U' ? <span className="rt-sticker" aria-hidden="true">{d.sticker}</span> : null}
        {lid ? (
          <div className="rt-lid" ref={lidRef} aria-hidden="true">
            <span className="rt-lid__tag">{placeName(menu)}</span>
          </div>
        ) : null}
      </div>
      <div className="rt-sheet__body">
        <div className="rt-tags">
          {view.badge === 'L' ? (
            <span className="rt-tag rt-tag--low">
              <i className="rt-pulse" />
              {d.lastPieces}
            </span>
          ) : null}
          {isNew ? <span className="rt-tag rt-tag--new">{d.newTag}</span> : null}
          {aisle ? <span className="rt-tag">{aisle}</span> : null}
          {tags.map((t) => (
            <span key={t.label} className="rt-tag">
              {t.label}
            </span>
          ))}
        </div>
        <h2 className="rt-sheet__title">{kit.text(item.name)}</h2>
        {p ? (
          <div className={`rt-sheet__price${p.was !== null ? ' is-promo' : ''}`}>
            <b>{money(p.now)}</b>
            {item.frac ? <small>{d.perKg}</small> : null}
            {p.was !== null ? <s>{money(p.was)}</s> : null}
          </div>
        ) : null}
        {desc ? <p className="rt-sheet__desc">{desc}</p> : null}
        {allergens ? <p className="rt-sheet__desc">{rt(d, 'allergens', { a: allergens })}</p> : null}
        {offer ? (
          <div className="rt-sheet__deal">
            <RIcon id="r-tag" />
            {offer}
          </div>
        ) : null}
        {item.variants.length ? <OptionGroup name={`rt-v-${item.id}`} title={d.chooseType} rule={d.required} required options={variantOptions} value={variantId ? [variantId] : []} onChange={(v) => setVariantId(v[0] ?? null)} /> : null}
        {item.frac ? (
          <fieldset className="rt-group">
            <legend className="rt-group__head">
              <span className="rt-group__title">{d.weight}</span>
              <span className="rt-group__hint">{d.weightHint}</span>
            </legend>
            <div className="rt-wchips">
              {WEIGHTS.map((q) => (
                <button key={q} type="button" className="rt-wchip" aria-pressed={q === qty} disabled={out} onClick={() => setQty(q)}>
                  {`${num(q)} ${d.kg}`}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}
        {extras.length ? <OptionGroup name={`rt-x-${item.id}`} title={d.services} rule={d.optional} multiple options={extraOptions} value={extraIds} onChange={setExtraIds} /> : null}
      </div>
      <div className="rt-sheet__cta">
        {out ? null : <Stepper value={qty} display={qtyText(kit, item, qty)} min={step} max={max} step={step} label={item.frac ? d.weight : d.qty} minusLabel={d.less} plusLabel={d.more} onChange={(n) => setQty(Math.max(step, round2(n)))} />}
        <button type="button" className="btn btn--primary btn--grow" disabled={out || !sizeOk} onClick={submit}>
          {out ? (
            d.unavailable
          ) : (
            <>
              <span>{d.addToCart}</span>
              {total ? (
                <>
                  <span className="rt-dot" aria-hidden="true">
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
  );
}

export function ProductSheet({ kit, item, onClose, onAdded }: { kit: Kit; item: Item | null; onClose: () => void; onAdded: (info: AddedInfo) => void }) {
  const [shown, setShown] = useState<Item | null>(item);
  if (item && item !== shown) setShown(item);
  const cat = shown ? kit.menu.index.categories.find((c) => c.id === shown.cat) : null;
  const aisle = cat ? `${kit.d.aisleWord} ${kit.num(kit.aisle(cat.id))} · ${kit.text(cat.name)}` : null;
  return (
    <Sheet open={!!item} onClose={onClose} label={shown ? kit.text(shown.name) : ''} className="rt-sheet rt-sheet--product" closeLabel={kit.d.close}>
      {shown ? <Body key={shown.id} kit={kit} item={shown} aisle={aisle} onAdded={onAdded} /> : null}
    </Sheet>
  );
}
