'use client';
/**
 * boutique bag, order card, staff view & WhatsApp (design.html L1577–1614,
 * JS L4347–4410):
 * - PaperBag (A12, M19–M21): fixed kraft bag SVG with count + espresso total
 *   pill; springs in on first add (D2) and shows after adding from the mirror
 *   (D1 / C-2).
 * - OrderSheet (A13): linen sheet with stitched dashed `.lx-card`, flat 1:1
 *   thumbs (D8), variant + extras options, offer saving line, shared Stepper,
 *   one core `cartTotal` (incl. extras, C-4/D3), SPEND_THRESHOLD meter using
 *   real reward text (D18), final note (D18), and pluggable `submitters(ctx)`
 *   (WhatsApp I-8 + StaffView).
 * - StaffView (A14): shared `WaiterView` styled in boutique espresso & brass,
 *   table or place name heading (no demo order number, D3), same core total.
 */
import type { CSSProperties } from 'react';
import { cartCount, update, useCart, type CartLine } from '@/src/core/cart';
import { cartTotal, extraPrice, lineUnit, round2, thresholds, unitPrice } from '@/src/core/pricing';
import { submitters } from '@/src/core/submit';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import { Stepper } from '@/src/ui/stepper';
import { WaiterView, type WaiterLine } from '@/src/ui/waiter';
import { GarmentArt, ObjectArt, PaperBagSvg } from './art';
import { bt } from './dict';
import { LxIcon, placeName, type Kit } from './kit';

function lineOptionsText(kit: Kit, line: CartLine): string {
  const { menu } = kit;
  const it = menu.items[line.itemId];
  const v = it?.variants.find((x) => x.id === line.variantId);
  const extras = line.extraIds
    .map((x) => kit.text(menu.index.extras.find((e) => e.id === x)?.name))
    .filter(Boolean);
  return [v ? kit.text(v.name) : null, ...extras].filter(Boolean).join(' · ');
}

/** Savings on one cart line from an active `offer_tl` (`was > now`). */
function lineSaving(kit: Kit, line: CartLine): number {
  if (line.comboOfferId) return 0;
  const it = kit.menu.items[line.itemId];
  if (!it) return 0;
  const p = unitPrice(kit.menu, it, line.variantId ?? null);
  if (!p || p.was === null || p.was <= p.now) return 0;
  return round2((p.was - p.now) * line.qty);
}

/** Total before offers (includes extras, matching `cartTotal`). */
function cartBeforeTotal(kit: Kit, lines: readonly CartLine[]): number {
  let sum = 0;
  for (const l of lines) {
    if (l.comboOfferId) {
      const u = lineUnit(kit.menu, l);
      if (u !== null) sum += u * l.qty;
      continue;
    }
    const it = kit.menu.items[l.itemId];
    const p = it ? unitPrice(kit.menu, it, l.variantId ?? null) : null;
    if (!p) continue;
    let base = p.was ?? p.now;
    for (const x of l.extraIds) {
      const xp = extraPrice(kit.menu, x);
      if (xp !== null) base += xp;
    }
    sum += base * l.qty;
  }
  return round2(sum);
}

/** Floating kraft PaperBag (A12, M19 spring entrance, M20/M21 drop + handles). */
export function PaperBag({
  kit,
  hidden,
  onOpen,
}: {
  kit: Kit;
  hidden: boolean;
  onOpen: () => void;
}) {
  const lines = useCart();
  const count = cartCount(lines);
  const { total, priced } = cartTotal(kit.menu, lines);
  const shown = lines.length > 0 && !hidden;
  return (
    <button
      type="button"
      className={`lx-bag${shown ? ' is-shown' : ''}`}
      id="lx-paper-bag"
      data-component="PaperBag"
      data-anim="bagDrop"
      aria-label={kit.d.bag}
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      onClick={onOpen}
    >
      <PaperBagSvg />
      <span className="lx-bag__count">{kit.num(count)}</span>
      {priced ? <span className="lx-bag__total">{kit.money(total)}</span> : null}
    </button>
  );
}

