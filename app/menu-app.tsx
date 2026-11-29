'use client';
/**
 * Client entry of the static shell. The route (core/router) drives the data
 * engine (core/snapshot/load); the store state picks what renders:
 *   entry / not-found / stopped / reload / offline → the neutral system screen;
 *   loading → the first-visit skeleton inside the template boundary (the
 *             template chunk + fonts start as soon as the template is known);
 *   ready   → the template shell. W2 ships no template screens: the shell
 *             still shows the skeleton until W3/W4 render the menu from the
 *             core hooks (useMenu, useCart, usePrice).
 * Document side effects of a loaded menu live here (app layer: it may use
 * both core/ and the template registry): <html lang/dir>, the brand palette,
 * the boot cache for a zero-flash repeat visit, `noindex` on drafts, title.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { saveBootCache } from '@/src/core/boot';
import { applyPalette, derivePalette } from '@/src/core/brand';
import { dirOf, isoCode } from '@/src/core/i18n';
import { watchMotionTier } from '@/src/core/motion';
import { getRoute, subscribeRoute } from '@/src/core/router';
import { startMenu, syncBeacon } from '@/src/core/snapshot/load';
import { useMenuState } from '@/src/core/store';
import type { Lang, MenuIndex } from '@/src/core/types';
import { resolveTemplateId } from '@/src/templates/registry';
import { TemplateBoundary } from '@/src/templates/template-boundary';
import { SystemScreen } from '@/src/ui/system';

const noSubscribe = () => () => {};
const readTemplate = () => document.documentElement.getAttribute('data-template');

function applyMenuDocument(index: MenuIndex, lang: Lang, draft: boolean): void {
  const html = document.documentElement;
  const iso = isoCode(index, lang);
  const dir = dirOf(iso);
  html.setAttribute('lang', iso);
  html.setAttribute('dir', dir);
  const template = resolveTemplateId(index.theme.id);
  const { vars } = derivePalette(template, index.identity);
  applyPalette(html, vars);
  if (index.place.name) document.title = index.place.name;
  let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (draft) {
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
  } else {
    // A draft may differ from the live menu: only a live load seeds the repeat-visit boot cache.
    saveBootCache({ v: 1, dir, lang: iso, template, vars });
  }
}

export default function MenuApp() {
  // Server render (build time) has no URL: it emits the first-visit skeleton.
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const bootTemplate = useSyncExternalStore(noSubscribe, readTemplate, () => null);
  const state = useMenuState();
  const data = state.status === 'ready' ? state.data : null;
  const index = data?.index;
  const lang = data?.lang;
  const branch = data?.branch;
  const draft = data?.draft ?? false;

  useEffect(() => watchMotionTier(), []);
  useEffect(() => {
    if (route) void startMenu(route);
  }, [route]);
  useEffect(() => {
    if (index && lang) applyMenuDocument(index, lang, draft);
  }, [index, lang, draft]);
  useEffect(() => {
    if (data) syncBeacon(data);
    // only language / branch changes matter to the beacon
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, branch]);

  if (route === null) return <SystemScreen kind="skeleton" />;
  if (route.host === 'own' && !route.slug && !route.invalid) return <SystemScreen kind="entry" />;
  switch (state.status) {
    case 'entry':
    case 'not-found':
    case 'stopped':
    case 'reload':
    case 'offline':
      return <SystemScreen kind={state.status} />;
    case 'loading':
      return (
        <TemplateBoundary templateId={state.templateHint ?? bootTemplate}>
          <SystemScreen kind="skeleton" />
        </TemplateBoundary>
      );
    case 'ready':
      return (
        <TemplateBoundary templateId={state.data.index.theme.id}>
          <SystemScreen kind="skeleton" />
        </TemplateBoundary>
      );
  }
}
