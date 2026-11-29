/**
 * Badge + AvailabilityTag (design L421–431, L2409–2415). The kind picks the
 * template's color class (`badge--<kind>`); icons come from the template's
 * sprite, so they are passed in.
 */
import type { ReactNode } from 'react';

export function Badge({ kind, label, icon }: { kind: string; label: string; icon?: ReactNode }) {
  return (
    <span className={`badge badge--${kind}`}>
      {icon}
      {label}
    </span>
  );
}

/** Limited stock: pulsing dot (`still`: the static dot of the «محدود» tag, no pulse). */
export function AvailabilityTag({ label, still }: { label: string; still?: boolean }) {
  return (
    <span className={`badge badge--limited${still ? ' badge--still' : ''}`}>
      <i className="pulse" aria-hidden="true" />
      {label}
    </span>
  );
}
