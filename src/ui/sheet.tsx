'use client';
/**
 * Sheet base (design L480–504, L2588–2618) with the I-7 dialog behaviour:
 * focus moves into the sheet and is trapped there, the page behind is
 * `inert`, Escape and the backdrop close it, focus returns to the opener,
 * and the top zone can be dragged down to close (> 110 px, as the design).
 * Motion by tier: full / lite slide up (the 3D photo flap of the item sheet
 * is W4, plan §7.3.2); none fades in --dur-fast.
 * A template may restyle a sheet (e.g. as a centered dialog on wide
 * screens) through `className` and three CSS properties on the sheet:
 * `--sheet-from` (enter transform), `--sheet-to` (exit transform) and
 * `--sheet-fade` (start / end opacity). Unset = the bottom sheet above.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { readMotionTier } from '@/src/core/motion';
import { Icon } from './icon';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function tok(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
const ms = (name: string, fallback: number) => parseFloat(tok(name, '')) || fallback;

/** Enter / exit keyframe values from the sheet's own CSS; defaults = bottom sheet. */
function motionOf(s: HTMLElement) {
  const cs = getComputedStyle(s);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  const fade = parseFloat(v('--sheet-fade', '1'));
  return { from: v('--sheet-from', 'translateY(100%)'), to: v('--sheet-to', 'translateY(105%)'), fade: Number.isFinite(fade) ? fade : 1 };
}

/** Marks the page behind every open sheet inert (elements with `data-app-root`). */
function setInert(on: boolean) {
  document.querySelectorAll<HTMLElement>('[data-app-root]').forEach((el) => {
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  });
  document.body.classList.toggle('is-locked', on);
}

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Accessible name of the dialog. */
  label: string;
  /** Plain sheets (no photo on top): neutral grab handle. */
  plain?: boolean;
  /** Extra class on the sheet element (template styling hook). */
  className?: string;
  closeLabel: string;
  children: ReactNode;
};

export function Sheet({ open, onClose, label, plain, className, closeLabel, children }: SheetProps) {
  const [mounted, setMounted] = useState(open);
  const sheet = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  if (open && !mounted) setMounted(true);

  // open: lock + inert + focus + unfold
  useLayoutEffect(() => {
    if (!open || !mounted) return;
    const s = sheet.current;
    const b = backdrop.current;
    if (!s || !b) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    setInert(true);
    s.focus({ preventScroll: true });
    const dur = ms('--dur-sheet', 480);
    const tier = readMotionTier();
    b.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: dur * 0.6, fill: 'forwards' });
    if (tier === 'none') s.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--dur-fast', 180) });
    else {
      const m = motionOf(s);
      s.animate?.([{ transform: m.from, opacity: m.fade }, { transform: 'translateY(0)', opacity: 1 }], { duration: dur, easing: tok('--ease-out-soft', 'ease-out') });
    }
  }, [open, mounted]);

  // close: fold, then unmount and give focus back
  useEffect(() => {
    if (open || !mounted) return;
    const s = sheet.current;
    const b = backdrop.current;
    const finish = () => {
      setMounted(false);
      setInert(false);
      returnTo.current?.focus?.({ preventScroll: true });
    };
    if (!s || !b || readMotionTier() === 'none' || !s.animate) return finish();
    const dur = ms('--dur-base', 260);
    b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, fill: 'forwards' });
    const from = s.style.transform || 'translateY(0)';
    const m = motionOf(s);
    s.animate([{ transform: from, opacity: 1 }, { transform: m.to, opacity: m.fade }], { duration: dur, easing: tok('--ease-in', 'ease-in'), fill: 'forwards' }).finished.then(finish, finish);
  }, [open, mounted]);

  // a sheet unmounted while open (navigation) must not leave the page inert
  useEffect(() => () => setInert(false), []);

  const onKey = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !sheet.current) return;
      const list = Array.from(sheet.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onClose],
  );

  // drag the top zone down to close
  const drag = useRef<{ y0: number; dy: number } | null>(null);
  const onDown = (e: PointerEvent) => {
    drag.current = { y0: e.clientY, dy: 0 };
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (sheet.current) sheet.current.style.transition = 'none';
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !sheet.current) return;
    d.dy = Math.max(0, e.clientY - d.y0);
    sheet.current.style.transform = `translateY(${d.dy}px)`;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    const s = sheet.current;
    if (!d || !s) return;
    s.style.transition = `transform ${tok('--dur-base', '260ms')} ${tok('--ease-out-soft', 'ease-out')}`;
    if (d.dy > 110) onClose();
    else s.style.transform = '';
  };

  if (!mounted) return null;
  return createPortal(
    <>
      <div className="sheet-backdrop" ref={backdrop} onClick={onClose} />
      <div className={`sheet${plain ? ' sheet--plain' : ''}${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={sheet} onKeyDown={onKey}>
        <div className="sheet__drag-zone" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        <span className="sheet__grab" aria-hidden="true" />
        <button type="button" className="icon-btn sheet__close" aria-label={closeLabel} onClick={onClose}>
          <Icon id="i-close" />
        </button>
        {children}
      </div>
    </>,
    document.body,
  );
}
