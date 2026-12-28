'use client';
import { useState } from 'react';
import { ArrowRight, Plus, X } from 'lucide-react';
import type { Row } from '@/lib/dashboard';
import { Sparkline } from './charts';
import { BookmarkButton, Change, Flash } from './controls';
import { useWords } from './lang';
import { StockSearch } from './search';

export function WatchlistPanel({ rows, saved, toggle, onSelect, onOpen }: { rows: Row[]; saved: string[]; toggle: (symbol: string) => void; onSelect: (symbol: string) => void; onOpen: () => void }) {
  const { t, f } = useWords(), [adding, setAdding] = useState(false);
  const mine = saved.flatMap(symbol => rows.find(r => r.symbol === symbol) ?? []), away = saved.filter(symbol => !rows.some(r => r.symbol === symbol));
  return <section className="panel watch-panel" aria-labelledby="watch-title">
    <div className="panel-head"><h2 id="watch-title">{t.watch.title} <span className="count">{mine.length}</span></h2>
      <button type="button" className="icon-button" aria-expanded={adding} aria-label={adding ? t.close : t.watch.add} title={adding ? t.close : t.watch.add} onClick={() => setAdding(!adding)}>{adding ? <X size={18} /> : <Plus size={18} />}</button></div>
    {adding && <StockSearch autoFocus label={t.watch.add} stocks={rows.filter(r => !saved.includes(r.symbol))} onPick={symbol => { toggle(symbol); setAdding(false); }} onClose={() => setAdding(false)} />}
    {mine.length ? <ul className="watch-list">{mine.slice(0, 8).map(r => <li key={r.symbol}>
      <button type="button" onClick={() => onSelect(r.symbol)}><span className="who"><strong>{r.symbol}</strong><small>{r.name}</small></span><Sparkline candles={r.stock.candles} change={r.change} />
        <span className="quote"><Flash value={r.price}>{f.price(r.price)}</Flash><Change value={r.change} /></span></button>
      <BookmarkButton symbol={r.symbol} saved onToggle={() => toggle(r.symbol)} />
    </li>)}</ul> : <p className="soft pad">{t.watch.empty}</p>}
    <div className="panel-foot">{away.length > 0 && <p className="soft">{t.watch.notHere(away.join(', '))}</p>}<button type="button" className="link" onClick={onOpen}>{t.watch.viewAll}<ArrowRight size={15} aria-hidden="true" /></button></div>
  </section>;
}
