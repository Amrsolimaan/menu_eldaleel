'use client';
/**
 * boutique FittingMirror (design.html L1526–1572, JS L4276–4334):
 * - Full-screen dialog on wall texture with focus trap, inert background,
 *   Escape close, restore focus (I-7), mirrorRise (M13), mirrorSheen (M14),
 *   mirrorClose (M15). Never calls imperative `.remove()` on React-owned nodes
 *   (pitfall 30).
 * - Arched brass mirror (3:4.3) housing a fixed 1:1 `.lx-mirror__stage` with
 *   shared `SwapMedia` (src/ui/variant-media.tsx): 1:1 photo stays uncropped
 *   (D8, pitfall 18) with 0 CLS across variant image swaps & hide_img toggles.
 * - Real per-variant data through `resolveVariantView` (src/core/variant.ts):
 *   variant img, desc, tags, allergens, price, hideImg, hideDesc, hideBadge,
 *   visible, sold-out.
 * - 3-tier colour & size UI (Decision 3):
 *     1. Real `variant.color` (#RRGGBB) → fabric swatches grouped by colour,
 *        then sizes for the active colour.
 *     2. Else bilingual colour inference from variant names → fabric swatches
 *        (CSS tokens `--lx-sw-*`), then sizes.
 *     3. Else size picker only (`TapeMeasure` when every label fits 90px, else
 *        wrapping `.lx-size` chips per D9).
 * - Extras rendered via shared `OptionGroup` («الإضافات», D19).
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { availabilityOf, availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { tagInfo } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { activeOffers, extraPrice, extrasOf, lineUnit, unitPrice } from '@/src/core/pricing';
import type { Item } from '@/src/core/types';
import { resolveVariantView, visibleVariants, type VariantView } from '@/src/core/variant';
import { Icon } from '@/src/ui/icon';
import { OptionGroup, type Option } from '@/src/ui/options';
import { Roll } from '@/src/ui/price';
import { SwapMedia } from '@/src/ui/variant-media';
import { mirrorClose, mirrorRise, mirrorSheen } from './anim';
import { GarmentArt, ObjectArt } from './art';
import { bt } from './dict';
import {
  LxIcon,
  fitsTape,
  resolveVariantColors,
  type AddedInfo,
  type ColorGroup,
  type Kit,
  type SizeChoice,
} from './kit';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function setInert(on: boolean) {
  document.querySelectorAll<HTMLElement>('[data-app-root]').forEach((el) => {
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  });
  document.body.classList.toggle('is-locked', on);
}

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
  if (!card) return null;
  const sub = kit.text(card.sub);
  return sub ? `${kit.text(card.title)} — ${sub}` : kit.text(card.title);
}

/** Pick initial colour group & variant id (D9: single available variant is preselected; offer target preselected). */
function initialSelection(
  kit: Kit,
  item: Item,
  initialVariantId: string | null,
): { colorKey: string | null; variantId: string | null } {
  const vars = visibleVariants(item);
  if (!vars.length) return { colorKey: null, variantId: null };
  const plan = resolveVariantColors(vars, kit.menu.lang);
  const isOk = (vid: string) => availabilityOf(kit.menu, item, vid) !== 'U';
  const orderable = vars.filter((v) => isOk(v.id));

  // 1. Explicit target variant from an offer card
  if (initialVariantId && vars.some((v) => v.id === initialVariantId && isOk(v.id))) {
    const grp = plan.mode !== 'none' ? plan.groups.find((g) => g.sizes.some((s) => s.variant.id === initialVariantId)) : null;
    return { colorKey: grp?.key ?? null, variantId: initialVariantId };
  }
  // 2. Exactly 1 visible variant (e.g. S12 mango) or 1 orderable variant (e.g. S10)
  if (vars.length === 1 || orderable.length === 1) {
    const picked = orderable[0] ?? vars[0];
    const grp = plan.mode !== 'none' ? plan.groups.find((g) => g.sizes.some((s) => s.variant.id === picked.id)) : null;
    return { colorKey: grp?.key ?? null, variantId: picked.id };
  }
  // 3. Multi-variant with colour swatches: start on the first colour with an available variant
  if (plan.mode !== 'none') {
    const firstGrp = plan.groups.find((g) => g.sizes.some((s) => isOk(s.variant.id))) ?? plan.groups[0];
    const grpOk = firstGrp.sizes.filter((s) => isOk(s.variant.id));
    return {
      colorKey: firstGrp.key,
      variantId: grpOk.length === 1 ? grpOk[0].variant.id : null,
    };
  }
  return { colorKey: null, variantId: null };
}

