'use client';
/**
 * Order (design L1934–2002, L5056–5130): CartPill, the order lines with
 * steppers, summary, threshold meter, the submit buttons and the staff view.
 * The cart is core/cart; totals are core/pricing estimates.
 * - Order types, delivery fee and the fee row are hidden (G-14, D-5).
 * - The meter follows the first SPEND_THRESHOLD card not reached yet (the
 *   design's 10 segments), with the card's reward text.
 * - Buttons from core/submit: WhatsApp (as the restaurant path: table,
 *   variants, extras, notes, estimate, I-8) when the menu orders by WhatsApp
 *   with a valid number; «اعرض الطلب للموظف» always.
 * - Staff view heading: «ترابيزة N» with `?table=`, else the place name (owner
 *   D7: no demo order code).
 * - Phones / tablets: the pill opens a bottom sheet; desktop: a sticky order
 *   panel beside the menu (owner G5), the pill is hidden there.
 * - The price note sits under the summary (owner D10).
 */
import { useEffect, useMemo, useState, type Ref } from 'react';
import { cartCount, update, useCart, type CartLine } from '@/src/core/cart';
import { pickStr, t } from '@/src/core/i18n';
import { cartTotal, comboPrice, extraPrice, lineUnit, thresholds, unitPrice } from '@/src/core/pricing';
import { loadItem, refreshAvailability } from '@/src/core/snapshot/load';
import { submitters, type MenuCtx } from '@/src/core/submit';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import { Stepper } from '@/src/ui/stepper';
import { WaiterView } from '@/src/ui/waiter';
import { Mosaic } from './art';
import { itemsCount, ut } from './dict';
import { Media, UIcon, placeName, type Kit } from './kit';

type Threshold = ReturnType<typeof thresholds>[number];
const pickThreshold = (list: Threshold[]): Threshold | null => list.filter((x) => !x.reached).sort((a, b) => a.min - b.min)[0] ?? list.sort((a, b) => b.min - a.min)[0] ?? null;

function giftText(kit: Kit, th: Threshold): string {
  const r = th.offer.spend!.reward;
  const it = r.item ? kit.menu.items[r.item] : undefined;
  return r.external ?? (it ? kit.text(it.name) : kit.text(th.offer.title));
}

export function lineName(kit: Kit, l: CartLine): string {
  if (l.comboOfferId) return `${kit.d.comboLine}: ${kit.text(kit.menu.index.offers.find((o) => o.id === l.comboOfferId)?.title)}`;
  return kit.text(kit.menu.items[l.itemId]?.name);
}

export function lineOptions(kit: Kit, l: CartLine): string {
  const sep = kit.menu.lang === 'ar' ? '، ' : ', ';
  if (l.comboOfferId) {
    const o = kit.menu.index.offers.find((x) => x.id === l.comboOfferId);
    return (o?.combo?.items ?? []).map((c) => kit.text(c.item ? kit.menu.items[c.item]?.name : null)).filter(Boolean).join(' + ');
  }
  const it = kit.menu.items[l.itemId];
  const v = it?.variants.find((x) => x.id === l.variantId);
  const ex = l.extraIds.map((id) => kit.text(kit.menu.index.extras.find((e) => e.id === id)?.name)).filter(Boolean);
  return [[v ? kit.text(v.name) : null, ...ex].filter(Boolean).join(sep), l.note ? `“${l.note}”` : null].filter(Boolean).join(' · ');
}

/** List price of a line before offers (the design's «قبل العروض»); null when a price is hidden. */
function listTotal(kit: Kit, l: CartLine): number | null {
  if (l.comboOfferId) {
    const o = kit.menu.index.offers.find((x) => x.id === l.comboOfferId);
    const p = o ? comboPrice(kit.menu, o) : null;
    return p ? (p.was ?? p.price) * l.qty : null;
  }
  const it = kit.menu.items[l.itemId];
  const p = it ? unitPrice(kit.menu, it, l.variantId ?? null) : null;
  if (!p) return null;
  const ex = l.extraIds.reduce((s, id) => s + (extraPrice(kit.menu, id) ?? 0), 0);
  return ((p.was ?? p.now) + ex) * l.qty;
}

