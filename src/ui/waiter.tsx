'use client';
/**
 * WaiterView base (design L561–571, L2713–2728): the full-screen order for
 * the staff, no network. W4 wires it to the picks sheet (core/submit
 * `waiter`). Without a table the heading is the place name (G-30).
 */
import { useEffect, useRef } from 'react';
import { readMotionTier, tokenMs } from '@/src/core/motion';

export type WaiterLine = { key: string; qty: string; name: string; opts?: string };

export function WaiterView({
  heading,
  sub,
  lines,
  totalLabel,
  total,
  backLabel,
  className,
  onClose,
}: {
  heading: string;
  sub: string;
  lines: WaiterLine[];
  totalLabel: string;
  /** null = no priced total to show. */
  total: string | null;
  backLabel: string;
  className?: string;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    document.body.classList.add('is-locked');
    el?.focus({ preventScroll: true });
    if (el?.animate && readMotionTier() !== 'none') {
      const css = getComputedStyle(document.documentElement);
      const ease = getComputedStyle(el).getPropertyValue('--waiter-ease').trim() || css.getPropertyValue('--ease-out-soft').trim() || 'ease-out';
      el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], {
        duration: tokenMs('--dur-base', 260),
        easing: ease,
      });
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('is-locked');
    };
  }, [onClose]);
  return (
    <div className={`waiter${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-label={heading} tabIndex={-1} ref={root}>
      <div className="waiter__inner">
        <div className="waiter__table">{heading}</div>
        <p className="waiter__sub">{sub}</p>
        <ul className="waiter__list">
          {lines.map((l) => (
            <li key={l.key}>
              <b>{l.qty}</b>
              <span>
                {l.name}
                {l.opts ? <small>{l.opts}</small> : null}
              </span>
            </li>
          ))}
        </ul>
        {total !== null ? (
          <div className="waiter__total">
            <span>{totalLabel}</span>
            <span>{total}</span>
          </div>
        ) : null}
      </div>
      <div className="waiter__close">
        <button type="button" className="btn waiter__back" onClick={onClose}>
          {backLabel}
        </button>
      </div>
    </div>
  );
}
