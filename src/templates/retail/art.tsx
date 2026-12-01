'use client';
/**
 * retail generated drawings (design.html, 2D only; products are never 3D):
 * - Starburst (L3272–3277): the 28-point red sale star with its text; the
 *   gift / threshold / competition faces carry a sprite icon instead of the
 *   design's 🚚 emoji (I-6, owner D8).
 * - PackArt (L3403–3420): the pack drawing of a product without a photo. Owner
 *   D10: one generic kind for every product (the design's `box`), labelled
 *   with the first word(s) of the name; owner D11: tinted by a brand-derived
 *   tone per aisle index (tokens --rt-pack-N*). Fills come from CSS classes
 *   (plan §7.2.5 rule 5), never from JS strings.
 */
import { useLayoutEffect, useRef } from 'react';
import { packLabel } from './kit';

const PTS = Array.from({ length: 28 }, (_, i) => {
  const r = i % 2 ? 41 : 50;
  const a = (i / 28) * Math.PI * 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

export type BurstFace = { big?: string; sub?: string; icon?: string; ink?: boolean };

export function Starburst({ face, cls = '' }: { face: BurstFace; cls?: string }) {
  return (
    <span className={`rt-burst${face.ink ? ' rt-burst--ink' : ''}${cls ? ` ${cls}` : ''}`} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <polygon points={PTS} />
        {face.icon ? (
          <use className="rt-burst__ic" href={`#${face.icon}`} x="31" y={face.sub ? 22 : 31} width="38" height="38" />
        ) : (
          <text x="50" y={face.sub ? 53 : 58} textAnchor="middle">
            {face.big}
          </text>
        )}
        {face.sub ? (
          <text className="sub" x="50" y="70" textAnchor="middle">
            {face.sub}
          </text>
        ) : null}
      </svg>
    </span>
  );
}

/** design `fit()`: the label font shrinks so the name stays inside the label. */
const fit = (len: number, w: number, fs: number) => Math.min(fs, (w - 5) / Math.max(1, len * 0.52));

/** PackArt `box` (design L3382): floor shadow, lid, body, rule, white label with the short name. */
export function PackArt({ name, tint, big }: { name: string; tint: number; big?: boolean }) {
  const lbl = packLabel(name);
  const fs = fit(Array.from(lbl).length, 40, 7.5);
  const text = useRef<SVGTextElement>(null);
  // design fit() estimates 0.52 em per letter, too narrow for bold Arabic: measure, and shrink only if the name would leave the label
  useLayoutEffect(() => {
    const measure = () => {
      const t = text.current;
      if (!t || typeof t.getComputedTextLength !== 'function') return;
      // width at the size now on screen, scaled back to the design size (no write-then-read)
      const cur = parseFloat(t.getAttribute('font-size') ?? '') || fs;
      const w = (t.getComputedTextLength() * fs) / cur;
      if (!w) return;
      const next = w > 35 ? (fs * 35) / w : fs;
      t.setAttribute('font-size', next.toFixed(2));
      t.setAttribute('y', (48 + 11 + next / 3).toFixed(2));
    };
    // sections off screen (content-visibility: auto) measure 0: measure when the pack first shows, and after the fonts load
    let live = true;
    const el = text.current?.ownerSVGElement ?? null;
    const io = el && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((es) => {
          if (!es.some((e) => e.isIntersecting)) return;
          measure();
          io?.disconnect();
        })
      : null;
    if (io && el) io.observe(el);
    else measure();
    document.fonts?.ready.then(() => live && measure(), () => {});
    return () => {
      live = false;
      io?.disconnect();
    };
  }, [fs, lbl]);
  return (
    <div className={`rt-pack${big ? ' rt-pack--big' : ''}`} data-tint={tint} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <ellipse className="rt-pk-shadow" cx="50" cy="93" rx="27" ry="3.6" />
        <path className="rt-pk-lt" d="M24 26l6-8h40l6 8z" />
        <rect className="rt-pk-c" x="24" y="26" width="52" height="64" rx="4" />
        <path className="rt-pk-rule" d="M24 34h52" strokeWidth="2" />
        <rect className="rt-pk-label" x="30" y="48" width="40" height="22" rx="3" />
        <text ref={text} className="rt-pk-text" x="50" y={48 + 11 + fs / 3} textAnchor="middle" fontSize={fs.toFixed(2)}>
          {lbl}
        </text>
      </svg>
    </div>
  );
}