export function CartPill({ kit, onOpen, ref }: { kit: Kit; onOpen: () => void; ref?: Ref<HTMLButtonElement> }) {
  const lines = useCart();
  const n = cartCount(lines);
  const total = cartTotal(kit.menu, lines);
  return (
    <button type="button" className={`uv-cart${n > 0 ? ' is-shown' : ''}`} id="uv-cart" ref={ref} aria-hidden={n === 0} tabIndex={n ? 0 : -1} onClick={onOpen}>
      <span className="uv-cart__tile">
        <Mosaic seed={kit.seed('cart')} cols={2} rows={2} />
        <b className="uv-cart__n">{kit.num(n)}</b>
      </span>
      <span className="uv-cart__txt">
        <b>{kit.d.orderBtn}</b>
        <small>{itemsCount(n, kit.menu.lang, kit.num)}</small>
      </span>
      {total.priced ? <span className="uv-cart__total">{kit.money(total.total)}</span> : null}
    </button>
  );
}

function Line({ kit, line }: { kit: Kit; line: CartLine }) {
  const unit = lineUnit(kit.menu, line);
  const sum = unit !== null ? Math.round(unit * line.qty * 100) / 100 : null;
  const before = listTotal(kit, line);
  const it = kit.menu.items[line.itemId];
  const step = it?.frac ? 0.25 : 1;
  const opts = lineOptions(kit, line);
  return (
    <div className="uv-line">
      <div className="uv-line__tile">{line.comboOfferId ? <Mosaic seed={kit.seed(`${line.comboOfferId}:face`)} cols={2} rows={2} /> : <Media kit={kit} id={line.itemId} img={it?.img ?? null} cols={2} size={104} />}</div>
      <span className="uv-line__name">{lineName(kit, line)}</span>
      <span className="uv-line__sum">{sum !== null ? kit.money(sum) : null}</span>
      <span className="uv-line__opts">
        {opts}
        {sum !== null && before !== null && before - sum > 0.005 ? <span className="uv-line__save">{`${kit.d.saved} ${kit.money(Math.round((before - sum) * 100) / 100)}`}</span> : null}
      </span>
      <Stepper small value={line.qty} display={kit.num(line.qty)} min={step} step={step} max={99} label={kit.d.qty} minusLabel={kit.d.less} plusLabel={kit.d.more} removeAtMin={kit.d.remove} onChange={(q) => update(line.key, q)} />
    </div>
  );
}

/** Lines + summary + meter + notes (shared by the sheet and the desktop panel). */
function OrderLines({ kit, part = 'all' }: { kit: Kit; part?: 'all' | 'list' | 'foot' }) {
  const lines = useCart();
  const { menu, d } = kit;
  useEffect(() => {
    for (const l of lines) if (!l.comboOfferId && !menu.items[l.itemId]) void loadItem(l.itemId);
  }, [lines, menu.items]);
  if (!lines.length) {
    if (part === 'foot') return null;
    return (
      <div className="uv-empty">
        <div className="uv-empty__art">
          <Mosaic seed={kit.seed('empty')} cols={3} rows={3} live />
        </div>
        {d.empty}
      </div>
    );
  }
  const total = cartTotal(menu, lines);
  const before = lines.reduce<number | null>((s, l) => {
    const v = listTotal(kit, l);
    return s === null || v === null ? null : s + v;
  }, 0);
  const saved = before !== null && total.priced && total.complete ? Math.round((before - total.total) * 100) / 100 : 0;
  const th = pickThreshold(thresholds(menu, lines));
  const segs = 10;
  const on = th ? Math.min(segs, Math.floor(th.progress * segs)) : 0;
  const note = pickStr(menu.index.place.priceNote, menu.index.place.priceNoteL2, menu.lang);
  return (
    <>
      {part !== 'foot' ? (
        <div className="uv-lines">
          {lines.map((l) => (
            <Line key={l.key} kit={kit} line={l} />
          ))}
        </div>
      ) : null}
      {part === 'list' ? null : total.priced ? (
        <div className="uv-sum">
          {saved > 0.005 ? (
            <>
              <div>
                <span>{d.subtotal}</span>
                <s>{kit.money(before!)}</s>
              </div>
              <div className="is-save">
                <span>{d.saved}</span>
                <span>-{kit.money(saved)}</span>
              </div>
            </>
          ) : null}
          <div className="is-total">
            <span>{t(kit.core, 'total')}</span>
            <span>{kit.money(total.total)}</span>
          </div>
        </div>
      ) : null}
      {part !== 'list' && th ? (
        <div className={`uv-meter${th.reached ? ' is-done' : ''}`}>
          <span>{th.reached ? ut(d, 'meterDone', { x: giftText(kit, th) }) : ut(d, 'meterLeft', { v: kit.money(th.remaining), x: giftText(kit, th) })}</span>
          <i aria-hidden="true">
            {Array.from({ length: segs }, (_, k) => (
              <span key={k} className={k < on ? 'is-on' : ''} />
            ))}
          </i>
        </div>
      ) : null}
      {part !== 'list' ? <p className="uv-hint">{kit.core.finalNote}</p> : null}
      {part !== 'list' && note ? <p className="uv-hint">{note}</p> : null}
    </>
  );
}

