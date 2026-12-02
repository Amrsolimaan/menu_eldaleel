'use client';
/**
 * Client entry of the static shell. The route (core/router) drives the data
 * engine (core/snapshot/load); the store state picks what renders:
 *   entry / not-found / stopped / reload / offline → the neutral system screen;
 *   loading → the first-visit skeleton inside the template boundary (the
 *             template chunk + fonts start as soon as the template is known);
 *   ready   → the template shell, which renders the menu from the core hooks
 *             (useMenu, useCart, usePrice), with the draft ribbon and the
 *             offline (saved copy) notice above it.
 * Document side effects of a loaded menu live here (app layer: it may use
 * both core/ and the template registry): <html lang/dir/data-draft>, the
 * brand palette, the boot cache for a zero-flash repeat visit, `noindex` on
 * drafts, title.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { saveBootCache } from '@/src/core/boot';
import { applyPalette, derivePalette, hasBrandRecipe } from '@/src/core/brand';
import { dirOf, isoCode } from '@/src/core/i18n';
import { watchMotionTier } from '@/src/core/motion';
import { getRoute, subscribeRoute } from '@/src/core/router';
import { startMenu, syncBeacon } from '@/src/core/snapshot/load';
import { useMenuState, type MenuData } from '@/src/core/store';
import type { Lang, MenuIndex } from '@/src/core/types';
import { resolveTemplateId, TEMPLATES } from '@/src/templates/registry';
import { TemplateBoundary } from '@/src/templates/template-boundary';
import { DraftRibbon, OfflineNotice, SystemScreen } from '@/src/ui/system';

const noSubscribe = () => () => {};
const readTemplate = () => document.documentElement.getAttribute('data-template');

function applyMenuDocument(index: MenuIndex, lang: Lang, draft: boolean, persist: boolean): void {
  const html = document.documentElement;
  const iso = isoCode(index, lang);
  const dir = dirOf(iso);
  html.setAttribute('lang', iso);
  html.setAttribute('dir', dir);
  html.toggleAttribute('data-draft', draft);
  const template = resolveTemplateId(index.theme.id);
  const { vars } = derivePalette(template, index.identity);
  applyPalette(html, vars);
  if (index.place.name) document.title = index.place.name;
  let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (draft || !persist) {
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
  } else {
    // The shell may be Next's not-found page (dev, 404.html), which carries a
    // `noindex`: a live menu is indexable.
    if (robots) robots.content = 'all';
    // A draft may differ from the live menu: only a live load seeds the repeat-visit boot cache.
    saveBootCache({ v: 1, dir, lang: iso, template, vars });
  }
}

/**
 * Keeps <html> in step with the loaded menu. `persist: false` (dev fixture
 * page) never writes the boot cache and marks the page noindex.
 */
export function useMenuDocument(data: MenuData | null, persist = true): void {
  const index = data?.index;
  const lang = data?.lang;
  const draft = data?.draft ?? false;
  useEffect(() => {
    if (!index || !lang) return;
    const template = resolveTemplateId(index.theme.id);
    if (hasBrandRecipe(template) || !TEMPLATES[template].load) {
      applyMenuDocument(index, lang, draft, persist);
      return;
    }
    let live = true;
    void TEMPLATES[template].load!().then(() => {
      if (live) applyMenuDocument(index, lang, draft, persist);
    });
    return () => {
      live = false;
    };
  }, [index, lang, draft, persist]);
}

/** Ready menu inside its template, with the draft ribbon and the offline notice above it. */
export function ReadyMenu({ data }: { data: MenuData }) {
  const [hideNotice, setHideNotice] = useState(false);
  return (
    <>
      {data.draft ? <DraftRibbon version={data.pointer.version} publishedAt={data.pointer.publishedAt} /> : null}
      {data.offline && !hideNotice ? <OfflineNotice onDismiss={() => setHideNotice(true)} /> : null}
      <TemplateBoundary templateId={data.index.theme.id} />
    </>
  );
}

export default function MenuApp() {
  // Server render (build time) has no URL: it emits the first-visit skeleton.
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const bootTemplate = useSyncExternalStore(noSubscribe, readTemplate, () => null);
  const state = useMenuState();
  const data = state.status === 'ready' ? state.data : null;
  const lang = data?.lang;
  const branch = data?.branch;

  useEffect(() => watchMotionTier(), []);
  useEffect(() => {
    if (route) void startMenu(route);
  }, [route]);
  useMenuDocument(data);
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
    case 'loading': {
      const hint = state.templateHint ?? bootTemplate;
      // Never mount TemplateBoundary while template is unknown (first visit before pointer):
      // doing so would fall back to DEFAULT_TEMPLATE and download restaurant JS/CSS/fonts.
      if (!hint) return <SystemScreen kind="skeleton" />;
      return (
        <TemplateBoundary templateId={hint}>
          <SystemScreen kind="skeleton" />
        </TemplateBoundary>
      );
    }
    case 'ready':
      return <ReadyMenu data={state.data} />;
  }
}
