'use client';
/**
 * Shared 2D detail-sheet media with variant image crossfade:
 * - Honours motion tiers (`full` = --dur-base, `lite` = --dur-fast, `none` = instant).
 * - Initial render emits one plain `<img>` (no enter fade, identical DOM to pre-VW).
 * - Resets error state per `src` so a failed variant photo never blocks another variant's photo.
 * - Callers keep the parent media container at a fixed 1:1 aspect ratio whenever
 *   any variant has a photo (CLS = 0 on image swap).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { readMotionTier, tokenMs } from '@/src/core/motion';
import type { Img } from '@/src/core/types';

/** Keep `-t.jpg` on Save-Data or 2g/slow-2g connections (plan §2.14). */
export function constrainedNetwork(): boolean {
  if (typeof navigator === 'undefined') return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || c.effectiveType === 'slow-2g' || c.effectiveType === '2g');
}

type SwapState = { cur: string | null; prev: string | null; animate: boolean };

export function SwapMedia({
  img,
  fallback,
  eager = true,
  small,
}: {
  img: Img | null;
  fallback: ReactNode;
  eager?: boolean;
  /** Override rendition choice; defaults to `constrainedNetwork()`. */
  small?: boolean;
}) {
  const useSmall = small ?? constrainedNetwork();
  const src = img ? (useSmall ? img.t : img.f) : null;
  const dim = useSmall ? 480 : 1080;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = src && failedSrc !== src ? src : null;

  const [swap, setSwap] = useState<SwapState>(() => ({ cur: activeSrc, prev: null, animate: false }));
  if (swap.cur !== activeSrc) {
    const tier = readMotionTier();
    setSwap({
      cur: activeSrc,
      prev: tier !== 'none' && activeSrc ? swap.cur : null,
      animate: tier !== 'none' && !!activeSrc,
    });
  }

  useEffect(() => {
    if (!swap.prev && !swap.animate) return;
    const tier = readMotionTier();
    const ms = tier === 'none' ? 0 : tokenMs(tier === 'full' ? '--dur-base' : '--dur-fast', tier === 'full' ? 260 : 180) + 60;
    const id = setTimeout(() => setSwap((s) => (s.prev || s.animate ? { ...s, prev: null, animate: false } : s)), ms);
    return () => clearTimeout(id);
  }, [swap.cur, swap.prev, swap.animate]);

  if (!activeSrc) return <>{fallback}</>;

  const done = () => setSwap((s) => (s.prev || s.animate ? { ...s, prev: null, animate: false } : s));
  return (
    <>
      {swap.prev ? (
        <img
          src={swap.prev}
          alt=""
          width={dim}
          height={dim}
          aria-hidden="true"
          data-prev="1"
          className="swap-img swap-img--prev"
        />
      ) : null}
      <img
        key={activeSrc}
        src={activeSrc}
        alt=""
        width={dim}
        height={dim}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={swap.animate ? 'swap-img swap-img--cur swap-img--in' : undefined}
        onAnimationEnd={swap.animate ? done : undefined}
        onError={() => setFailedSrc(activeSrc)}
      />
    </>
  );
}
