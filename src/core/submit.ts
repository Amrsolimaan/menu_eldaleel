/**
 * Pluggable submitters (plan §8.2 items 3–5), chosen by `ordering.mode`.
 *   WHATSAPP (today): `whatsapp` when `ordering.number` is present, plus `waiter`.
 *   absent / unknown: `waiter` only (view-only menu).
 *   future (P-ORD):  `server` + `waiter`; adding it changes no template.
 * Templates render one button per submitter returned by `submitters(ctx)`.
 * The WhatsApp text carries table, variant, extras, notes and the estimated
 * total for every template (I-8); it flushes the beacon `wa` block first.
 */
import { trackWhatsApp } from './beacon';
import type { CartLine } from './cart';
import { dictFor, formatMoney, formatNumber, pick, t } from './i18n';
import { cartTotal, lineUnit } from './pricing';
import type { MenuData } from './store';

export type MenuCtx = { menu: MenuData; table: number | null };
export type CartSnapshot = readonly CartLine[];
/** Config-driven fields (future `ordering.fields`); v1 renders none (G-14). */
export type FieldSpec = { id: string; kind: 'text' | 'phone' | 'choice'; required: boolean; options?: string[] };
export type FieldValues = Record<string, string>;
export type SubmitResult = { ok: true; url?: string; view?: 'waiter' } | { ok: false; error: 'EMPTY' | 'UNAVAILABLE' };

export interface Submitter {
  id: 'whatsapp' | 'waiter' | 'server';
  available(ctx: MenuCtx): boolean;
  fields(ctx: MenuCtx): FieldSpec[];
  submit(cart: CartSnapshot, values: FieldValues): Promise<SubmitResult>;
}

/**
 * wa.me needs the international number in digits. `00…` drops the prefix; a
 * local Egyptian mobile (`01…`, 11 digits) gets `20` (the POS market).
 */
export function waDigits(raw: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (/^01\d{9}$/.test(d)) d = '20' + d.slice(1);
  return d.length >= 8 && d.length <= 15 ? d : null;
}

/** The order text (active language), one line per cart line. */
export function orderText(ctx: MenuCtx, cart: CartSnapshot): string {
  const { menu, table } = ctx;
  const { index, lang } = menu;
  const dict = dictFor(index, lang);
  const num = (n: number) => formatNumber(n, index, lang);
  const head = index.place.name ?? '';
  const out = [table ? `${head}${head ? ' — ' : ''}${t(dict, 'table', { n: num(table) })}` : head].filter(Boolean);
  for (const l of cart) {
    let name: string;
    if (l.comboOfferId) {
      name = pick(index.offers.find((o) => o.id === l.comboOfferId)?.title, lang);
    } else {
      const it = menu.items[l.itemId];
      const v = it?.variants.find((x) => x.id === l.variantId);
      name = (it ? pick(it.name, lang) : '') + (v ? ` (${pick(v.name, lang)})` : '');
    }
    const unit = lineUnit(menu, l);
    out.push(`${num(l.qty)}× ${name}${unit !== null ? ` — ${formatMoney(unit * l.qty, index, lang)}` : ''}`);
    const extras = l.extraIds.map((x) => pick(index.extras.find((e) => e.id === x)?.name, lang)).filter(Boolean);
    if (extras.length) out.push(`   + ${t(dict, 'addons')}: ${extras.join(lang === 'ar' ? '، ' : ', ')}`);
    if (l.note) out.push(`   ${t(dict, 'note')}: ${l.note}`);
  }
  const total = cartTotal(menu, cart);
  if (total.priced) out.push(`${t(dict, 'total')}: ${formatMoney(total.total, index, lang)}`, t(dict, 'finalNote'));
  return out.join('\n');
}

function whatsapp(ctx: MenuCtx): Submitter {
  return {
    id: 'whatsapp',
    available: (c) => c.menu.index.ordering.mode === 'WHATSAPP' && !!waDigits(c.menu.index.ordering.number),
    fields: () => [],
    async submit(cart) {
      if (!cart.length) return { ok: false, error: 'EMPTY' };
      const digits = waDigits(ctx.menu.index.ordering.number);
      if (!digits) return { ok: false, error: 'UNAVAILABLE' };
      const total = cartTotal(ctx.menu, cart);
      trackWhatsApp(total.total, total.priced, [...cart]);
      const url = `https://wa.me/${digits}?text=${encodeURIComponent(orderText(ctx, cart))}`;
      // A `noopener` feature string makes window.open return null, so the
      // opener is cut by hand; a blocked pop-up falls back to navigation.
      const win = window.open(url, '_blank');
      if (win) win.opener = null;
      else window.location.href = url;
      return { ok: true, url };
    },
  };
}

/** Full-screen view for the waiter (no network); the template shows ui/waiter. */
const waiter: Submitter = {
  id: 'waiter',
  available: () => true,
  fields: () => [],
  async submit(cart) {
    return cart.length ? { ok: true, view: 'waiter' } : { ok: false, error: 'EMPTY' };
  },
};

/** The submitters this menu offers, in button order. */
export function submitters(ctx: MenuCtx): Submitter[] {
  const list = ctx.menu.index.ordering.mode === 'WHATSAPP' ? [whatsapp(ctx), waiter] : [waiter];
  return list.filter((s) => s.available(ctx));
}
