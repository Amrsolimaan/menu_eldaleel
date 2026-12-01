'use client';
/**
 * retail Register, ReceiptSheet and CashierView (design L1124–1186, JS
 * L3531–3602):
 * - Register: fixed cash-register bar with paper slot, receipt-feed window,
 *   bag icon + count, threshold hint (or «دوس عشان تشوف الفاتورة» without a
 *   threshold offer), glowing green LCD total, bottom threshold meter.
 *   Owner D2: stays mounted so the first add triggers the 480 ms spring-in
 *   uninterrupted while flyToRegister targets the resting slot.
 * - ReceiptSheet: thermal paper with serrated top mask, opens with
 *   receiptPrint (950 ms steps(16, end) via ui/sheet hooks), live line
 *   controls, before-discount / saved rows, shared ThresholdMeter, generated
 *   46-bar barcode, CashierView + WhatsApp actions (from core/submit).
 *   Owner D8: delivery wording dropped; threshold lines use the reward text.
 *   Owner D15: no demo order number; receipt meta is «فاتورة مبدئية · date».
 * - CashierView: shared WaiterView with `.rt-cashier` styling; heading is
 *   «ترابيزة N» with `?table=`, else the place name (D15, G-30).
 * Cart state and submitters stay in core/cart, core/pricing and core/submit.
 */
import { useEffect, useMemo, useState, type CSSProperties, type Ref } from 'react';
import { cartCount, update, useCart, type CartLine } from '@/src/core/cart';
import { isoCode, pickStr, t } from '@/src/core/i18n';
import { cartTotal, comboPrice, extraPrice, lineUnit, round2, thresholds, unitPrice } from '@/src/core/pricing';
import { loadItem, refreshAvailability } from '@/src/core/snapshot/load';
import { submitters, type MenuCtx } from '@/src/core/submit';
import { Icon } from '@/src/ui/icon';
import { Meter } from '@/src/ui/meter';
import { Sheet } from '@/src/ui/sheet';
import { WaiterView } from '@/src/ui/waiter';
import { rt } from './dict';
import { RIcon, monogramOf, placeName, qtyText, type Kit } from './kit';

type Threshold = ReturnType<typeof thresholds>[number];

const BARS = Array.from({ length: 46 }, (_, i) => ({
  w: [1, 2, 1, 3, 1, 2, 2, 1][(i * 7 + 3) % 8],
  g: [1, 2, 1, 1, 3][(i * 5) % 5],
}));

export function pickThreshold(list: Threshold[]): Threshold | null {
  if (!list.length) return null;
  const open = list.filter((x) => !x.reached).sort((a, b) => a.min - b.min);
  return open[0] ?? list.sort((a, b) => b.min - a.min)[0];
}

function rewardText(kit: Kit, th: Threshold): string {
  const r = th.offer.spend!.reward;
  const it = r.item ? kit.menu.items[r.item] : undefined;
  return r.external ?? (it ? kit.text(it.name) : kit.text(th.offer.title)) ?? kit.d.thrGift;
}

export function thresholdText(kit: Kit, th: Threshold): string {
  const x = rewardText(kit, th);
  return th.reached ? rt(kit.d, 'unlocked', { x }) : rt(kit.d, 'remaining', { v: kit.money(th.remaining), x });
}

function lineName(kit: Kit, l: CartLine): string {
  if (l.comboOfferId) return kit.text(kit.menu.index.offers.find((o) => o.id === l.comboOfferId)?.title);
  return kit.text(kit.menu.items[l.itemId]?.name);
}

function lineOpts(kit: Kit, l: CartLine): string {
  const sep = kit.menu.lang === 'ar' ? '، ' : ', ';
  if (l.comboOfferId) {
    const o = kit.menu.index.offers.find((x) => x.id === l.comboOfferId);
    return (o?.combo?.items ?? []).map((c) => kit.text(c.item ? kit.menu.items[c.item]?.name : null)).filter(Boolean).join(' + ');
  }
  const it = kit.menu.items[l.itemId];
  const v = it?.variants.find((x) => x.id === l.variantId);
  const ex = l.extraIds.map((id) => kit.text(kit.menu.index.extras.find((e) => e.id === id)?.name)).filter(Boolean);
  return [v ? kit.text(v.name) : null, ...ex].filter(Boolean).join(sep);
}

