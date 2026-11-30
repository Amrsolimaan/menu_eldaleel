'use client';
/**
 * PicksTray + PicksSheet + WaiterView hookup (design L463–478, L540–571,
 * L2567–2586, L2671–2728). The cart is core/cart (one store for every
 * template); prices and totals are core/pricing estimates.
 * - The tray hint and meter follow the first SPEND_THRESHOLD card not yet
 *   reached (else the last reached one); the gift text is the card's reward
 *   (`external` text or the reward item's name).
 * - Buttons come from core/submit `submitters()`: «ابعت الطلب واتساب» only
 *   when the menu orders by WhatsApp with a valid number (its text carries
 *   table, sizes, extras, notes and the estimate, I-8; the beacon `wa` block
 *   is flushed first), «اعرض للويتر» always.
 * - Waiter view heading: «ترابيزة N» with `?table=`, else the place name (G-30).
 * - A line whose price is hidden shows no price and is left out of the
 *   total; a total with no priced line is hidden.
 */
import { useEffect, useMemo, useState, type CSSProperties, type Ref } from 'react';
import { cartCount, update, useCart, type CartLine } from '@/src/core/cart';
import { pickStr, t } from '@/src/core/i18n';
import { cartTotal, lineUnit, thresholds } from '@/src/core/pricing';
import { loadItem, refreshAvailability } from '@/src/core/snapshot/load';
import { submitters, type MenuCtx } from '@/src/core/submit';
import { Icon } from '@/src/ui/icon';
import { Meter } from '@/src/ui/meter';
import { Sheet } from '@/src/ui/sheet';
import { Stepper } from '@/src/ui/stepper';
import { WaiterView } from '@/src/ui/waiter';
import { rt } from './dict';
import { RIcon, placeName, type Kit } from './kit';
import { lineOptions } from './sheet';

type Threshold = ReturnType<typeof thresholds>[number];

function pickThreshold(list: Threshold[]): Threshold | null {
  if (!list.length) return null;
  const open = list.filter((x) => !x.reached).sort((a, b) => a.min - b.min);
  return open[0] ?? list.sort((a, b) => b.min - a.min)[0];
}

function giftText(kit: Kit, th: Threshold): string {
  const r = th.offer.spend!.reward;
  const it = r.item ? kit.menu.items[r.item] : undefined;
  return r.external ?? (it ? kit.text(it.name) : kit.text(th.offer.title));
}

function meterText(kit: Kit, th: Threshold): string {
  const gift = giftText(kit, th);
  return th.reached ? rt(kit.d, 'unlocked', { gift }) : rt(kit.d, 'remaining', { v: kit.money(th.remaining), gift });
}

function lineName(kit: Kit, l: CartLine): string {
  if (l.comboOfferId) return kit.text(kit.menu.index.offers.find((o) => o.id === l.comboOfferId)?.title);
  return kit.text(kit.menu.items[l.itemId]?.name);
}

export function PicksTray({ kit, onOpen, ref }: { kit: Kit; onOpen: () => void; ref?: Ref<HTMLButtonElement> }) {
  const lines = useCart();
  const n = cartCount(lines);
  const total = cartTotal(kit.menu, lines);
  const th = pickThreshold(thresholds(kit.menu, lines));
  const hint = th ? meterText(kit, th) : kit.d.tapToOpen;
  return (
    <button
      type="button"
      className={`tray${n > 0 ? ' is-shown' : ''}`}
      id="tray"
      ref={ref}
      aria-hidden={n === 0}
      tabIndex={n ? 0 : -1}
      onClick={onOpen}
    >
      <span className="tray__meter" style={{ '--p': th ? th.progress : 0 } as CSSProperties}>
        <i />
      </span>
      <span className="tray__bag">
        <RIcon id="i-bag" />
        <span className="tray__count">{kit.num(n)}</span>
      </span>
      <span className="tray__text">
        <span className="tray__label">{kit.d.picks}</span>
        <span className="tray__hint">{hint}</span>
      </span>
      {total.priced ? <span className="tray__total">{kit.money(total.total)}</span> : null}
    </button>
  );
}

