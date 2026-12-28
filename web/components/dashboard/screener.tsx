'use client';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, Download, ListFilter, Search, X } from 'lucide-react';
import { COLUMNS, DEFAULT_COLUMNS, columnValue, searchStocks, sortRows, toCsv, type ColumnKey, type Row, type Sort } from '@/lib/dashboard';
import { isUnusual } from '@/lib/signals';
import { useStored } from '@/hooks/use-stored';
import { SplitBar, Sparkline } from './charts';
import { ActionButton, BookmarkButton, Change, Empty, Flash, Menu, Segmented, tone } from './controls';
import { useWords } from './lang';
import { Score, ScoreLabel } from './ui';

export const COLUMNS_KEY = 'idx-lens-columns';
type Direction = 'all' | 'up' | 'down' | 'unusual';
const START = { query: '', direction: 'all' as Direction, sector: '', score: 0, buyOnly: false, trend: '' };

function saveCsv(rows: Row[], date: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(rows)], { type: 'text/csv;charset=utf-8' })), link = document.createElement('a');
  link.href = url; link.download = `idx-lens-${date}.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function Screener({ rows, saved, toggle, selected, onSelect, day, page: view }: {
  rows: Row[]; saved: string[]; toggle: (symbol: string) => void; selected: string | null; onSelect: (symbol: string) => void; day: string; /** Set on the page of its own, where the heading already names the table. */ page?: 'screener' | 'watchlist';
}) {
  const { t, f, tr } = useWords(), c = t.table1, watchlist = view === 'watchlist';
  const [filter, setFilter] = useState(START), [sort, setSort] = useState<Sort | null>(null), [page, setPage] = useState(0), [size, setSize] = useState(10), [stored, store] = useStored(COLUMNS_KEY);
  const set = (change: Partial<typeof START>) => { setFilter({ ...filter, ...change }); setPage(0); };
  const base = useMemo(() => watchlist ? rows.filter(r => saved.includes(r.symbol)) : rows, [rows, saved, watchlist]);
  const has = useMemo(() => new Set(COLUMNS.filter(key => rows.some(r => columnValue[key](r) !== null))), [rows]);
  const chosen = useMemo(() => stored === null ? DEFAULT_COLUMNS : stored.split(',').filter((k): k is ColumnKey => COLUMNS.includes(k as ColumnKey)), [stored]);
  const columns = COLUMNS.filter(key => chosen.includes(key) && has.has(key));
  const sectors = useMemo(() => [...new Set(rows.map(r => r.stock.sector))].filter(s => s !== 'Not supplied').sort(), [rows]);
  const order: Sort = sort ?? (has.has('own') ? { key: 'split', down: true } : has.has('score') ? { key: 'score', down: true } : { key: 'change', down: true });
  const found = useMemo(() => {
    const words = filter.query.trim() ? new Set(searchStocks(base, filter.query, Infinity).map(r => r.symbol)) : null;
    return sortRows(base.filter(r => (!words || words.has(r.symbol)) && (filter.direction === 'all' || (filter.direction === 'unusual' ? r.signal && isUnusual(r.signal) : tone(r.change) === filter.direction))
      && (!filter.sector || r.stock.sector === filter.sector) && (!filter.score || (r.stock.overallScore ?? -1) >= filter.score) && (!filter.buyOnly || r.stock.recommendation === 'BUY')
      && (!filter.trend || (r.signal && r.signal.trend.up === (filter.trend === 'up')))), { key: order.key, down: order.down });
  }, [base, filter, order.key, order.down]);
  const pages = Math.max(1, Math.ceil(found.length / size)), current = Math.min(page, pages - 1), visible = found.slice(current * size, (current + 1) * size);
  const splitMax = Math.max(.01, ...rows.flatMap(r => r.split ? [Math.abs(r.split.market), Math.abs(r.split.market + r.split.own)] : []));
  const active = Number(Boolean(filter.sector)) + Number(filter.score > 0) + Number(filter.buyOnly) + Number(Boolean(filter.trend)), dirty = active > 0 || filter.direction !== 'all' || filter.query !== '';
  const sortBy = (key: Sort['key']) => { setSort({ key, down: order.key === key ? !order.down : key !== 'symbol' }); setPage(0); };
  const pageNumbers = Array.from({ length: Math.min(pages, 5) }, (_, i) => Math.max(0, Math.min(current - 2, pages - 5)) + i);

  function content(key: ColumnKey, r: Row) {
    const s = r.stock;
    switch (key) {
      case 'price': return r.price === null && s.scanStatus ? <span className="soft" title={s.scanError ?? undefined}>{s.scanStatus === 'error' ? c.error : c.pending}</span> : <Flash value={r.price}>{f.price(r.price)}</Flash>;
      case 'previous': return f.price(r.previous);
      case 'change': return <Change value={r.change} />;
      case 'trend': return <Sparkline candles={s.candles} change={r.change} />;
      case 'volume': return f.big(columnValue.volume(r));
      case 'split': return r.split ? <SplitBar {...r.split} max={splitMax} label={t.signal.sentence(f.pct(r.split.market + r.split.own), f.pct(r.split.market), f.pct(r.split.own))} /> : <Change value={null} />;
      case 'market': return <Change value={r.split?.market ?? null} />;
      case 'own': return <Change value={r.split?.own ?? null} />;
      case 'state': return r.signal ? <span className="state">{isUnusual(r.signal) && <b className="flag">{t.signal.unusual}</b>}{r.signal.trend.up ? t.signal.trendUp : t.signal.trendDown}</span> : <Change value={null} />;
      case 'range': return r.signal?.ranges ? t.signal.rangeTo(f.price(r.signal.ranges[0][0]), f.price(r.signal.ranges[0][1])) : <Change value={null} />;
      case 'score': return <Score value={s.overallScore} coverage={s.coverage} />;
      case 'rsi': return f.decimal(s.indicators.rsi);
      case 'foreign': return <span className={tone(s.foreignDaily)}>{f.moneySigned(s.foreignDaily)}</span>;
      case 'signal': return <ScoreLabel value={s.recommendation} />;
    }
  }
  const numeric = (key: ColumnKey) => !['trend', 'split', 'state', 'signal'].includes(key);
  const header = (key: Sort['key'], className: string) => <th key={key} role="columnheader" scope="col" className={className} aria-sort={order.key === key ? order.down ? 'descending' : 'ascending' : undefined}>
    <button type="button" onClick={() => sortBy(key)}>{c.cols[key]}{order.key === key && (order.down ? <ArrowDown size={13} aria-hidden="true" /> : <ArrowUp size={13} aria-hidden="true" />)}</button></th>;

  return <section className="panel screener" aria-labelledby="screener-title">
    <div className="panel-head"><h2 id="screener-title">{view ? c.count(found.length) : <>{c.title} <span className="count">{found.length}</span></>}</h2>
      <ActionButton icon={Download} words={t.exportCsv} disabled={!found.length} run={() => saveCsv(found, day)} /></div>
    <div className="toolbar">
      <label className="field"><Search size={16} aria-hidden="true" /><input type="text" inputMode="search" autoComplete="off" placeholder={c.find} aria-label={c.find} maxLength={60} value={filter.query} onChange={e => set({ query: e.target.value })} />
        {filter.query && <button type="button" className="icon-button" aria-label={t.search.clear} onClick={() => set({ query: '' })}><X size={15} /></button>}</label>
      <Segmented label={c.direction} value={filter.direction} onChange={direction => set({ direction })}
        options={[{ value: 'all', label: c.all }, { value: 'up', label: c.up }, { value: 'down', label: c.down }, ...(has.has('state') ? [{ value: 'unusual' as const, label: c.unusual }] : [])]} />
      <div className="toolbar-end">
        {(sectors.length > 1 || has.has('score') || has.has('state')) && <Menu label={c.filters} icon={ListFilter} count={active}>
          {sectors.length > 1 && <label>{c.sector}<select value={filter.sector} onChange={e => set({ sector: e.target.value })}><option value="">{c.allSectors}</option>{sectors.map(s => <option key={s} value={s}>{tr(s)}</option>)}</select></label>}
          {has.has('state') && <label>{c.trend}<select value={filter.trend} onChange={e => set({ trend: e.target.value })}><option value="">{c.trendAny}</option><option value="up">{c.trendUp}</option><option value="down">{c.trendDown}</option></select></label>}
          {has.has('score') && <label>{c.score}<select value={filter.score} onChange={e => set({ score: Number(e.target.value) })}><option value={0}>{c.anyScore}</option>{[60, 75, 85].map(n => <option key={n} value={n}>{n}+</option>)}</select></label>}
          {has.has('signal') && <label className="check"><input type="checkbox" checked={filter.buyOnly} onChange={e => set({ buyOnly: e.target.checked })} />{c.buyOnly}</label>}
        </Menu>}
        <Menu label={c.columns} icon={Columns3}>{COLUMNS.map(key => <label key={key} className="check"><input type="checkbox" disabled={!has.has(key)} checked={chosen.includes(key) && has.has(key)}
          onChange={e => store((e.target.checked ? [...chosen, key] : chosen.filter(k => k !== key)).join(','))} />{c.cols[key]}{!has.has(key) && <small>{c.noColumn}</small>}</label>)}</Menu>
        <label className="sort-select"><span className="sr-only">{c.sort}</span><select value={`${order.key} ${order.down ? 'down' : 'up'}`} onChange={e => { const [key, way] = e.target.value.split(' '); setSort({ key: key as Sort['key'], down: way === 'down' }); setPage(0); }}>
          {(['symbol', ...COLUMNS.filter(k => has.has(k))] as Sort['key'][]).flatMap(k => ['down', 'up'].map(way => <option key={k + way} value={`${k} ${way}`}>{c.cols[k]}, {way === 'down' ? k === 'symbol' ? c.za : c.descending : k === 'symbol' ? c.az : c.ascending}</option>))}</select></label>
        {dirty && <button type="button" className="link" onClick={() => { setFilter(START); setPage(0); }}>{c.reset}</button>}
      </div>
    </div>
    {visible.length ? <div className="table-scroll" tabIndex={0} role="region" aria-label={c.title}><table role="table">
      <thead role="rowgroup"><tr role="row">{header('symbol', 'who')}{columns.map(key => header(key, `${numeric(key) ? 'n' : ''} col-${key}`))}<th role="columnheader" scope="col" className="save"><span className="sr-only">{t.watch.title}</span></th></tr></thead>
      <tbody role="rowgroup">{visible.map(r => <tr key={r.symbol} role="row" aria-selected={r.symbol === selected} onClick={() => onSelect(r.symbol)}>
        <th role="rowheader" scope="row" className="who"><button type="button" onClick={e => { e.stopPropagation(); onSelect(r.symbol); }}><strong>{r.symbol}</strong><small>{r.name}</small></button></th>
        {columns.map(key => <td key={key} role="cell" className={`${numeric(key) ? 'n' : ''} col-${key}`}>{content(key, r)}</td>)}
        <td role="cell" className="save"><BookmarkButton symbol={r.symbol} saved={saved.includes(r.symbol)} onToggle={() => toggle(r.symbol)} /></td>
      </tr>)}</tbody></table></div>
      : watchlist && !base.length ? <Empty title={c.emptyWatch}><p>{c.emptyWatchText}</p></Empty>
        : <Empty icon={Search} title={c.empty}><p>{c.emptyText}</p><button type="button" className="button" onClick={() => { setFilter(START); setPage(0); }}>{c.reset}</button></Empty>}
    {visible.length > 0 && <div className="table-foot">
      {columns.includes('split') && <p className="legend"><span><i className="key market" />{t.signal.market}</span><span><i className="key own" />{t.signal.own}</span></p>}
      <p className="soft" role="status">{c.showing(current * size + 1, Math.min((current + 1) * size, found.length), found.length)}</p>
      {found.length > 10 && <><label className="soft">{c.perPage} <select value={size} onChange={e => { setSize(Number(e.target.value)); setPage(0); }}>{[10, 25, 50].map(n => <option key={n}>{n}</option>)}</select></label>
        <nav className="pages" aria-label={c.title}><button type="button" className="icon-button" disabled={current === 0} aria-label={c.previousPage} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></button>
          {pageNumbers.map(i => <button key={i} type="button" aria-label={c.page(i + 1)} aria-current={i === current ? 'page' : undefined} onClick={() => setPage(i)}>{i + 1}</button>)}
          <button type="button" className="icon-button" disabled={current >= pages - 1} aria-label={c.nextPage} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></button></nav></>}
    </div>}
  </section>;
}
