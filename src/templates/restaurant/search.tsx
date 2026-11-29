'use client';
/**
 * SearchSheet (design L582–591, L2741–2757). Names are searched in every
 * category through `index.search` without loading shards (I-4); only the
 * hits' shards load (one each with `item_shard`). Descriptions of loaded
 * items are searched too. A hit takes the diner to its row in the menu with
 * a rowFlash (the item sheet itself is W4).
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { trackSearch } from '@/src/core/beacon';
import { searchItems } from '@/src/core/search';
import { loadItem } from '@/src/core/snapshot/load';
import { SearchField } from '@/src/ui/search';
import { Sheet } from '@/src/ui/sheet';
import { ItemRow, offerItemIds } from './items';
import type { Kit } from './kit';

const PRELOAD = 12;

export function SearchSheet({ kit, open, onClose, onPick }: { kit: Kit; open: boolean; onClose: () => void; onPick: (itemId: string) => void }) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { menu } = kit;

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text), 90);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [open]);

  const ids = useMemo(() => searchItems(menu.index.search, query, Object.values(menu.items)), [menu.index.search, menu.items, query]);
  const missing = ids.slice(0, PRELOAD).filter((id) => !menu.items[id]).join(',');

  useEffect(() => {
    if (missing) missing.split(',').forEach((id) => void loadItem(id));
  }, [missing]);

  useEffect(() => {
    if (query.trim()) trackSearch(query, ids.length === 0);
  }, [query, ids.length]);

  const catIndex = new Map(menu.index.categories.map((c, i) => [c.id, i]));
  const offerItems = offerItemIds(menu);
  const pick = (id: string) => () => onPick(id);
  const onKey = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'Enter') onPick(id);
  };

  return (
    <Sheet open={open} onClose={onClose} label={kit.d.search} plain closeLabel={kit.d.close}>
      <div className="sheet__scroll">
        <SearchField value={text} onChange={setText} placeholder={kit.d.searchPh} label={kit.d.search} inputRef={input} />
        <div className="search__results" aria-live="polite">
          {!query.trim() ? (
            <p className="search__empty">{kit.d.searchTip}</p>
          ) : !ids.length ? (
            <p className="search__empty">{kit.d.noResults}</p>
          ) : (
            ids.map((id) => {
              const it = menu.items[id];
              if (!it) return null;
              const cat = menu.index.categories.find((c) => c.id === it.cat);
              return (
                <div key={id} role="button" tabIndex={0} aria-label={kit.text(it.name)} onClick={pick(id)} onKeyDown={onKey(id)}>
                  <ItemRow kit={kit} item={it} catIndex={catIndex.get(it.cat) ?? 0} compact={false} inOffer={offerItems.has(id)} prefix={cat ? kit.text(cat.name) : undefined} anchor={false} />
                </div>
              );
            })
          )}
        </div>
      </div>
    </Sheet>
  );
}