function PickRow({ kit, line }: { kit: Kit; line: CartLine }) {
  const unit = lineUnit(kit.menu, line);
  const opts = lineOptions(kit, line);
  const frac = kit.menu.items[line.itemId]?.frac === true;
  const step = frac ? 0.25 : 1;
  return (
    <li className="pick">
      <span className="pick__name">{lineName(kit, line)}</span>
      {opts ? <span className="pick__opts">{opts}</span> : null}
      <span className="pick__price">{unit !== null ? kit.money(Math.round(unit * line.qty * 100) / 100) : null}</span>
      <Stepper
        small
        value={line.qty}
        display={kit.num(line.qty)}
        min={step}
        step={step}
        max={99}
        label={kit.d.qty}
        minusLabel={kit.d.less}
        plusLabel={kit.d.more}
        removeAtMin={kit.d.remove}
        onChange={(q) => update(line.key, q)}
      />
    </li>
  );
}

export function PicksSheet({ kit, open, table, onClose, onWaiter }: { kit: Kit; open: boolean; table: number | null; onClose: () => void; onWaiter: () => void }) {
  const lines = useCart();
  const { menu, d } = kit;
  // Refresh availability when opening the summary if > 45 s stale (plan §2.14)
  // and ensure any cart items restored from sessionStorage have their shard loaded.
  useEffect(() => {
    if (!open) return;
    void refreshAvailability(45_000);
    for (const l of lines) {
      if (!l.comboOfferId && !menu.items[l.itemId]) void loadItem(l.itemId);
    }
  }, [open, lines, menu.items]);
  const total = cartTotal(menu, lines);
  const th = pickThreshold(thresholds(menu, lines));
  const ctx: MenuCtx = useMemo(() => ({ menu, table }), [menu, table]);
  const subs = submitters(ctx);
  const wa = subs.find((s) => s.id === 'whatsapp');
  const priceNote = pickStr(menu.index.place.priceNote, menu.index.place.priceNoteL2, menu.lang);
  return (
    <Sheet open={open} onClose={onClose} label={d.picks} plain closeLabel={d.close}>
      <div className="sheet__scroll">
        <div className="sheet__head-plain">
          <h2 className="sheet__title">{d.picks}</h2>
        </div>
        {!lines.length ? (
          <div className="picks__empty">
            <RIcon id="i-bag" />
            <p>{d.picksEmpty}</p>
          </div>
        ) : (
          <>
            <ul className="picks__list">
              {lines.map((l) => (
                <PickRow key={l.key} kit={kit} line={l} />
              ))}
            </ul>
            {th ? <Meter text={meterText(kit, th)} progress={th.progress} done={th.reached} icon={<RIcon id="i-gift" />} /> : null}
            {total.priced ? (
              <div className="summary">
                <span className="summary__label">{t(kit.core, 'total')}</span>
                <span className="summary__total">{kit.money(total.total)}</span>
              </div>
            ) : null}
            <p className="summary__note">{t(kit.core, 'finalNote')}</p>
            {priceNote ? <p className="summary__note">{priceNote}</p> : null}
            <div className="picks__actions">
              <button type="button" className="btn btn--ink" onClick={onWaiter}>
                <RIcon id="i-show" />
                {d.showWaiter}
              </button>
              {wa ? (
                <button type="button" className="btn btn--wa" onClick={() => void wa.submit(lines, {})}>
                  <Icon id="i-whatsapp" />
                  {d.sendWa}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** The order on one full screen for the staff (no network). */
export function Waiter({ kit, table, onClose }: { kit: Kit; table: number | null; onClose: () => void }) {
  const lines = useCart();
  const total = cartTotal(kit.menu, lines);
  const [heading] = useState(() => (table ? t(kit.core, 'table', { n: kit.num(table) }) : placeName(kit.menu)));
  return (
    <WaiterView
      heading={heading}
      sub={kit.d.waiterSub}
      lines={lines.map((l) => ({ key: l.key, qty: `${kit.num(l.qty)}×`, name: lineName(kit, l), opts: lineOptions(kit, l) || undefined }))}
      totalLabel={t(kit.core, 'total')}
      total={total.priced ? kit.money(total.total) : null}
      backLabel={kit.d.back}
      onClose={onClose}
    />
  );
}
