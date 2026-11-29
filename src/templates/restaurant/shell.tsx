'use client';
/**
 * restaurant template entry (lazy chunk). W1 ships only its tokens and fonts;
 * the menu screens arrive in W3/W4 (plan §5.1). Nothing here may be imported
 * by another template (plan §9.1).
 */
import './tokens.css';
import type { TemplateShellProps } from '../registry';

export default function RestaurantShell({ children }: TemplateShellProps) {
  return <>{children}</>;
}
