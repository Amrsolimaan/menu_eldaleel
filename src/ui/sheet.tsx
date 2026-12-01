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
 * `--sheet-fade` (start / end opacity), and optionally `--sheet-ease-open` /
 * `--sheet-ease-close` (enter / exit easing). Unset = the bottom sheet above.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cssMs, readMotionTier, tokenMs } from '@/src/core/motion';
import { Icon } from './icon';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const INTERACTIVE = 'a, button, input, select, textarea, label';

function tok(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
const ms = (name: string, fallback: number) => tokenMs(name, fallback);

/** Enter / exit keyframe values from the sheet's own CSS; defaults = bottom sheet. */
function motionOf(s: HTMLElement) {
  const cs = getComputedStyle(s);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  const fade = parseFloat(v('--sheet-fade', '1'));
  const durOpen = cs.getPropertyValue('--sheet-dur-open').trim();
  return {
    from: v('--sheet-from', 'translateY(100%)'),
    to: v('--sheet-to', 'translateY(105%)'),
    fade: Number.isFinite(fade) ? fade : 1,
    // optional duration & easings of the template's own design (e.g. retail receiptPrint 950ms steps(16, end)); unset = shared defaults
    openDur: durOpen ? cssMs(durOpen, 480) : null,
    open: v('--sheet-ease-open', '') || tok('--ease-out-soft', 'ease-out'),
    close: v('--sheet-ease-close', '') || tok('--ease-in', 'ease-in'),
  };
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
  /** Omit the corner close button (backdrop tap, Escape and drag-down still close). */
  hideClose?: boolean;
  /** Extra class on the sheet element (template styling hook). */
  className?: string;
  closeLabel?: string;
  children: ReactNode;
};

export function Sheet({ open, onClose, label, plain, hideClose, className, closeLabel, children }: SheetProps) {
  const [mounted, setMounted] = useState(open);
  const sheet = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const dragZone = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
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
    s.style.transform = '';
    s.style.transition = '';
    b.style.transition = '';
    b.style.opacity = '1';
    const dur = ms('--dur-sheet', 480);
    const tier = readMotionTier();
    b.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: dur * 0.6 });
    if (tier === 'none') s.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--dur-fast', 180) });
    else {
      const m = motionOf(s);
      s.animate?.([{ transform: m.from, opacity: m.fade }, { transform: 'translateY(0)', opacity: 1 }], { duration: m.openDur ?? dur, easing: m.open });
    }
  }, [open, mounted]);

  // close: fold, then unmount and give focus back
  useEffect(() => {
    if (open || !mounted) return;
    let cancelled = false;
    const s = sheet.current;
    const b = backdrop.current;
    if (s && document.activeElement instanceof HTMLElement && s.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    const finish = () => {
      if (cancelled) return;
      setMounted(false);
      setInert(false);
      returnTo.current?.focus?.({ preventScroll: true });
    };
    if (!s || !b || readMotionTier() === 'none' || !s.animate) return finish();
    const dur = ms('--dur-base', 260);
    const curOpacity = parseFloat(getComputedStyle(b).opacity);
    b.style.transition = '';
    const bAnim = b.animate([{ opacity: Number.isFinite(curOpacity) ? curOpacity : 1 }, { opacity: 0 }], { duration: dur, fill: 'forwards' });
    const from = s.style.transform || 'translateY(0)';
    s.style.transition = '';
    const m = motionOf(s);
    const sAnim = s.animate([{ transform: from, opacity: 1 }, { transform: m.to, opacity: m.fade }], { duration: dur, easing: m.close, fill: 'forwards' });
    sAnim.finished.then(finish, finish);
    return () => {
      cancelled = true;
      bAnim.cancel();
      sAnim.cancel();
    };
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

  // shared drag-down helpers (bottom sheets only; disabled when drag zone is hidden)
  const canDrag = useCallback(() => {
    const z = dragZone.current;
    return !!z && getComputedStyle(z).display !== 'none';
  }, []);

  const applyDrag = useCallback((dy: number) => {
    const s = sheet.current;
    const b = backdrop.current;
    if (!s) return;
    s.style.transition = 'none';
    s.style.transform = `translateY(${dy}px)`;
    if (b) {
      b.style.transition = 'none';
      const h = Math.max(240, s.offsetHeight * 1.1);
      b.style.opacity = String(Math.max(0.15, 1 - dy / h));
    }
  }, []);

  const finishDrag = useCallback((dy: number, t0: number, lastDir: number) => {
    const s = sheet.current;
    const b = backdrop.current;
    if (!s) return;
    const vy = dy / Math.max(1, performance.now() - t0);
    if (dy > 90 || (dy > 30 && vy > 0.45 && lastDir >= 0)) {
      onCloseRef.current();
      return;
    }
    const dur = tok('--dur-base', '260ms');
    const ease = tok('--ease-out-soft', 'ease-out');
    s.style.transition = `transform ${dur} ${ease}`;
    s.style.transform = '';
    if (b) {
      b.style.transition = `opacity ${dur} ${ease}`;
      b.style.opacity = '1';
    }
  }, []);

  // touch drag-down anywhere on the sheet (grab zone always; body when scrolled to top)
  useEffect(() => {
    if (!mounted) return;
    const s = sheet.current;
    if (!s) return;
    let d: { x0: number; y0: number; t0: number; dy: number; lastDir: number; inZone: boolean; scrollEl: HTMLElement | null; locked: 'drag' | 'scroll' | null } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || !canDrag()) return;
      const t = e.touches[0];
      const inZone = !!dragZone.current?.contains(e.target as Node);
      const scrollEl = s.querySelector<HTMLElement>('.sheet__scroll');
      d = { x0: t.clientX, y0: t.clientY, t0: performance.now(), dy: 0, lastDir: 0, inZone, scrollEl, locked: null };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!d) return;
      if (e.touches.length > 1) {
        if (d.locked === 'drag') finishDrag(0, d.t0, -1);
        d = null;
        return;
      }
      const t = e.touches[0];
      if (d.locked === null) {
        const dx = t.clientX - d.x0;
        const dy = t.clientY - d.y0;
        const th = d.inZone ? 3 : 7;
        if (Math.abs(dx) < th && Math.abs(dy) < th) return;
        const atTop = d.inZone || !d.scrollEl || d.scrollEl.scrollTop <= 0;
        if (dy > 0 && dy > Math.abs(dx) && atTop) {
          d.locked = 'drag';
          d.y0 = t.clientY;
          d.t0 = performance.now();
        } else {
          d.locked = 'scroll';
          return;
        }
      }
      if (d.locked === 'drag') {
        e.preventDefault();
        const next = Math.max(0, t.clientY - d.y0);
        d.lastDir = next - d.dy;
        d.dy = next;
        applyDrag(next);
      }
    };
    const onTouchEnd = () => {
      if (!d) return;
      const cur = d;
      d = null;
      if (cur.locked === 'drag') finishDrag(cur.dy, cur.t0, cur.lastDir);
    };
    s.addEventListener('touchstart', onTouchStart, { passive: true });
    s.addEventListener('touchmove', onTouchMove, { passive: false });
    s.addEventListener('touchend', onTouchEnd, { passive: true });
    s.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      s.removeEventListener('touchstart', onTouchStart);
      s.removeEventListener('touchmove', onTouchMove);
      s.removeEventListener('touchend', onTouchEnd);
      s.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [mounted, canDrag, applyDrag, finishDrag]);

  // mouse / pen drag-down (grab zone immediately; non-interactive body when scrolled to top)
  const pDrag = useRef<{ id: number; x0: number; y0: number; t0: number; dy: number; lastDir: number; active: boolean } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0 || !canDrag()) return;
    const s = sheet.current;
    if (!s) return;
    const inZone = !!dragZone.current?.contains(e.target as Node);
    if (!inZone) {
      if ((e.target as Element).closest(INTERACTIVE)) return;
      const scrollEl = s.querySelector<HTMLElement>('.sheet__scroll');
      if (scrollEl && scrollEl.scrollTop > 0) return;
    }
    pDrag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), dy: 0, lastDir: 0, active: inZone };
    if (inZone) {
      e.preventDefault();
      s.setPointerCapture?.(e.pointerId);
      s.style.transition = 'none';
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = pDrag.current;
    const s = sheet.current;
    if (!d || !s || e.pointerId !== d.id) return;
    if (!d.active) {
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (dy > 0 && dy > Math.abs(dx)) {
        d.active = true;
        d.y0 = e.clientY;
        d.t0 = performance.now();
        s.setPointerCapture?.(e.pointerId);
        window.getSelection?.()?.removeAllRanges?.();
      } else {
        pDrag.current = null;
        return;
      }
    }
    const next = Math.max(0, e.clientY - d.y0);
    d.lastDir = next - d.dy;
    d.dy = next;
    applyDrag(next);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = pDrag.current;
    if (!d || e.pointerId !== d.id) return;
    pDrag.current = null;
    if (d.active && d.dy > 0) finishDrag(d.dy, d.t0, d.lastDir);
  };

  if (!mounted) return null;
  return createPortal(
    <>
      <div className="sheet-backdrop" ref={backdrop} onClick={onClose} />
      <div
        className={`sheet${plain ? ' sheet--plain' : ''}${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        ref={sheet}
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="sheet__drag-zone" ref={dragZone} />
        <span className="sheet__grab" aria-hidden="true" />
        {!hideClose ? (
          <button type="button" className="icon-btn sheet__close" aria-label={closeLabel} onClick={onClose}>
            <Icon id="i-close" />
          </button>
        ) : null}
        {children}
      </div>
    </>,
    document.body,
  );
}
