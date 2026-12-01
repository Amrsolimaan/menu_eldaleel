'use client';
/**
 * retail search and directory (design L1187–1200, JS L3603–3626).
 * - SearchSheet: names are searched in every aisle through `index.search`
 *   without loading shards (I-4); only the hits' shards load. Results are
 *   shelf cards in a two-column grid, sold stickers already on.
 * - DirectorySheet «دليل المحل»: every aisle with its number and count;
 *   types group the aisles under headers when the menu has more than one
 *   (owner D16: no type pills on the rail). A row closes the sheet, then jumps
 *   through the aisle accordion (design L3605).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { trackSearch } from '@/src/core/beacon';
import { tokenMs } from '@/src/core/motion';
import { searchItems } from '@/src/core/search';
import { loadItem } from '@/src/core/snapshot/load';
import type { Category } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import { productsCount } from './dict';
import { ProductCard } from './items';
import { countOf, type Kit } from './kit';

const PRELOAD = 12;

export function SearchSheet({ kit, open, onClose, onPick }: { kit: Kit; open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const { menu, d } = kit;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text), 90);
    return () => clearTimeout(timer);
  }, [text]);
  const ids = useMemo(() => searchItems(menu.index.search, query, Object.values(menu.items)), [menu.index.search, menu.items, query]);
  const missing = ids.slice(0, PRELOAD).filter((id) => !menu.items[id]).join(',');
  useEffect(() => {
    if (missing) missing.split(',').forEach((id) => void loadItem(id));
  }, [missing]);
  useEffect(() => {
    if (query.trim()) trackSearch(query, ids.length === 0);
  }, [query, ids.length]);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [open]);
  const hits = ids.map((id) => menu.items[id]).filter((it) => !!it);
  return (
    <Sheet open={open} onClose={onClose} label={d.search} className="rt-sheet" closeLabel={d.close}>
      <div className="sheet__scroll">
        <div className="rt-search">
          <label className="rt-search__field">
            <Icon id="i-search" />
            <input ref={input} type="search" value={text} placeholder={d.searchPh} aria-label={d.search} enterKeyHint="search" autoComplete="off" onChange={(e) => setText(e.target.value)} />
          </label>
        </div>
        <div aria-live="polite">
          {!query.trim() ? (
            <p className="rt-search__empty">{d.searchTip}</p>
          ) : !ids.length ? (
            <p className="rt-search__empty">{d.noResults}</p>
          ) : (
            <div className="rt-search__grid">
              {hits.map((it) => (
                <ProductCard key={it.id} kit={kit} item={it} anchor={false} slapped onOpen={onPick} />
              ))}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

export function DirectorySheet({ kit, cats, open, onClose, onAisle }: { kit: Kit; cats: Category[]; open: boolean; onClose: () => void; onAisle: (id: string) => void }) {
  const { menu, d } = kit;
  const types = menu.index.types.filter((t) => cats.some((c) => c.type === t.id));
  const groups: { id: string | null; name: string | null; cats: Category[] }[] =
    types.length > 1 ? types.map((t) => ({ id: t.id, name: kit.text(t.name), cats: cats.filter((c) => c.type === t.id) })) : [{ id: null, name: null, cats }];
  const go = (id: string) => {
    onClose();
    setTimeout(() => onAisle(id), tokenMs('--dur-base', 260));
  };
  return (
    <Sheet open={open} onClose={onClose} label={d.directory} plain className="rt-sheet" closeLabel={d.close}>
      <div className="sheet__scroll">
        <div className="rt-sheet__head">
          <h2 className="rt-sheet__title">{d.directory}</h2>
        </div>
        <ol className="rt-dir">
          {groups.map((g) => (
            <li key={g.id ?? 'all'}>
              {g.name ? <p className="rt-dir__type">{g.name}</p> : null}
              <ol className="rt-dir__list">
                {g.cats.map((c) => {
                  const n = countOf(menu, c);
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => go(c.id)}>
                        <span className="rt-dir__no">{kit.num(kit.aisle(c.id))}</span>
                        <span>
                          <span className="rt-dir__name">{kit.text(c.name)}</span>
                          {n !== null ? <span className="rt-dir__count">{productsCount(n, menu.lang, kit.num)}</span> : null}
                        </span>
                        <Icon id="i-chev" dir />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      </div>
    </Sheet>
  );
}