function LineThumb({ kit, line }: { kit: Kit; line: CartLine }) {
  const it = kit.menu.items[line.itemId];
  if (!it) return null;
  const v = it.variants.find((x) => x.id === line.variantId);
  const img = v?.hideImg ? null : (v?.img ?? it.img);
  const tint = kit.tint(it.cat);
  const drawer = kit.isDrawer(it.cat);
  return (
    <div className="lx-line__thumb is-flat">
      {img ? (
        <img src={img.t} alt="" width={480} height={480} loading="lazy" decoding="async" />
      ) : drawer ? (
        <ObjectArt tint={tint} color={v?.color ?? null} />
      ) : (
        <GarmentArt tint={tint} color={v?.color ?? null} />
      )}
    </div>
  );
}

/** OrderSheet (A13): stitched linen card (bottom sheet on phone, 420px side drawer on tablet D22). */
export function OrderSheet({
  kit,
  open,
  table,
  onClose,
  onStaff,
}: {
  kit: Kit;
  open: boolean;
  table: number | null;
  onClose: () => void;
  onStaff: () => void;
}) {
  const lines = useCart();
  const { menu, d, num, money } = kit;
  const count = cartCount(lines);
  const totals = cartTotal(menu, lines);
  const before = cartBeforeTotal(kit, lines);
  const saved = round2(Math.max(0, before - totals.total));
  const thr = thresholds(menu, lines)[0] ?? null;
  const rewardText = thr
    ? (thr.offer.spend?.reward.external ??
      (thr.offer.spend?.reward.item ? kit.text(menu.items[thr.offer.spend.reward.item]?.name) : null) ??
      d.thrGift)
    : null;
  const subs = submitters({ menu, table });

  const runSub = async (id: 'whatsapp' | 'waiter' | 'server') => {
    const s = subs.find((x) => x.id === id);
    if (!s) return;
    const res = await s.submit(lines, {});
    if (res.ok && res.view === 'waiter') {
      onClose();
      onStaff();
    }
  };

  return (
    <Sheet open={open} onClose={onClose} label={d.bag} plain className="lx-sheet lx-sheet--order" closeLabel={d.close}>
      <div className="lx-sheet__head">
        <h2>
          {d.bag} ({num(count)})
        </h2>
      </div>
      <div className="sheet__scroll lx-sheet__scroll">
        {lines.length === 0 ? (
          <p className="lx-empty">{d.bagEmpty}</p>
        ) : (
          <div className="lx-card" data-component="OrderCard">
            {lines.map((l) => {
              const it = menu.items[l.itemId];
              const name = l.comboOfferId
                ? kit.text(menu.index.offers.find((o) => o.id === l.comboOfferId)?.title)
                : it
                  ? kit.text(it.name)
                  : '';
              const unit = lineUnit(menu, l);
              const lineSum = unit !== null ? money(round2(unit * l.qty)) : '';
              const opts = lineOptionsText(kit, l);
              const lineSave = lineSaving(kit, l);
              return (
                <div key={l.key} className="lx-line">
                  <LineThumb kit={kit} line={l} />
                  <span className="lx-line__name">{name}</span>
                  {lineSum ? <span className="lx-line__sum">{lineSum}</span> : null}
                  {opts || lineSave > 0 ? (
                    <span className="lx-line__opts">
                      {opts}
                      {lineSave > 0 ? (
                        <span className="lx-line__save">
                          {d.offerWord}: -{money(lineSave)}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                  <Stepper
                    value={l.qty}
                    display={num(l.qty)}
                    min={1}
                    label={name}
                    minusLabel={d.less}
                    plusLabel={d.more}
                    removeAtMin={d.remove}
                    onChange={(q) => update(l.key, q)}
                  />
                </div>
              );
            })}

            {totals.priced ? (
              <div className="lx-sum">
                {saved > 0 ? (
                  <>
                    <div>
                      <span>{d.subtotal}</span>
                      <s>{money(before)}</s>
                    </div>
                    <div className="is-save">
                      <span>{d.saved}</span>
                      <span>-{money(saved)}</span>
                    </div>
                  </>
                ) : null}
                <div className="is-total">
                  <span>{d.total}</span>
                  <span>{money(totals.total)}</span>
                </div>
              </div>
            ) : null}

            {thr && rewardText ? (
              <div className={`lx-meter${thr.reached ? ' is-done' : ''}`} data-component="ThresholdMeter">
                <span>
                  {thr.reached
                    ? bt(d, 'thrDone', { x: rewardText })
                    : bt(d, 'thrLeft', { v: money(thr.remaining), x: rewardText })}
                </span>
                <i>
                  <span style={{ '--p': thr.progress } as CSSProperties} />
                </i>
              </div>
            ) : null}

            <p className="lx-hint lx-card__note">{d.finalNote}</p>
          </div>
        )}
      </div>
      {lines.length > 0 ? (
        <div className="lx-sheet__foot">
          {subs.map((s) =>
            s.id === 'whatsapp' ? (
              <button key={s.id} type="button" className="lx-btn lx-btn--wa" onClick={() => void runSub('whatsapp')}>
                <Icon id="i-whatsapp" />
                {d.sendWa}
              </button>
            ) : s.id === 'waiter' ? (
              <button key={s.id} type="button" className="lx-btn lx-btn--line" onClick={() => void runSub('waiter')}>
                <LxIcon id="lx-show" />
                {d.showStaff}
              </button>
            ) : null,
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

/** Pinned desktop order panel (G7 / D22, >= 1100px): kraft bag head + scrolling stitched card + pinned totals & actions. */
export function OrderPanel({
  kit,
  table,
  onStaff,
}: {
  kit: Kit;
  table: number | null;
  onStaff: () => void;
}) {
  const lines = useCart();
  const { menu, d, num, money } = kit;
  const count = cartCount(lines);
  const totals = cartTotal(menu, lines);
  const before = cartBeforeTotal(kit, lines);
  const saved = round2(Math.max(0, before - totals.total));
  const thr = thresholds(menu, lines)[0] ?? null;
  const rewardText = thr
    ? (thr.offer.spend?.reward.external ??
      (thr.offer.spend?.reward.item ? kit.text(menu.items[thr.offer.spend.reward.item]?.name) : null) ??
      d.thrGift)
    : null;
  const subs = submitters({ menu, table });

  const runSub = async (id: 'whatsapp' | 'waiter' | 'server') => {
    const s = subs.find((x) => x.id === id);
    if (!s) return;
    const res = await s.submit(lines, {});
    if (res.ok && res.view === 'waiter') onStaff();
  };

  return (
    <aside className="lx-panel" aria-label={d.bag} data-component="OrderPanel">
      <div className="lx-panel__head">
        <div className="lx-panel__bag" id="lx-panel-bag" aria-hidden="true">
          <PaperBagSvg />
          <span className="lx-panel__count">{num(count)}</span>
        </div>
        <div className="lx-panel__meta">
          <h2>
            {d.bag} ({num(count)})
          </h2>
          {totals.priced && lines.length > 0 ? <b className="lx-panel__total">{money(totals.total)}</b> : null}
        </div>
      </div>
      {thr && rewardText ? (
        <div className={`lx-meter lx-panel__meter${thr.reached ? ' is-done' : ''}`} data-component="ThresholdMeter">
          <span>
            {thr.reached
              ? bt(d, 'thrDone', { x: rewardText })
              : bt(d, 'thrLeft', { v: money(thr.remaining), x: rewardText })}
          </span>
          <i>
            <span style={{ '--p': thr.progress } as CSSProperties} />
          </i>
        </div>
      ) : null}
      <div className="lx-panel__scroll">
        {lines.length === 0 ? (
          <p className="lx-empty">{d.bagEmpty}</p>
        ) : (
          <div className="lx-card lx-panel__card" data-component="OrderCard">
            {lines.map((l) => {
              const it = menu.items[l.itemId];
              const name = l.comboOfferId
                ? kit.text(menu.index.offers.find((o) => o.id === l.comboOfferId)?.title)
                : it
                  ? kit.text(it.name)
                  : '';
              const unit = lineUnit(menu, l);
              const lineSum = unit !== null ? money(round2(unit * l.qty)) : '';
              const opts = lineOptionsText(kit, l);
              const lineSave = lineSaving(kit, l);
              return (
                <div key={l.key} className="lx-line">
                  <LineThumb kit={kit} line={l} />
                  <span className="lx-line__name">{name}</span>
                  {lineSum ? <span className="lx-line__sum">{lineSum}</span> : null}
                  {opts || lineSave > 0 ? (
                    <span className="lx-line__opts">
                      {opts}
                      {lineSave > 0 ? (
                        <span className="lx-line__save">
                          {d.offerWord}: -{money(lineSave)}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                  <Stepper
                    value={l.qty}
                    display={num(l.qty)}
                    min={1}
                    label={name}
                    minusLabel={d.less}
                    plusLabel={d.more}
                    removeAtMin={d.remove}
                    onChange={(q) => update(l.key, q)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
      {lines.length > 0 ? (
        <div className="lx-panel__foot">
          {totals.priced ? (
            <div className="lx-sum">
              {saved > 0 ? (
                <>
                  <div>
                    <span>{d.subtotal}</span>
                    <s>{money(before)}</s>
                  </div>
                  <div className="is-save">
                    <span>{d.saved}</span>
                    <span>-{money(saved)}</span>
                  </div>
                </>
              ) : null}
              <div className="is-total">
                <span>{d.total}</span>
                <span>{money(totals.total)}</span>
              </div>
            </div>
          ) : null}
          <p className="lx-hint lx-card__note">{d.finalNote}</p>
          <div className="lx-panel__acts">
            {subs.map((s) =>
              s.id === 'whatsapp' ? (
                <button key={s.id} type="button" className="lx-btn lx-btn--wa" onClick={() => void runSub('whatsapp')}>
                  <Icon id="i-whatsapp" />
                  {d.sendWa}
                </button>
              ) : s.id === 'waiter' ? (
                <button key={s.id} type="button" className="lx-btn lx-btn--line" onClick={() => void runSub('waiter')}>
                  <LxIcon id="lx-show" />
                  {d.showStaff}
                </button>
              ) : null,
            )}
          </div>
        </div>
      ) : null}
    </aside>
  );
}

/** StaffView (A14): full-screen espresso & brass order card for store staff (D3, D18). */
export function StaffView({
  kit,
  table,
  onClose,
}: {
  kit: Kit;
  table: number | null;
  onClose: () => void;
}) {
  const lines = useCart();
  const { menu, d, num, money } = kit;
  const totals = cartTotal(menu, lines);
  const heading = table ? bt(d, 'table', { n: num(table) }) : placeName(menu);
  const rows: WaiterLine[] = lines.map((l) => {
    const it = menu.items[l.itemId];
    const name = l.comboOfferId
      ? kit.text(menu.index.offers.find((o) => o.id === l.comboOfferId)?.title)
      : it
        ? kit.text(it.name)
        : '';
    return {
      key: l.key,
      qty: `${num(l.qty)}×`,
      name,
      opts: lineOptionsText(kit, l) || undefined,
    };
  });
  return (
    <WaiterView
      heading={heading}
      sub={d.staffSub}
      lines={rows}
      totalLabel={d.total}
      total={totals.priced ? money(totals.total) : null}
      backLabel={d.back}
      className="lx-waiter"
      onClose={onClose}
    />
  );
}
