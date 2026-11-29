/**
 * QtyStepper (design L527–534, L2649–2651). `step` 0.25 for weight items
 * (core/cart clamps the same way); the value is shown pre-formatted.
 */
import { Icon } from './icon';

export function Stepper({
  value,
  display,
  min = 1,
  max = 99,
  step = 1,
  small,
  label,
  minusLabel = '−',
  plusLabel = '+',
  removeAtMin,
  onChange,
}: {
  value: number;
  /** Localized value text (e.g. Arabic-Indic digits). */
  display: string;
  min?: number;
  max?: number;
  step?: number;
  small?: boolean;
  label: string;
  minusLabel?: string;
  plusLabel?: string;
  /** At `min` the minus button removes (picks list): shows a close mark. */
  removeAtMin?: string;
  onChange: (next: number) => void;
}) {
  const atMin = value <= min;
  return (
    <div className={`stepper${small ? ' stepper--sm' : ''}`} role="group" aria-label={label}>
      <button type="button" aria-label={atMin && removeAtMin ? removeAtMin : minusLabel} disabled={atMin && !removeAtMin} onClick={() => onChange(atMin ? 0 : Math.max(min, value - step))}>
        <Icon id={atMin && removeAtMin ? 'i-close' : 'i-minus'} />
      </button>
      <output aria-live="polite">{display}</output>
      <button type="button" aria-label={plusLabel} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Icon id="i-plus" />
      </button>
    </div>
  );
}
