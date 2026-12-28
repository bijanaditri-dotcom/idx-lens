'use client';
import { useId, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { Search, X } from 'lucide-react';
import { searchStocks } from '@/lib/dashboard';
import { useWords } from './lang';

export type Listed = { symbol: string; name: string };

/** Combobox over tickers and company names. Used for the global search and for adding to the watchlist. */
export function StockSearch({ stocks, recent = [], onPick, shortcut, inputRef, autoFocus, onClose, label }: {
  stocks: Listed[]; recent?: string[]; onPick: (symbol: string) => void; shortcut?: string; inputRef?: Ref<HTMLInputElement>; autoFocus?: boolean; onClose?: () => void; label?: string;
}) {
  const { t } = useWords(), id = useId(), [query, setQuery] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const back = useRef<HTMLElement | null>(null), own = useRef<HTMLDivElement>(null);
  const typed = query.trim().length > 0;
  const items = typed ? searchStocks(stocks, query) : recent.flatMap(symbol => stocks.find(s => s.symbol === symbol) ?? []);
  const active = Math.min(at, items.length - 1);
  function leave(restore: boolean) {
    setOpen(false); setQuery(''); setAt(0); onClose?.();
    const target = back.current;
    if (restore && target?.isConnected && target !== document.body) target.focus();
    else own.current?.querySelector('input')?.blur();
  }
  function pick(symbol: string) { leave(false); onPick(symbol); }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); setOpen(true);
      if (items.length) setAt((active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    } else if (e.key === 'Enter' && open && items[active]) { e.preventDefault(); pick(items[active].symbol); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (query) { setQuery(''); setAt(0); } else leave(true); }
  }
  return <div className="search" ref={own} data-open={open ? '' : undefined}>
    <Search size={17} aria-hidden="true" />
    <input ref={inputRef} type="text" inputMode="search" autoComplete="off" spellCheck={false} maxLength={60} autoFocus={autoFocus} placeholder={label ?? t.search.label} aria-label={label ?? t.search.label}
      role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && items[active] ? `${id}-${items[active].symbol}` : undefined}
      value={query} onChange={e => { setQuery(e.target.value); setOpen(true); setAt(0); }}
      onFocus={e => { if (e.relatedTarget instanceof HTMLElement) back.current = e.relatedTarget; setOpen(true); }} onBlur={() => setOpen(false)} onKeyDown={onKeyDown} />
    {query ? <button type="button" className="icon-button" aria-label={t.search.clear} onMouseDown={e => e.preventDefault()} onClick={() => { setQuery(''); setAt(0); }}><X size={16} /></button> : shortcut && <kbd>{shortcut}</kbd>}
    <span className="sr-only" role="status">{open && typed ? t.search.count(items.length) : ''}</span>
    {open && <div className="search-results" onMouseDown={e => e.preventDefault()}>
      {!typed && items.length > 0 && <p>{t.search.recent}</p>}
      <ul id={`${id}-list`} role="listbox" aria-label={t.search.label}>
        {items.map((s, i) => <li key={s.symbol} id={`${id}-${s.symbol}`} role="option" aria-selected={i === active} onPointerMove={() => setAt(i)} onClick={() => pick(s.symbol)}><strong>{s.symbol}</strong><span>{s.name}</span></li>)}
      </ul>
      {!items.length && <p>{typed ? t.search.empty(query.trim()) : t.search.hint}</p>}
    </div>}
  </div>;
}
