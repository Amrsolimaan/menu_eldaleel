/**
 * ThresholdMeter (design L549–554, L2702–2707): progress to a
 * SPEND_THRESHOLD minimum (core/pricing `thresholds`). Icon from the template.
 */
import type { CSSProperties, ReactNode } from 'react';

export function Meter({ text, progress, done, icon }: { text: string; progress: number; done: boolean; icon?: ReactNode }) {
  return (
    <div className={`meter${done ? ' is-done' : ''}`} style={{ '--p': Math.max(0, Math.min(1, progress)) } as CSSProperties}>
      <span className="meter__text">
        {icon}
        {text}
      </span>
      <span className="meter__bar">
        <i />
      </span>
    </div>
  );
}
