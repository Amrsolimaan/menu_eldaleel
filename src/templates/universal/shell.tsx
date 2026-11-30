'use client';
/**
 * universal template entry (lazy chunk; plan §2.2, §9.4). Nothing here may be
 * imported by another template (plan §9.1).
 */
import './tokens.css';
import './universal.css';
import type { TemplateShellProps } from '../registry';

export default function UniversalShell({ children }: TemplateShellProps) {
  return <>{children}</>;
}
