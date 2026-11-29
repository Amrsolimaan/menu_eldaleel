'use client';
/**
 * Client entry of the static shell. W1: routes only between the neutral
 * entry screen (`/`) and the template boundary for a menu URL, which shows
 * the first-visit skeleton. The data engine (W2) replaces the skeleton with
 * the loaded menu and the not-found / stopped / reload / offline screens.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { watchMotionTier } from '@/src/core/motion';
import { TemplateBoundary } from '@/src/templates/template-boundary';
import { SystemScreen } from '@/src/ui/system';

const noSubscribe = () => () => {};
const readPath = () => window.location.pathname;
const readTemplate = () => document.documentElement.getAttribute('data-template');

export default function MenuApp() {
  // Server render (build time) has no URL: it emits the first-visit skeleton.
  const path = useSyncExternalStore(noSubscribe, readPath, () => null);
  const template = useSyncExternalStore(noSubscribe, readTemplate, () => null);
  useEffect(() => watchMotionTier(), []);

  if (path === null) return <SystemScreen kind="skeleton" />;
  if (path === '/') return <SystemScreen kind="entry" />;
  return (
    <TemplateBoundary templateId={template}>
      <SystemScreen kind="skeleton" />
    </TemplateBoundary>
  );
}
