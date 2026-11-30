'use client';
/**
 * universal search (design L2003–2005, L5131–5141). Names are searched in
 * every category through `index.search` without loading shards (I-4); only
 * the hits' shards load. Phones: a bottom sheet (design). From 768px: an
 * inline field in the header with a results panel under it (owner G5).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { trackSearch } from '@/src/core/beacon';
import { searchItems } from '@/src/core/search';
import { loadItem } from '@/src/core/snapshot/load';
import type { MenuData } from '@/src/core/store';
import { Icon } from '@/src/ui/icon';
import { SearchField } from '@/src/ui/search';
import { Sheet } from '@/src/ui/sheet';
import { ItemRow } from './items';
import type { Kit } from './kit';

const PRELOAD = 12;

function useSearch(menu: MenuData, text: string) {
  const [query, setQuery] = useState('');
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
  return { query, ids };
}

type Common = { kit: Kit; tops: Set<string>; gifts: Set<string>; qty: Map<string, number>; onPick: (id: string) => void };

function Results({ kit, tops, gifts, qty, onPick, query, ids }: Common & { query: string; ids: string[] }) {
  const { menu } = kit;
  if (!query.trim()) return <p className="uv-empty">{kit.d.searchTip}</p>;
  if (!ids.length) return <p className="uv-empty">{kit.d.noResults}</p>;
  return (
    <div className="uv-results" data-view="list">
      {ids.map((id) => {
        const it = menu.items[id];
        if (!it) return null;
        const cat = menu.index.categories.find((c) => c.id === it.cat);
        return <ItemRow key={id} kit={kit} item={it} top={tops.has(id)} gift={gifts.has(id)} qty={qty.get(id) ?? 0} anchor={false} prefix={cat ? kit.text(cat.name) : undefined} onOpen={onPick} />;
      })}
    </div>
  );
}

export function SearchSheet({ open, onClose, ...rest }: Common & { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { query, ids } = useSearch(rest.kit.menu, text);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} label={rest.kit.d.search} plain hideClose className="uv-sheet">
      <div className="sheet__scroll uv-sheet__scroll">
        <h2 className="uv-sheet__title">{rest.kit.d.search}</h2>
        <SearchField value={text} onChange={setText} placeholder={rest.kit.d.searchPh} label={rest.kit.d.search} inputRef={input} />
        <Results {...rest} query={query} ids={ids} />
      </div>
    </Sheet>
  );
}

/** Inline header field (≥ 768px, CSS): results drop under the header; Escape or a pick closes them. */
export function SearchBox(props: Common) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { query, ids } = useSearch(props.kit.menu, text);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [open]);
  const pick = (id: string) => {
    setOpen(false);
    props.onPick(id);
  };
  return (
    <div className="uv-sbox" ref={box} onKeyDown={(e) => e.key === 'Escape' && (setOpen(false), (e.target as HTMLElement).blur?.())}>
      <label className="uv-sbox__field">
        <Icon id="i-search" />
        <input type="search" value={text} placeholder={props.kit.d.searchPh} aria-label={props.kit.d.search} enterKeyHint="search" autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => (setText(e.target.value), setOpen(true))} />
      </label>
      {open && text.trim() ? (
        <div className="uv-sbox__drop" aria-live="polite">
          <Results {...props} onPick={pick} query={query} ids={ids} />
        </div>
      ) : null}
    </div>
  );
}