/** Yellow scrolling TapeMeasure (M16, D9, D25 radiogroup with arrow keys). */
function TapeMeasure({
  kit,
  item,
  itemOut,
  sizes,
  selectedId,
  pricesDiffer,
  onSelect,
}: {
  kit: Kit;
  item: Item;
  itemOut: boolean;
  sizes: SizeChoice[];
  selectedId: string | null;
  pricesDiffer: boolean;
  onSelect: (variantId: string | null, outLabel?: string) => void;
}) {
  const scRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmatic = useRef(false);
  const { menu, d, num } = kit;
  const [outReading, setOutReading] = useState<string | null>(null);

  const selectedChoice = sizes.find((s) => s.variant.id === selectedId) ?? null;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Scroll tape smoothly to a preselected variant if needed
  useEffect(() => {
    if (!selectedId || !scRef.current) return;
    const btn = scRef.current.querySelector<HTMLElement>(`[data-vid="${selectedId}"]`);
    if (btn) {
      programmatic.current = true;
      btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
      setTimeout(() => {
        programmatic.current = false;
      }, 120);
    }
  }, [selectedId]);

  const onScroll = () => {
    if (programmatic.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const sc = scRef.current;
      if (!sc) return;
      const r = sc.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      let best: HTMLElement | null = null;
      let bd = 1e9;
      sc.querySelectorAll<HTMLElement>('[data-vid]').forEach((el) => {
        const b = el.getBoundingClientRect();
        const dd = Math.abs(b.left + b.width / 2 - cx);
        if (dd < bd) {
          bd = dd;
          best = el;
        }
      });
      if (!best) return;
      const vid = (best as HTMLElement).dataset.vid;
      const choice = sizes.find((s) => s.variant.id === vid);
      if (!choice) return;
      const isOut = itemOut || availabilityOf(menu, item, choice.variant.id) === 'U';
      if (isOut) {
        setOutReading(`${choice.label} — ${d.sizeOut}`);
        onSelect(null, choice.label);
      } else {
        setOutReading(null);
        onSelect(choice.variant.id);
      }
    }, 90);
  };

  const tapSeg = (choice: SizeChoice, el: HTMLElement) => {
    const isOut = itemOut || availabilityOf(menu, item, choice.variant.id) === 'U';
    programmatic.current = true;
    el.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: readMotionTier() === 'none' ? 'instant' : 'smooth',
    });
    setTimeout(() => {
      programmatic.current = false;
    }, 350);
    if (isOut) {
      setOutReading(`${choice.label} — ${d.sizeOut}`);
      onSelect(null, choice.label);
    } else {
      setOutReading(null);
      onSelect(choice.variant.id);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const isRtl = document.documentElement.dir === 'rtl';
    const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key !== nextKey && e.key !== prevKey) return;
    e.preventDefault();
    const cur = sizes.findIndex((s) => s.variant.id === selectedId);
    const step = e.key === nextKey ? 1 : -1;
    for (let k = 1; k <= sizes.length; k++) {
      const idx = (cur + step * k + sizes.length) % sizes.length;
      const c = sizes[idx];
      if (!itemOut && availabilityOf(menu, item, c.variant.id) !== 'U') {
        const btn = scRef.current?.querySelector<HTMLElement>(`[data-vid="${c.variant.id}"]`);
        if (btn) {
          btn.focus();
          tapSeg(c, btn);
        }
        break;
      }
    }
  };

  const readText = selectedChoice
    ? bt(d, 'sizePicked', { s: selectedChoice.label })
    : (outReading ?? d.sizeHint);

  return (
    <div className="lx-fit__group" data-component="TapeMeasure" data-anim="tapeSnap">
      <h3>
        {d.size}
        <span>{d.sizeHint}</span>
      </h3>
      <div className="lx-tape">
        <div
          className="lx-tape__sc"
          ref={scRef}
          role="radiogroup"
          aria-label={d.size}
          onScroll={onScroll}
          onKeyDown={onKey}
        >
          <div className="lx-tape__seg lx-tape__seg--pad" aria-hidden="true" />
          {sizes.map((choice) => {
            const st = itemOut ? 'U' : availabilityOf(menu, item, choice.variant.id);
            const av = availabilityView(menu, item, choice.variant.id);
            const vp = unitPrice(menu, item, choice.variant.id);
            const isOut = st === 'U';
            const isLow = !isOut && av.badge === 'L';
            const checked = choice.variant.id === selectedId;
            const sub = isOut ? d.sizeOut : isLow ? d.sizeLow : pricesDiffer && vp ? num(vp.now) : '';
            return (
              <button
                key={choice.variant.id}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-disabled={isOut || undefined}
                aria-label={`${choice.label}${isOut ? ` — ${d.sizeOut}` : ''}`}
                data-vid={choice.variant.id}
                className={`lx-tape__seg${isOut ? ' is-out' : ''}${isLow ? ' is-low' : ''}${checked ? ' is-picked' : ''}${!isOut && vp?.was !== null && vp ? ' is-sale' : ''}`}
                onClick={(e) => tapSeg(choice, e.currentTarget)}
              >
                <small>{sub}</small>
                <b>{choice.label}</b>
              </button>
            );
          })}
          <div className="lx-tape__seg lx-tape__seg--pad" aria-hidden="true" />
        </div>
        <i className="lx-tape__cursor" aria-hidden="true" />
      </div>
      <div className="lx-tape__read" aria-live="polite">
        {readText}
      </div>
    </div>
  );
}

