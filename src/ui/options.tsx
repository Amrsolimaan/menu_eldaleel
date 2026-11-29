/**
 * OptionGroup (design L506–525, L2630–2647): radio group (variants) or
 * check group (extras). Native inputs keep keyboard and screen-reader
 * behaviour; the mark is drawn by CSS. Used by the item sheets (W4+).
 */
import type { ReactNode } from 'react';

export type Option = { id: string; label: string; price?: ReactNode; disabled?: boolean };

export function OptionGroup({
  name,
  title,
  rule,
  required,
  multiple,
  options,
  value,
  onChange,
}: {
  name: string;
  title: string;
  /** Rule chip text («مطلوب» / «اختياري»). */
  rule: string;
  required?: boolean;
  multiple?: boolean;
  options: Option[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <fieldset className="opt-group">
      <legend className="opt-group__head">
        <span className="opt-group__title">{title}</span>
        <span className={`opt-group__rule${required ? ' opt-group__rule--req' : ''}`}>{rule}</span>
      </legend>
      {options.map((o) => {
        const checked = value.includes(o.id);
        return (
          <label key={o.id} className={`opt${multiple ? ' opt--check' : ''}`}>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={o.id}
              checked={checked}
              disabled={o.disabled}
              onChange={() => onChange(multiple ? (checked ? value.filter((v) => v !== o.id) : [...value, o.id]) : [o.id])}
            />
            <span className="opt__mark" aria-hidden="true" />
            <span className="opt__name">{o.label}</span>
            {o.price !== undefined ? <span className="opt__price">{o.price}</span> : null}
          </label>
        );
      })}
    </fieldset>
  );
}
