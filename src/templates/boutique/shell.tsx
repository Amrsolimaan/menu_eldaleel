'use client';
/**
 * boutique template entry (lazy chunk; plan §2.2, §9.4).
 * Run 1 (G1–G5): phone side only, page starts open (no wardrobe intro or
 * drawerPull yet — those belong to G6). Nothing here is imported by another
 * template (plan §9.1).
 */
import './tokens.css';
import './boutique.css';
import { useMenu } from '@/src/core/store';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { LxDefs } from './art';
import { LX_SPRITE, placeName } from './kit';

export default function BoutiqueShell({ children }: TemplateShellProps) {
  const menu = useMenu();
  if (!menu) return <>{children}</>;
  return (
    <>
      <SpriteDefs of={UI_SPRITE} />
      <SpriteDefs of={LX_SPRITE} />
      <LxDefs />
      <div className="lx-room" data-app-root="">
        <header className="lx-bar">
          <div className="lx-plaque">
            <b>{placeName(menu)}</b>
          </div>
        </header>
      </div>
      <ToastHost />
    </>
  );
}
