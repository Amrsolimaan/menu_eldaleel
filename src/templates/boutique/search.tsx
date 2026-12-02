'use client';
/**
 * boutique SearchSheet (design.html L1615–1618, JS L4411–4419):
 * Underlined field + LetterBoard results (ink text on linen), backed by
 * `index.search` across all categories without downloading unloaded shards (I-4).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { trackSearch } from '@/src/core/beacon';
import { searchItems } from '@/src/core/search';
import { loadItem } from '@/src/core/snapshot/load';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import { piecesCount } from './dict';
import { LetterBoard } from './items';
import type { Kit } from './kit';

const PRELOAD = 16;

export function SearchSheet({
  kit,
  open,
  onClose,
  onPick,
}: {
  kit: Kit;
  open: boolean;
  onClose: () => void;
  onPick: (itemId: string) => void;
}) {
  const { menu, d, num } = kit;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(text), 90);
    return () => clearTimeout(id);
  }, [text]);

  const ids = useMemo(
    () => searchItems(menu.index.search, query, Object.values(menu.items)),
    [menu.index.search, menu.items, query],
  );

  const missing = ids
    .slice(0, PRELOAD)
    .filter((id) => !menu.items[id])
    .join(',');

  useEffect(() => {
    if (missing) missing.split(',').forEach((id) => void loadItem(id));
  }, [missing]);

  useEffect(() => {
    if (query.trim()) trackSearch(query, ids.length === 0);
  }, [query, ids.length]);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => inputRef.current?.focus(), 260);
    return () => clearTimeout(id);
  }, [open]);

  const hits = ids.map((id) => menu.items[id]).filter((it) => !!it);

  return (
    <Sheet open={open} onClose={onClose} label={d.search} plain className="lx-sheet lx-sheet--modal" closeLabel={d.close}>
      <div className="lx-sheet__head">
        <h2>{d.search}</h2>
      </div>
      <div className="sheet__scroll lx-sheet__scroll">
        <label className="lx-search">
          <Icon id="i-search" />
          <input
            ref={inputRef}
            type="search"
            value={text}
            placeholder={d.searchPh}
            aria-label={d.search}
            enterKeyHint="search"
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="lx-search__res" aria-live="polite">
          {!query.trim() ? null : !ids.length ? (
            <p className="lx-empty">{d.noResults}</p>
          ) : hits.length ? (
            <LetterBoard
              kit={kit}
              items={hits}
              title={piecesCount(ids.length, menu.lang, num)}
              onPick={(it) => {
                onClose();
                onPick(it.id);
              }}
            />
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

/** Inline search box with live LetterBoard dropdown for tablet & desktop top bar (G7 / D22). */
export function SearchBox({ kit, onPick }: { kit: Kit; onPick: (itemId: string) => void }) {
  const { menu, d, num } = kit;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(text), 90);
    return () => clearTimeout(id);
  }, [text]);

  const ids = useMemo(
    () => (query.trim() ? searchItems(menu.index.search, query, Object.values(menu.items)) : []),
    [menu.index.search, menu.items, query],
  );
  const missing = ids
    .slice(0, PRELOAD)
    .filter((id) => !menu.items[id])
    .join(',');
  useEffect(() => {
    if (missing) missing.split(',').forEach((id) => void loadItem(id));
  }, [missing]);
  useEffect(() => {
    if (query.trim()) trackSearch(query, ids.length === 0);
  }, [query, ids.length]);

  useEffect(() => {
    if (!focused) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setFocused(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [focused]);

  const hits = ids.map((id) => menu.items[id]).filter((it) => !!it);
  const showDrop = focused && query.trim().length > 0;

  return (
    <div className="lx-sbox" ref={boxRef} data-component="SearchBox">
      <div className="lx-sbox__field">
        <Icon id="i-search" />
        <input
          type="search"
          value={text}
          placeholder={d.searchPh}
          aria-label={d.search}
          autoComplete="off"
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setFocused(false);
              (e.target as HTMLInputElement).blur();
            }
          }}
          onChange={(e) => {
            setText(e.target.value);
            setFocused(true);
          }}
        />
        {text ? (
          <button
            type="button"
            className="lx-sbox__clear"
            aria-label={d.close}
            onClick={() => {
              setText('');
              setQuery('');
            }}
          >
            <Icon id="i-close" />
          </button>
        ) : null}
      </div>
      {showDrop ? (
        <div className="lx-sbox__drop lx-search__res" aria-live="polite">
          {!ids.length ? (
            <p className="lx-empty">{d.noResults}</p>
          ) : hits.length ? (
            <LetterBoard
              kit={kit}
              items={hits.slice(0, 12)}
              title={piecesCount(ids.length, menu.lang, num)}
              onPick={(it) => {
                setFocused(false);
                onPick(it.id);
              }}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
