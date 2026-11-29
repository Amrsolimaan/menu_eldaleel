'use client';
/**
 * Toast (design L642–645, L2992): one status line, 1.6 s. `toast(msg)` from
 * anywhere; `<ToastHost />` renders it once per page.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

let current: { msg: string; n: number } | null = null;
const listeners = new Set<() => void>();

export function toast(msg: string): void {
  current = { msg, n: (current?.n ?? 0) + 1 };
  listeners.forEach((l) => l());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function ToastHost() {
  const t = useSyncExternalStore(subscribe, () => current, () => null);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!t) return;
    const raf = requestAnimationFrame(() => setShown(t.n));
    const timer = setTimeout(() => setShown(null), 1600);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [t]);
  return (
    <div className={`toast${t && shown === t.n ? ' is-shown' : ''}`} role="status">
      {t?.msg}
    </div>
  );
}
