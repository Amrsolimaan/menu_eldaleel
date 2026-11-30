'use client';
/**
 * Motion tiers `full | lite | none` (plan §7.3.1, owner decision 17), client
 * side. The detector lives in core/boot.ts (it must be importable by the
 * server layout, which stringifies it into the inline boot script); the boot
 * script applies the first tier before paint, `watchMotionTier()` keeps it
 * current and `useMotionTier()` exposes it to components.
 */
import { useSyncExternalStore } from 'react';
import { detectMotionTier, type MotionEnv, type MotionTier } from './boot';

export type { MotionTier } from './boot';

const ATTR = 'data-motion';

export function readMotionTier(): MotionTier {
  if (typeof document === 'undefined') return 'full';
  const v = document.documentElement.getAttribute(ATTR);
  return v === 'lite' || v === 'none' ? v : 'full';
}

/** Re-evaluates the tier when reduced-motion or the connection changes. Returns a cleanup. */
export function watchMotionTier(): () => void {
  const env = window as unknown as MotionEnv & Window;
  const apply = () => document.documentElement.setAttribute(ATTR, detectMotionTier(env));
  apply();
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', apply);
  const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
  conn?.addEventListener?.('change', apply);
  return () => {
    mq.removeEventListener('change', apply);
    conn?.removeEventListener?.('change', apply);
  };
}

function subscribe(onChange: () => void): () => void {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: [ATTR] });
  return () => mo.disconnect();
}

/** Parses a CSS time value (`820ms` or minified `.82s`) into milliseconds. */
export function cssMs(raw: string, fallback: number): number {
  const s = raw.trim().toLowerCase();
  const n = parseFloat(s);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return s.endsWith('s') && !s.endsWith('ms') ? n * 1000 : n;
}

/** Reads a `--dur-*` CSS custom property from `:root` in milliseconds (handles `ms` and minified `s`). */
export function tokenMs(name: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback;
  return cssMs(getComputedStyle(document.documentElement).getPropertyValue(name), fallback);
}

/** Current tier for components (server render: `full`, corrected after hydration). */
export function useMotionTier(): MotionTier {
  return useSyncExternalStore(subscribe, readMotionTier, () => 'full');
}
