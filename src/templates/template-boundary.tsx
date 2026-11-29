'use client';
/**
 * Lazy template boundary (plan §2.2): only the selected template's chunk
 * (JS + CSS + sprite) and fonts are ever requested; the others cost 0 KB.
 */
import { lazy, Suspense, useLayoutEffect, type LazyExoticComponent, type ComponentType } from 'react';
import { SystemScreen } from '@/src/ui/system';
import { TEMPLATES, TEMPLATE_IDS, resolveTemplateId, type TemplateId, type TemplateShellProps } from './registry';

// Created once at module level (React.lazy loads nothing until rendered).
const SHELLS = Object.fromEntries(
  TEMPLATE_IDS.flatMap((id) => {
    const load = TEMPLATES[id].load;
    return load ? [[id, lazy(load)]] : [];
  }),
) as Partial<Record<TemplateId, LazyExoticComponent<ComponentType<TemplateShellProps>>>>;

/** `<link rel="preload" as="font">` for the template's critical faces (idempotent). */
export function preloadTemplateFonts(id: TemplateId): void {
  for (const href of TEMPLATES[id].fonts) {
    if (document.head.querySelector(`link[rel="preload"][href="${href}"]`)) continue;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.href = href;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  }
}

export function TemplateBoundary({ templateId, children }: TemplateShellProps & { templateId: unknown }) {
  const id = resolveTemplateId(templateId);
  const Shell = SHELLS[id]!;
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-template', id);
    preloadTemplateFonts(id);
  }, [id]);
  return (
    <Suspense fallback={<SystemScreen kind="skeleton" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