/** List total before active offers (design rtBefore). */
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

function formatNow(kit: Kit): string {
  const loc = kit.menu.lang === 'ar' ? 'ar-EG-u-nu-arab' : `${isoCode(kit.menu.index, kit.menu.lang)}-u-nu-latn`;
  try {
    return new Intl.DateTimeFormat(loc, { dateStyle: 'medium', timeStyle: 'short', timeZone: kit.menu.index.place.tz }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  }
}

/** Register (design L3531): the fixed bottom cash register (phone + tablet). */
export function Register({ kit, onOpen }: { kit: Kit; onOpen: () => void }) {
  const lines = useCart();
  const n = cartCount(lines);
  const total = cartTotal(kit.menu, lines);
  const th = pickThreshold(thresholds(kit.menu, lines));
  const hint = th ? thresholdText(kit, th) : kit.d.cartHint;
  const shown = lines.length > 0;
  return (
    <button
      type="button"
      className={`rt-register${shown ? ' is-shown' : ''}`}
      id="rt-register"
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      onClick={onOpen}
    >
      <span className="rt-register__feed" aria-hidden="true">
        <span className="rt-register__paper" data-anim="receiptFeed" />
      </span>
      <i className="rt-register__slot" aria-hidden="true" />
      <span className="rt-register__icon">
        <RIcon id="r-bag" />
        <span className="rt-register__count">{kit.num(n)}</span>
      </span>
      <span className="rt-register__text">
        <span className="rt-register__label">{kit.d.cart}</span>
        <span className="rt-register__hint">{hint}</span>
      </span>
      {total.priced ? <span className="rt-register__lcd">{kit.money(total.total)}</span> : null}
      {th ? (
        <span className="rt-register__meter" style={{ '--p': th.progress } as CSSProperties}>
          <i />
        </span>
      ) : null}
    </button>
  );
}

function ReceiptLine({ kit, line }: { kit: Kit; line: CartLine }) {
  const it = kit.menu.items[line.itemId];
  const step = it?.frac ? 0.25 : 1;
  const unit = lineUnit(kit.menu, line);
  const sum = unit !== null ? round2(unit * line.qty) : null;
  const opts = lineOpts(kit, line);
  const qStr = it ? qtyText(kit, it, line.qty) : kit.num(line.qty);
  const atMin = line.qty <= step + 0.001;
  return (
    <div className="rt-rc__line">
      <span className="rt-rc__name2">{lineName(kit, line)}</span>
      <span className="rt-rc__sum">{sum !== null ? kit.money(sum) : null}</span>
      {opts ? <span className="rt-rc__opts">{opts}</span> : null}
      <span className="rt-rc__calc">{unit !== null ? `${qStr} × ${kit.money(unit)}` : qStr}</span>
      <span className="rt-rc__ctrl">
        <button
          type="button"
          aria-label={atMin ? kit.d.remove : kit.d.less}
          onClick={() => update(line.key, atMin ? 0 : round2(line.qty - step))}
        >
          <Icon id={atMin ? 'i-close' : 'i-minus'} />
        </button>
        <button type="button" aria-label={kit.d.more} onClick={() => update(line.key, round2(line.qty + step))}>
          <Icon id="i-plus" />
        </button>
      </span>
    </div>
  );
}

export function ReceiptBarcode() {
  return (
    <div className="rt-barcode" aria-hidden="true">
      {BARS.map((b, i) => (
        <i key={i} style={{ width: `${b.w}px`, marginInlineEnd: `${b.g}px` }} />
      ))}
    </div>
  );
}

export function ReceiptActions({ kit, table, onCashier }: { kit: Kit; table: number | null; onCashier: () => void }) {
  const lines = useCart();
  const ctx: MenuCtx = useMemo(() => ({ menu: kit.menu, table }), [kit.menu, table]);
  if (!lines.length) return null;
  const wa = submitters(ctx).find((s) => s.id === 'whatsapp');
  return (
    <div className="rt-rc__actions">
      <button type="button" className="btn btn--ink" onClick={onCashier}>
        <RIcon id="r-show" />
        {kit.d.showCashier}
      </button>
      {wa ? (
        <button type="button" className="btn btn--wa" onClick={() => void wa.submit(lines, {})}>
          <Icon id="i-whatsapp" />
          {kit.d.sendWa}
        </button>
      ) : null}
    </div>
  );
}

/** Shared thermal receipt content (used in ReceiptSheet and the G8 desktop panel). */
export function ReceiptBody({
  kit,
  table,
  part = 'all',
  onCashier,
}: {
  kit: Kit;
  table: number | null;
  part?: 'all' | 'list' | 'foot';
  onCashier: () => void;
}) {
  const lines = useCart();
  const { menu, d, money } = kit;
  const [when] = useState(() => formatNow(kit));
  useEffect(() => {
    for (const l of lines) if (!l.comboOfferId && !menu.items[l.itemId]) void loadItem(l.itemId);
  }, [lines, menu.items]);

  const total = cartTotal(menu, lines);
  const before = lines.reduce<number | null>((s, l) => {
    const v = listTotal(kit, l);
    return s === null || v === null ? null : s + v;
  }, 0);
  const saved = before !== null && total.priced && total.complete ? round2(before - total.total) : 0;
  const th = pickThreshold(thresholds(menu, lines));
  const priceNote = pickStr(menu.index.place.priceNote, menu.index.place.priceNoteL2, menu.lang);
  const logo = menu.index.place.logo;

  if (part === 'foot') {
    if (!lines.length) return null;
    return (
      <div className="rt-rc rt-rc--foot">
        <hr className="rt-rc__sep" />
        {saved > 0.005 ? (
          <>
            <div className="rt-rc__row">
              <span>{d.subtotal}</span>
              <s>{money(before!)}</s>
            </div>
            <div className="rt-rc__row rt-rc__row--save">
              <span>{d.saved}</span>
              <span>{money(saved)}</span>
            </div>
          </>
        ) : null}
        {th ? <Meter text={thresholdText(kit, th)} progress={th.progress} done={th.reached} icon={<RIcon id="r-bag" />} /> : null}
        {total.priced ? (
          <div className="rt-rc__total">
            <span>{d.total}</span>
            <span>{money(total.total)}</span>
          </div>
        ) : null}
        <p className="rt-rc__note">{d.finalNote}</p>
        {priceNote ? <p className="rt-rc__note">{priceNote}</p> : null}
        {menu.index.display.averagePrice ? <p className="rt-rc__note">{d.averagePrice}</p> : null}
        <ReceiptActions kit={kit} table={table} onCashier={onCashier} />
      </div>
    );
  }

  return (
    <div className="rt-rc">
      <div className="rt-rc__head">
        <span className="rt-rc__logo" aria-hidden="true">
          {logo ? <img src={logo.t} alt="" width={88} height={88} decoding="async" /> : monogramOf(menu)}
        </span>
        <b className="rt-rc__name">{placeName(menu)}</b>
        <span className="rt-rc__meta">{`${d.receipt} · ${when}`}</span>
      </div>
      <hr className="rt-rc__sep" />
      {!lines.length ? (
        <p className="rt-rc__empty">{d.cartEmpty}</p>
      ) : (
        <>
          {lines.map((l) => (
            <ReceiptLine key={l.key} kit={kit} line={l} />
          ))}
          {part === 'all' ? (
            <>
              <hr className="rt-rc__sep" />
              {saved > 0.005 ? (
                <>
                  <div className="rt-rc__row">
                    <span>{d.subtotal}</span>
                    <s>{money(before!)}</s>
                  </div>
                  <div className="rt-rc__row rt-rc__row--save">
                    <span>{d.saved}</span>
                    <span>{money(saved)}</span>
                  </div>
                </>
              ) : null}
              {th ? <Meter text={thresholdText(kit, th)} progress={th.progress} done={th.reached} icon={<RIcon id="r-bag" />} /> : null}
              {total.priced ? (
                <div className="rt-rc__total">
                  <span>{d.total}</span>
                  <span>{money(total.total)}</span>
                </div>
              ) : null}
              <p className="rt-rc__note">{d.finalNote}</p>
              {priceNote ? <p className="rt-rc__note">{priceNote}</p> : null}
              {menu.index.display.averagePrice ? <p className="rt-rc__note">{d.averagePrice}</p> : null}
              <ReceiptBarcode />
              <p className="rt-rc__thanks">{d.thanks}</p>
              <ReceiptActions kit={kit} table={table} onCashier={onCashier} />
            </>
          ) : (
            <>
              <ReceiptBarcode />
              <p className="rt-rc__thanks">{d.thanks}</p>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** ReceiptSheet (design L3553): thermal paper sheet printing in 16 steps over 950 ms. */
export function ReceiptSheet({
  kit,
  open,
  table,
  onClose,
  onCashier,
}: {
  kit: Kit;
  open: boolean;
  table: number | null;
  onClose: () => void;
  onCashier: () => void;
}) {
  useEffect(() => {
    if (open) void refreshAvailability(45_000);
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} label={kit.d.receipt} plain className="rt-sheet rt-receipt" closeLabel={kit.d.close}>
      <div className="sheet__scroll rt-rc__scroll">
        <ReceiptBody kit={kit} table={table} onCashier={onCashier} />
      </div>
    </Sheet>
  );
}

/** CashierView (design L3593): full-screen view for the cashier (D15: table or place name, no order number). */
export function Cashier({ kit, table, onClose }: { kit: Kit; table: number | null; onClose: () => void }) {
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
      className="rt-cashier"
      heading={heading}
      sub={kit.d.cashierSub}
      lines={lines.map((l) => {
        const it = kit.menu.items[l.itemId];
        return {
          key: l.key,
          qty: it ? qtyText(kit, it, l.qty) : kit.num(l.qty),
          name: lineName(kit, l),
          opts: lineOpts(kit, l) || undefined,
        };
      })}
      totalLabel={kit.d.total}
      total={total.priced ? kit.money(total.total) : null}
      backLabel={kit.d.back}
      onClose={onClose}
    />
  );
}

/**
 * Desktop sticky register + live receipt panel (>= 1100px, owner D18a):
 * dark metal register head with slot, feed slip, bag count, LCD total and
 * threshold meter; thermal receipt below with scrolling lines and pinned
 * totals / notes / actions. Hidden below 1100px.
 */
export function RegisterPanel({
  kit,
  table,
  panelRef,
  onCashier,
}: {
  kit: Kit;
  table: number | null;
  panelRef?: Ref<HTMLElement>;
  onCashier: () => void;
}) {
  const lines = useCart();
  const n = cartCount(lines);
  const total = cartTotal(kit.menu, lines);
  const th = pickThreshold(thresholds(kit.menu, lines));
  const hint = th ? thresholdText(kit, th) : kit.d.cartHint;
  return (
    <aside className="rt-panel" aria-label={kit.d.cart} tabIndex={-1} ref={panelRef}>
      <div className="rt-panel__reg">
        <span className="rt-register__feed" aria-hidden="true">
          <span className="rt-register__paper" data-anim="receiptFeed" />
        </span>
        <i className="rt-register__slot" aria-hidden="true" />
        <span className="rt-register__icon">
          <RIcon id="r-bag" />
          <span className="rt-register__count">{kit.num(n)}</span>
        </span>
        <span className="rt-register__text">
          <span className="rt-register__label">{kit.d.cart}</span>
          <span className="rt-register__hint">{hint}</span>
        </span>
        {total.priced ? <span className="rt-register__lcd">{kit.money(total.total)}</span> : null}
        {th ? (
          <span className="rt-register__meter" style={{ '--p': th.progress } as CSSProperties}>
            <i />
          </span>
        ) : null}
      </div>
      <div className="rt-panel__paper">
        <div className="rt-panel__scroll">
          <ReceiptBody kit={kit} table={table} part="list" onCashier={onCashier} />
        </div>
        {lines.length ? (
          <div className="rt-panel__pin">
            <ReceiptBody kit={kit} table={table} part="foot" onCashier={onCashier} />
          </div>
        ) : null}
      </div>
    </aside>
  );
}