function OrderActions({ kit, table, onStaff }: { kit: Kit; table: number | null; onStaff: () => void }) {
  const lines = useCart();
  const ctx: MenuCtx = useMemo(() => ({ menu: kit.menu, table }), [kit.menu, table]);
  if (!lines.length) return null;
  const wa = submitters(ctx).find((s) => s.id === 'whatsapp');
  return (
    <div className="uv-order__actions">
      {wa ? (
        <button type="button" className="uv-btn uv-btn--wa" onClick={() => void wa.submit(lines, {})}>
          <Icon id="i-whatsapp" />
          {kit.d.sendWa}
        </button>
      ) : null}
      <button type="button" className="uv-btn uv-btn--line" onClick={onStaff}>
        <UIcon id="u-show" />
        {kit.d.showStaff}
      </button>
    </div>
  );
}

export function OrderSheet({ kit, open, table, onClose, onStaff }: { kit: Kit; open: boolean; table: number | null; onClose: () => void; onStaff: () => void }) {
  useEffect(() => {
    if (open) void refreshAvailability(45_000);
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} label={kit.d.order} plain closeLabel={kit.d.close} className="uv-sheet uv-sheet--order">
      <div className="sheet__scroll uv-sheet__scroll">
        <h2 className="uv-sheet__title">{kit.d.order}</h2>
        <OrderLines kit={kit} />
      </div>
      <div className="uv-sheet__foot">
        <OrderActions kit={kit} table={table} onStaff={onStaff} />
      </div>
    </Sheet>
  );
}

/** Desktop: the order beside the menu (sticky). */
export function OrderPanel({ kit, table, onStaff }: { kit: Kit; table: number | null; onStaff: () => void }) {
  const lines = useCart();
  const n = cartCount(lines);
  return (
    <aside className="uv-panel" aria-labelledby="uv-panel-h">
      <div className="uv-panel__head">
        <span className="uv-cart__tile">
          <Mosaic seed={kit.seed('cart')} cols={2} rows={2} live />
          <b className="uv-cart__n">{kit.num(n)}</b>
        </span>
        <h2 id="uv-panel-h">{kit.d.order}</h2>
      </div>
      <div className="uv-panel__scroll">
        <OrderLines kit={kit} part="list" />
      </div>
      <div className="uv-panel__pin">
        <OrderLines kit={kit} part="foot" />
        <OrderActions kit={kit} table={table} onStaff={onStaff} />
      </div>
    </aside>
  );
}

/** Staff view: the order on one screen (no network), the page behind inert. */
export function Staff({ kit, table, onClose }: { kit: Kit; table: number | null; onClose: () => void }) {
  const lines = useCart();
  const total = cartTotal(kit.menu, lines);
  const [heading] = useState(() => (table ? t(kit.core, 'table', { n: kit.num(table) }) : placeName(kit.menu)));
  useEffect(() => {
    const roots = document.querySelectorAll<HTMLElement>('[data-app-root]');
    roots.forEach((el) => el.setAttribute('inert', ''));
    const back = document.activeElement as HTMLElement | null;
    return () => {
      roots.forEach((el) => el.removeAttribute('inert'));
      back?.focus?.({ preventScroll: true });
    };
  }, []);
  return (
    <WaiterView
      heading={heading}
      sub={kit.d.staffSub}
      lines={lines.map((l) => ({ key: l.key, qty: `${kit.num(l.qty)}×`, name: lineName(kit, l), opts: lineOptions(kit, l) || undefined }))}
      totalLabel={t(kit.core, 'total')}
      total={total.priced ? kit.money(total.total) : null}
      backLabel={kit.d.back}
      onClose={onClose}
    />
  );
}