/** Retail-style size chips fallback when variant names do not fit a 90px tape segment (D9). */
function SizeChips({
  kit,
  item,
  itemOut,
  sizes,
  selectedId,
  pricesDiffer,
  onSelect,
}: {
  kit: Kit;
  item: Item;
  itemOut: boolean;
  sizes: SizeChoice[];
  selectedId: string | null;
  pricesDiffer: boolean;
  onSelect: (variantId: string) => void;
}) {
  const { menu, d, money, num } = kit;
  return (
    <div className="lx-fit__group" data-component="SizeChips">
      <h3>
        {d.size}
        <span>{d.sizeChipHint}</span>
      </h3>
      <div className="lx-sizes" role="radiogroup" aria-label={d.size}>
        {sizes.map((choice) => {
          const av = availabilityView(menu, item, choice.variant.id);
          const isOut = itemOut || !av.orderable;
          const isLow = !isOut && av.badge === 'L';
          const vp = unitPrice(menu, item, choice.variant.id);
          const checked = choice.variant.id === selectedId;
          return (
            <button
              key={choice.variant.id}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={isOut}
              className={`lx-size${isOut ? ' is-out' : ''}${isLow ? ' is-low' : ''}${checked ? ' is-picked' : ''}`}
              onClick={() => onSelect(choice.variant.id)}
            >
              <span className="lx-size__lbl">{choice.label}</span>
              {isOut ? (
                <small className="lx-size__sub">{d.sizeOut}</small>
              ) : (
                <>
                  {isLow ? <small className="lx-size__sub lx-size__sub--low">{d.sizeLow}</small> : null}
                  {vp && (pricesDiffer || vp.was !== null || sizes.length === 1) ? (
                    <small className={`lx-size__price${vp.was !== null ? ' is-sale' : ''}`}>
                      {vp.was !== null ? <s>{num(vp.was)}</s> : null}
                      {money(vp.now)}
                    </small>
                  ) : null}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FitBody({
  kit,
  item,
  initialVariantId,
  onClose,
  onBag,
  onAdded,
}: {
  kit: Kit;
  item: Item;
  initialVariantId: string | null;
  onClose: () => void;
  onBag: () => void;
  onAdded: (info: AddedInfo) => void;
}) {
  const { menu, d, money } = kit;
  const itemOut = !availabilityView(menu, item).orderable;
  const vars = useMemo(() => visibleVariants(item), [item]);
  const colorPlan = useMemo(() => resolveVariantColors(vars, menu.lang), [vars, menu.lang]);
  const init = useMemo(() => initialSelection(kit, item, initialVariantId), [kit, item, initialVariantId]);

  const [colorKey, setColorKey] = useState<string | null>(init.colorKey);
  const [variantId, setVariantId] = useState<string | null>(init.variantId);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const glassRef = useRef<HTMLDivElement>(null);

  const activeGroup: ColorGroup | null =
    colorPlan.mode !== 'none'
      ? (colorPlan.groups.find((g) => g.key === colorKey) ?? colorPlan.groups[0] ?? null)
      : null;

  const activeSizes: SizeChoice[] = useMemo(
    () => (activeGroup ? activeGroup.sizes : colorPlan.mode === 'none' ? colorPlan.sizes : []),
    [activeGroup, colorPlan],
  );

  const selectedVariant = vars.find((v) => v.id === variantId) ?? null;
  const resolved = resolveVariantView(menu, item, selectedVariant);
  const out = !resolved.canAdd;

  // Determine whether variant prices differ (so tape/chips show per-size price sub-lines)
  const pricesDiffer = useMemo(() => {
    const ps = activeSizes.map((s) => unitPrice(menu, item, s.variant.id)?.now).filter((x): x is number => x !== undefined);
    return ps.length > 1 && ps.some((x) => x !== ps[0]);
  }, [activeSizes, item, menu]);

  const extras = useMemo(() => extrasOf(menu, item), [menu, item]);
  const extraOptions: Option[] = extras.map((x) => {
    const xp = extraPrice(menu, x.id);
    return {
      id: x.id,
      label: kit.text(x.name),
      disabled: itemOut || !resolved.avail.orderable,
      price: xp !== null && xp > 0 ? `+ ${money(xp)}` : d.free,
    };
  });

  const unit = lineUnit(menu, { itemId: item.id, variantId: resolved.variant?.id ?? null, extraIds, qty: 1 });
  const totalText = unit !== null ? money(unit) : null;

  const cat = menu.index.categories.find((c) => c.id === item.cat);
  const type = cat?.type ? menu.index.types.find((t) => t.id === cat.type) : null;
  const parsedTags = resolved.tags.map((t) => tagInfo(t, kit.core, menu.lang));
  const isNew = parsedTags.some((t) => t.key === 'new');
  const otherTags = parsedTags.filter((t) => t.key !== 'new' && t.key !== 'limited').map((t) => t.label);
  const kicker = [
    cat ? kit.text(cat.name) : null,
    type ? kit.text(type.name) : null,
    isNew ? d.newTag : null,
    resolved.avail.badge === 'L' ? d.lowTag : null,
    ...otherTags,
  ]
    .filter(Boolean)
    .join('  ·  ');

  const desc = kit.text(resolved.desc);
  const allergens = kit.text(resolved.allergens);
  const offer = offerLine(kit, item, resolved.price, resolved.variant?.id ?? null);
  const drawer = kit.isDrawer(item.cat);
  const tint = kit.tint(item.cat);
  const activeSwatchColor = activeGroup?.swatch ?? null;

  const pickColor = (grp: ColorGroup) => {
    setColorKey(grp.key);
    mirrorSheen(glassRef.current, 0);
    const curLabel = activeSizes.find((s) => s.variant.id === variantId)?.label ?? null;
    const isOk = (vid: string) => !itemOut && availabilityOf(menu, item, vid) !== 'U';
    // Keep same size label if available in the newly chosen colour; else auto-select if single size
    const sameSize = curLabel ? grp.sizes.find((s) => s.label === curLabel && isOk(s.variant.id)) : null;
    const grpOk = grp.sizes.filter((s) => isOk(s.variant.id));
    if (sameSize) setVariantId(sameSize.variant.id);
    else if (grpOk.length === 1) setVariantId(grpOk[0].variant.id);
    else if (grp.sizes.length === 1) setVariantId(grp.sizes[0].variant.id);
    else setVariantId(null);
  };

  const pickVariant = (vid: string | null) => {
    setVariantId(vid);
    if (vid) mirrorSheen(glassRef.current, 0);
  };

  // Hide the redundant size step ONLY when colour swatches already select a single colour-only variant
  const hideRedundantSize =
    colorPlan.mode !== 'none' && activeSizes.length === 1 && activeGroup !== null && activeSizes[0].label === activeGroup.label;
  const useTape = activeSizes.length >= 2 && fitsTape(activeSizes.map((s) => s.label));

  const submit = () => {
    if (out) return;
    if (add({ itemId: item.id, variantId: resolved.variant?.id, extraIds, qty: 1 })) {
      onAdded({
        from: glassRef.current,
        item,
        qty: 1,
        unit,
        img: resolved.img?.t ?? null,
        color: activeSwatchColor,
        fromFit: true,
      });
    }
  };

  const soldAll = itemOut || !resolved.avail.orderable;

  return (
    <>
      <div className="lx-fit__top">
        <button type="button" className="lx-ib" aria-label={d.back} onClick={onClose}>
          <Icon id="i-close" />
        </button>
        <button type="button" className="lx-ib" aria-label={d.bag} onClick={onBag}>
          <LxIcon id="lx-bag" />
        </button>
      </div>
      <div className="lx-mirror" data-component="Mirror">
        <div className="lx-mirror__glass" ref={glassRef}>
          <div className="lx-mirror__stage">
            <SwapMedia
              img={resolved.img}
              fallback={
                drawer ? (
                  <ObjectArt tint={tint} color={activeSwatchColor} />
                ) : (
                  <GarmentArt tint={tint} color={activeSwatchColor} />
                )
              }
            />
          </div>
          <i className="lx-mirror__sheen" data-anim="mirrorSheen" aria-hidden="true" />
        </div>
      </div>
      <div className="lx-fit__details">
        <div className="lx-fit__body">
        {kicker ? <div className="lx-fit__kick">{kicker}</div> : null}
        <h2 className="lx-fit__title">{kit.text(item.name)}</h2>
        {resolved.price ? (
          <div className={`lx-fit__price${resolved.price.was !== null ? ' is-sale' : ''}`}>
            <b>
              {resolved.price.from ? `${d.from} ` : ''}
              {money(resolved.price.now)}
            </b>
            {resolved.price.was !== null ? <s>{money(resolved.price.was)}</s> : null}
          </div>
        ) : null}
        {offer ? (
          <div className="lx-fit__offer" data-component="OfferNotice">
            <LxIcon id="lx-tag" />
            <span>
              {d.offerWord}: {offer}
            </span>
          </div>
        ) : null}

        {colorPlan.mode !== 'none' && activeGroup ? (
          <div className="lx-fit__group" data-component="ColorSwatches" data-color-mode={colorPlan.mode}>
            <h3>
              {d.color}
              <span>{activeGroup.label}</span>
            </h3>
            <div className="lx-fabrics">
              {colorPlan.groups.map((grp) => (
                <button
                  key={grp.key}
                  type="button"
                  className="lx-fabric"
                  style={{ '--lx-swatch': grp.swatch } as CSSProperties}
                  aria-label={grp.label}
                  aria-pressed={grp.key === activeGroup.key}
                  disabled={itemOut}
                  onClick={() => pickColor(grp)}
                />
              ))}
            </div>
          </div>
        ) : null}

        {vars.length === 0 ? (
          <p className="lx-hint">{d.oneSize}</p>
        ) : !hideRedundantSize && activeSizes.length > 0 ? (
          useTape ? (
            <TapeMeasure
              key={activeGroup?.key ?? 'sizes'}
              kit={kit}
              item={item}
              itemOut={itemOut}
              sizes={activeSizes}
              selectedId={resolved.variant?.id ?? null}
              pricesDiffer={pricesDiffer}
              onSelect={(vid) => pickVariant(vid)}
            />
          ) : (
            <SizeChips
              kit={kit}
              item={item}
              itemOut={itemOut}
              sizes={activeSizes}
              selectedId={resolved.variant?.id ?? null}
              pricesDiffer={pricesDiffer}
              onSelect={(vid) => pickVariant(vid)}
            />
          )
        ) : null}

        {extras.length ? (
          <OptionGroup
            name={`lx-x-${item.id}`}
            title={d.extras}
            rule={d.optional}
            multiple
            options={extraOptions}
            value={extraIds}
            onChange={setExtraIds}
          />
        ) : null}

        {desc ? <p className="lx-fit__desc">{desc}</p> : null}
        {allergens ? <p className="lx-fit__desc">{bt(d, 'allergens', { a: allergens })}</p> : null}
      </div>
      <div className="lx-fit__bar">
        <button type="button" className="lx-btn lx-btn--ink" disabled={out} onClick={submit}>
          {soldAll ? (
            d.sold
          ) : vars.length > 0 && !resolved.variant ? (
            d.chooseSize
          ) : (
            <>
              <span>{d.addToBag}</span>
              {totalText ? (
                <>
                  <span aria-hidden="true">·</span>
                  <Roll text={totalText} />
                </>
              ) : null}
            </>
          )}
        </button>
      </div>
      </div>
    </>
  );
}

export function FittingMirror({
  kit,
  item,
  initialVariantId,
  onClose,
  onBag,
  onAdded,
}: {
  kit: Kit;
  item: Item | null;
  initialVariantId: string | null;
  onClose: () => void;
  onBag: () => void;
  onAdded: (info: AddedInfo) => void;
}) {
  const open = !!item;
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState<Item | null>(item);
  const fitRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  if (item && item !== shown) setShown(item);
  if (open && !mounted) setMounted(true);

  useLayoutEffect(() => {
    if (!open || !mounted) return;
    const el = fitRef.current;
    if (!el) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    setInert(true);
    el.focus({ preventScroll: true });
    mirrorRise(el);
  }, [open, mounted]);

  useEffect(() => {
    if (open || !mounted) return;
    let cancelled = false;
    const el = fitRef.current;
    if (el && document.activeElement instanceof HTMLElement && el.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    void mirrorClose(el).then(() => {
      if (cancelled) return;
      setMounted(false);
      setInert(false);
      returnTo.current?.focus?.({ preventScroll: true });
    });
    return () => {
      cancelled = true;
    };
  }, [open, mounted]);

  useEffect(() => () => setInert(false), []);

  const onKey = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !fitRef.current) return;
      const list = Array.from(fitRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === fitRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onClose],
  );

  if (!mounted || !shown) return null;
  return createPortal(
    <div
      className="lx-fit"
      role="dialog"
      aria-modal="true"
      aria-label={kit.text(shown.name)}
      tabIndex={-1}
      ref={fitRef}
      data-component="FittingMirror"
      data-anim="mirrorRise"
      onKeyDown={onKey}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lx-fit__frame">
        <FitBody
          key={`${shown.id}:${initialVariantId ?? ''}`}
          kit={kit}
          item={shown}
          initialVariantId={initialVariantId}
          onClose={onClose}
          onBag={onBag}
          onAdded={onAdded}
        />
      </div>
    </div>,
    document.body,
  );
}
