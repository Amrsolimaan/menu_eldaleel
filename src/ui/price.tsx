'use client';
/**
 * PriceTag + priceRoll (design L413–419, L537–538, L2398–2408, L2913–2920).
 * Prices come from core/pricing (display only); this file only formats.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { dictFor, formatNumber, currencyLabel } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import type { MenuData } from '@/src/core/store';

/** `{now, was?, from?}` from core/pricing displayPrice / unitPrice. */
export type PriceView = { now: number; was: number | null; from?: boolean };

export function PriceTag({ menu, price }: { menu: MenuData; price: PriceView }) {
  const { index, lang } = menu;
  const num = (n: number) => formatNumber(n, index, lang);
  return (
    <span className={`price${price.was !== null ? ' is-discounted' : ''}`}>
      {price.from ? <span className="price__from">{dictFor(index, lang).from}</span> : null}
      {price.was !== null ? <span className="price__old">{num(price.was)}</span> : null}
      <span className="price__num">{num(price.now)}</span>
      <span className="price__cur">{currencyLabel(index, lang)}</span>
    </span>
  );
}

/** priceRoll: the old text leaves upward, the new one enters from below (instant in the `none` tier). */
export function Roll({ text }: { text: string }) {
  const [shown, setShown] = useState<{ key: number; text: string }[]>([{ key: 0, text }]);
  const wrap = useRef<HTMLSpanElement>(null);
  const last = shown[shown.length - 1];
  if (last.text !== text) setShown([...shown.slice(-1), { key: last.key + 1, text }]);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el || shown.length < 2) return;
    const [oldEl, newEl] = Array.from(el.children) as HTMLElement[];
    const done = () => setShown((s) => s.slice(-1));
    if (readMotionTier() === 'none' || !oldEl?.animate) return done();
    const css = getComputedStyle(document.documentElement);
    const duration = parseFloat(css.getPropertyValue('--dur-roll')) || 280;
    const easing = css.getPropertyValue('--ease-out-soft').trim() || 'ease-out';
    oldEl.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], { duration, easing, fill: 'forwards' }).finished.then(done, done);
    newEl?.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration, easing });
  }, [shown]);

  return (
    <span className="roll" ref={wrap}>
      {shown.map((s) => (
        <span key={s.key}>{s.text}</span>
      ))}
    </span>
  );
}
