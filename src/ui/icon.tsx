/**
 * Icons from SVG sprites (plan §9.1 rule 4; design `.ic` L196–198).
 * A sprite module (`ui/icons.ts`, `templates/<id>/sprite.ts`) exports its SVG
 * markup as a string; it is inlined once, hidden, and `<use href="#id">` then
 * costs no request. (A `.svg` import is claimed by Next's image handling,
 * which cannot read a symbol sprite.) A sprite given as a URL instead is
 * referenced as a file (`<use href="<url>#id">`).
 */
import uiRaw from './icons';

export type Sprite = { markup: string | null; url: string | null };

export function sprite(raw: unknown): Sprite {
  if (typeof raw === 'string') return raw.trimStart().startsWith('<') ? { markup: raw, url: null } : { markup: null, url: raw };
  const src = raw && typeof raw === 'object' && 'src' in raw ? String((raw as { src: unknown }).src) : null;
  return { markup: null, url: src };
}

export const UI_SPRITE = sprite(uiRaw);

/** The hidden sprite definitions (render once per page). */
export function SpriteDefs({ of }: { of: Sprite }) {
  return of.markup ? <div className="sprite-defs" aria-hidden="true" dangerouslySetInnerHTML={{ __html: of.markup }} /> : null;
}

/** `dir`: mirrors in RTL (design `.ic--dir`). */
export function Icon({ id, of = UI_SPRITE, className, dir }: { id: string; of?: Sprite; className?: string; dir?: boolean }) {
  const href = of.url ? `${of.url}#${id}` : `#${id}`;
  return (
    <span className={`ic${dir ? ' ic--dir' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg>
        <use href={href} />
      </svg>
    </span>
  );
}
