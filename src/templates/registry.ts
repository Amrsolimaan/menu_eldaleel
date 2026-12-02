/**
 * Template registry (plan §2.2, owner decision 19).
 *
 * Identifiers are self-describing English names and are the only thing code,
 * folders, routes, token files, sprites and the snapshot `theme.id` use.
 * The customer-facing display names live HERE ONLY, as plain editable
 * strings; the current values are placeholders the owner will finalize.
 * Never use a display name as an identifier.
 */
import type { ComponentType, ReactNode } from 'react';
import { BRAND_RECIPES, type Recipe } from '@/src/core/brand';

export const TEMPLATE_IDS = ['restaurant', 'universal', 'retail', 'boutique'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Absent, `"default"`, unknown or not-yet-shipped ids resolve to this one. */
export const DEFAULT_TEMPLATE: TemplateId = 'restaurant';

export type TemplateShellProps = { children?: ReactNode };
type ShellModule = { default: ComponentType<TemplateShellProps> };

export type TemplateEntry = {
  id: TemplateId;
  /** Customer-facing display names (editable; placeholders until the owner sets them). */
  name: { ar: string; en: string };
  /** Critical font files to preload as soon as the template is known (plan §2.13). */
  fonts: readonly string[];
  /** Brand derivation recipe (plan §2.1); absent until the template's phase ships it. */
  recipe?: Recipe;
  /** Lazy entry; `null` while the template is not shipped by this build. */
  load: (() => Promise<ShellModule>) | null;
};

export const TEMPLATES: Record<TemplateId, TemplateEntry> = {
  restaurant: {
    id: 'restaurant',
    name: { ar: 'سُفرة', en: 'Sofra' },
    fonts: ['/fonts/restaurant/lalezar-arabic.v1.woff2', '/fonts/restaurant/readex-pro-arabic.v1.woff2'],
    recipe: BRAND_RECIPES.restaurant,
    load: () => import('./restaurant/shell'),
  },
  universal: {
    id: 'universal',
    name: { ar: 'فسيفساء', en: 'Fusaifisa' },
    // 400 + 700 Arabic are the faces above the fold; 500 / 600 and the Latin subsets load on use (plan §7.5, owner D11)
    fonts: ['/fonts/universal/ibm-plex-sans-arabic-400-arabic.v1.woff2', '/fonts/universal/ibm-plex-sans-arabic-700-arabic.v1.woff2'],
    recipe: BRAND_RECIPES.universal,
    load: () => import('./universal/shell'),
  },
  retail: {
    id: 'retail',
    name: { ar: 'المحل', en: 'Al-Mahal' },
    // Reem Kufi 700 + Readex Pro Arabic are the faces above the fold; the Latin subsets load on use (plan §7.5)
    fonts: ['/fonts/retail/reem-kufi-700-arabic.v1.woff2', '/fonts/retail/readex-pro-arabic.v1.woff2'],
    recipe: BRAND_RECIPES.retail,
    load: () => import('./retail/shell'),
  },
  boutique: {
    id: 'boutique',
    name: { ar: 'الدولاب', en: 'Al-Dolab' },
    // El Messiri 700 + Readex Pro Arabic are preloaded; Rubik stays deferred (D27).
    // Brand recipe is registered lazily when ./boutique/shell loads (Step 0).
    fonts: ['/fonts/boutique/el-messiri-700-arabic.v1.woff2', '/fonts/boutique/readex-pro-arabic.v1.woff2'],
    load: () => import('./boutique/shell'),
  },
};

/** Maps a snapshot `theme.id` (or anything) to a template this build can render. */
export function resolveTemplateId(raw: unknown): TemplateId {
  if (typeof raw === 'string' && (TEMPLATE_IDS as readonly string[]).includes(raw)) {
    const id = raw as TemplateId;
    if (TEMPLATES[id].load) return id;
  }
  return DEFAULT_TEMPLATE;
}
