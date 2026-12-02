'use client';
/**
 * boutique generated drawings (design.html L4103–4148, 2D only):
 * - LxDefs: shared SVG linearGradients (wood, chrome, cloth folds, drop, kraft)
 *   rendered once per page; every stop color reads a CSS token.
 * - WoodenHanger: wooden hanger with chrome hook (L4112–4116).
 * - GarmentArt: photo-less rail garment (`top` shape, D29) tinted by compartment
 *   index or by the selected swatch colour.
 * - ObjectArt: photo-less accessory drawer item (`bag` shape, D29).
 * - PaperBagSvg: kraft paper bag with rope handles (L4147–4148).
 */
import type { CSSProperties } from 'react';

export function LxDefs() {
  return (
    <svg className="lx-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <linearGradient id="lxWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--lx-wood-hi)" />
          <stop offset=".45" stopColor="var(--lx-wood-mid)" />
          <stop offset="1" stopColor="var(--lx-wood-lo)" />
        </linearGradient>
        <linearGradient id="lxChrome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--lx-chrome-hi)" />
          <stop offset=".45" stopColor="var(--lx-chrome-mid)" />
          <stop offset=".6" stopColor="var(--lx-chrome-3)" />
          <stop offset="1" stopColor="var(--lx-chrome-lo)" />
        </linearGradient>
        <linearGradient id="lxFold" x1="0" x2="1">
          <stop offset="0" stopColor="var(--lx-fold-a)" />
          <stop offset=".18" stopColor="var(--lx-fold-a)" stopOpacity="0" />
          <stop offset=".5" stopColor="var(--lx-fold-b)" />
          <stop offset=".82" stopColor="var(--lx-fold-c)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--lx-fold-c)" />
        </linearGradient>
        <linearGradient id="lxDrop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--lx-drop-a)" />
          <stop offset=".12" stopColor="var(--lx-drop-a)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lxKraftG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--lx-kraft-g-hi)" />
          <stop offset=".55" stopColor="var(--lx-kraft)" />
          <stop offset="1" stopColor="var(--lx-kraft-2)" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function WoodenHanger() {
  return (
    <span className="lx-gar__hanger" aria-hidden="true">
      <svg viewBox="0 0 160 56">
        <path
          d="M80 27V19C80 11 86 5 93 5C100 5 104 10 104 15C104 20 100 23 95.5 23.5"
          fill="none"
          stroke="url(#lxChrome)"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <rect x="76" y="24.5" width="8" height="6" rx="2" fill="url(#lxChrome)" />
        <path
          d="M5 45C33 33 59 28.5 80 28C101 28.5 127 33 155 45C157 46 157 50 154 51C127 41 101 37 80 37C59 37 33 41 6 51C3 50 3 46 5 45Z"
          fill="url(#lxWood)"
        />
        <path
          d="M14 44.5C40 35 62 31 80 31C98 31 120 35 146 44.5"
          fill="none"
          stroke="var(--lx-hanger-sheen)"
          strokeWidth="1.1"
        />
        <path
          d="M30 45.5l3 -1.2M127 44.3l3 1.2"
          stroke="var(--lx-hanger-notch)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

const TOP_PATH = 'M8 22Q22 10 36 6Q43 14 50 14Q57 14 64 6Q78 10 92 22L100 52L84 58L82 47L83 124Q50 129 17 124L18 47L16 58L0 52Z';
const DRESS_PATH = 'M28 8Q39 15 50 15Q61 15 72 8L75 40Q72 47 69 52L92 122Q50 132 8 122L31 52Q28 47 25 40Z';
const COAT_PATH = 'M14 15Q28 7 39 5L50 24L61 5Q72 7 86 15Q95 19 97 32L99 117Q94 120 88 118L86 62L86 126Q50 130 14 126L14 62L12 118Q6 120 1 117L3 32Q5 19 14 15Z';

const PEEK_ITEMS: readonly { kind: 'dress' | 'top' | 'coat'; fill: string }[] = [
  { kind: 'dress', fill: 'var(--lx-sw-sage)' },
  { kind: 'top', fill: 'var(--lx-sw-rose)' },
  { kind: 'coat', fill: 'var(--lx-sw-navy)' },
  { kind: 'top', fill: 'var(--lx-sw-camel)' },
];

/** Decorative interior garments hanging inside the 3D Wardrobe intro (design L4426, never catalog photos). */
export function WardrobePeek() {
  return (
    <div className="lx-ward__peek" aria-hidden="true">
      {PEEK_ITEMS.map((item, i) => {
        const d = item.kind === 'dress' ? DRESS_PATH : item.kind === 'coat' ? COAT_PATH : TOP_PATH;
        return (
          <span key={i} style={{ '--i': i } as CSSProperties}>
            <svg viewBox="0 0 160 200">
              <path
                d="M80 27V19C80 11 86 5 93 5C100 5 104 10 104 15C104 20 100 23 95.5 23.5"
                fill="none"
                stroke="url(#lxChrome)"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <rect x="76" y="24.5" width="8" height="6" rx="2" fill="url(#lxChrome)" />
              <path
                d="M5 45C33 33 59 28.5 80 28C101 28.5 127 33 155 45C157 46 157 50 154 51C127 41 101 37 80 37C59 37 33 41 6 51C3 50 3 46 5 45Z"
                fill="url(#lxWood)"
              />
              <g transform="translate(30 38)">
                <path d={d} fill={item.fill} />
                <path d={d} fill="url(#lxFold)" />
                <path d={d} fill="url(#lxDrop)" />
                {item.kind === 'dress' ? (
                  <>
                    <path d="M30 50Q50 56 70 50" fill="none" stroke="var(--lx-seam)" strokeWidth="1.6" />
                    <path d="M38 56Q32 90 22 120M50 58V126M62 56Q68 90 78 120" fill="none" stroke="var(--lx-crease)" strokeWidth="2.2" />
                  </>
                ) : item.kind === 'coat' ? (
                  <>
                    <path d="M39 5L44 46L50 52L56 46L61 5" fill="none" stroke="var(--lx-seam)" strokeWidth="1.6" />
                    <path d="M50 52V126" stroke="var(--lx-seam)" strokeWidth="1.2" />
                    <path d="M14 34L13 118M86 34L87 118" fill="none" stroke="var(--lx-seam)" strokeWidth="1.4" />
                  </>
                ) : (
                  <>
                    <path d="M38 7Q44 16 50 16Q56 16 62 7" fill="none" stroke="var(--lx-seam)" strokeWidth="1.4" />
                    <path d="M30 60Q34 90 28 120M70 60Q66 92 72 121" fill="none" stroke="var(--lx-crease)" strokeWidth="2" />
                  </>
                )}
              </g>
            </svg>
          </span>
        );
      })}
    </div>
  );
}

/** GarmentArt (`top`, D29): 6-tone brand rotation by compartment index, or explicit swatch colour. */
export function GarmentArt({ tint, color }: { tint: number; color?: string | null }) {
  const style = color ? ({ '--lx-art-fill': color } as CSSProperties) : undefined;
  return (
    <div className="lx-gar__drawn" data-tint={tint} style={style} aria-hidden="true">
      <svg viewBox="0 0 100 130">
        <path className="lx-art-fill" d={TOP_PATH} />
        <path d={TOP_PATH} fill="url(#lxFold)" />
        <path d={TOP_PATH} fill="url(#lxDrop)" />
        <path d="M38 7Q44 16 50 16Q56 16 62 7" fill="none" stroke="var(--lx-seam)" strokeWidth="1.4" />
        <path d="M30 60Q34 90 28 120M70 60Q66 92 72 121" fill="none" stroke="var(--lx-crease)" strokeWidth="2" />
      </svg>
    </div>
  );
}

/** ObjectArt (`bag`, D29): flat accessory drawing inside drawers. */
export function ObjectArt({ tint, color }: { tint: number; color?: string | null }) {
  const style = color ? ({ '--lx-art-fill': color } as CSSProperties) : undefined;
  return (
    <div className="lx-gar__drawn" data-tint={tint} style={style} aria-hidden="true">
      <svg viewBox="0 0 100 110">
        <path className="lx-art-stroke" d="M34 40C34 18 66 18 66 40" fill="none" strokeWidth="5" strokeLinecap="round" />
        <path className="lx-art-fill" d="M18 40H82L88 92Q50 98 12 92Z" />
        <path d="M18 40H82L88 92Q50 98 12 92Z" fill="url(#lxFold)" />
        <rect x="44" y="52" width="12" height="8" rx="1.5" fill="url(#lxChrome)" />
      </svg>
    </div>
  );
}

/** PaperBag SVG (L4147–4148): kraft bag with swinging rope handles. */
export function PaperBagSvg() {
  return (
    <svg viewBox="0 0 78 92" aria-hidden="true">
      <path
        className="handles"
        d="M24 26C24 6 54 6 54 26"
        fill="none"
        stroke="var(--lx-bag-rope)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M8 24H70L74 88H4Z" fill="url(#lxKraftG)" />
      <path d="M8 24H70L72 34H6Z" fill="var(--lx-bag-fold)" />
      <path d="M39 24V88" stroke="var(--lx-bag-seam)" />
      <circle cx="24" cy="30" r="2" fill="var(--lx-bag-rope)" />
      <circle cx="54" cy="30" r="2" fill="var(--lx-bag-rope)" />
    </svg>
  );
}
