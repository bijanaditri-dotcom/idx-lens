import { useEffect, useMemo, useRef, useState } from 'react';
import { useMarket } from '../hooks/use-market';
import type { MarketData, Stock } from '../lib/types';
import { MonitorChart, PriceChart, SplitBar } from './charts';
import { MAX_AGE_DAYS, advice, ageInDays, signalsSchema, type Signals, type StockSignal } from './signals';
import { formats, strings, type Formats, type Lang } from './strings';

type Row = { symbol: string; name: string; price: number | null; change: number | null; stock: Stock; signal: StockSignal | null };
type Sort = 'own' | 'change' | 'code';
type Shared = { lang: Lang; f: Formats };

function remembered(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* private mode */ } }
const tone = (v: number | null) => v === null ? '' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
const jakartaDay = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);

/** undefined while loading, null when the file is missing or unreadable. */
function useSignals(url: string) {
  const [signals, setSignals] = useState<Signals | null>();
  useEffect(() => {
    let active = true;
    fetch(url, { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
      .then(value => { if (active) setSignals(value ? signalsSchema.parse(value) : null); })
      .catch(() => { if (active) setSignals(null); });
    return () => { active = false; };
  }, [url]);
  return signals;
}

export function rowsFrom(data: MarketData, signals: Signals | null): Row[] {
  return data.stocks.map(stock => {
    const signal = signals?.stocks.find(s => s.ticker === `${stock.symbol}.JK`) ?? null;
    // One session per row: with signals, price and change both belong to the signal's close.
    return { symbol: stock.symbol, name: stock.name, stock, signal, price: signal?.close ?? stock.price,
      change: signal ? signal.move.total : stock.changePercent === null ? null : stock.changePercent / 100 };
  });
}

function saveCsv(rows: Row[], date: string) {
  const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+@-](?!\d)/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['ticker', 'company', 'date', 'price_idr', 'change', 'market_part', 'own_part', 'trend'],
    ...rows.map(r => [r.symbol, r.name, r.signal?.date ?? date, r.price, r.change, r.signal?.move.market, r.signal?.move.own, r.signal ? r.signal.trend.up ? 'up' : 'down' : ''])];
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = `idx-lens-${date}.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Advice({ row, signals, lang, f }: Shared & { row: Row; signals: Signals }) {
  const t = strings[lang], s = row.signal!, a = advice(s), rec = signals.trackRecord;
  const trendWhy = t.why[s.trend.up ? 'buy' : 'sell'](signals.fast, signals.slow, f.date(s.trend.since));
  return <section className={`advice ${a?.action ?? 'none'}`} aria-label={t.advice}>
    <h3>{a ? { buy: t.buyLong, sell: t.sellLong, wait: t.waitLong }[a.action] : s.trend.up ? t.trendUp : t.trendDown}</h3>
    <p>{a?.why ? t.why[a.why] : trendWhy}</p>
    {!a && <p className="soft">{t.publicTrend}</p>}
    {rec && <div className="record">
      <h4>{t.record}</h4>
      <p><strong>{rec.yearlyGap95[1] < 0 ? t.recordWorse : rec.yearlyGap95[0] > 0 ? t.recordBetter : t.recordSame}</strong></p>
      <dl>{([['ruleName', rec.rule], ['holdName', rec.hold]] as const).map(([name, r]) => <div key={name}><dt>{t[name]}</dt>
        <dd>{f.share(r.yearlyReturn)} {t.perYear}, {t.worst} {f.share(r.worstFall)}</dd></div>)}</dl>
      <p className="soft">{t.recordNote(f.date(rec.from), f.date(rec.to), rec.stocks, f.plain(rec.buyCost), f.plain(rec.sellCost))}</p>
    </div>}
  </section>;
}

function Detail({ row, signals, lang, f }: Shared & { row: Row; signals: Signals | null }) {
  const t = strings[lang], s = row.signal, [sessions, setSessions] = useState(125), cover = signals?.coverage;
  const candles = row.stock.candles;
  return <section className="detail" id="detail" aria-labelledby="detail-name">
    <header>
      <h2 id="detail-name" tabIndex={-1}>{row.symbol}</h2><p>{row.name}</p>
      <p className="big">{row.price === null ? t.noChange : `Rp${f.price(row.price)}`} {row.change !== null && <span className={tone(row.change)}>{f.pct(row.change)}</span>}</p>
      {s?.move.own != null && <p className="lead">{t.sentence(f.pct(s.move.total), f.pct(s.move.market!), f.pct(s.move.own))}</p>}
    </header>
    <div className="columns">
      <div>
        <div className="heading"><h3>{t.history}</h3>
          {candles.length > 1 && <div className="choices" role="group" aria-label={t.period}>{([[63, t.m3], [125, t.m6], [245, t.y1]] as const).map(([n, label]) =>
            <button key={n} aria-pressed={sessions === n} onClick={() => setSessions(n)}>{label}</button>)}</div>}</div>
        {candles.length > 1 ? <PriceChart candles={candles} signals={signals} stock={s} sessions={sessions} lang={lang} f={f} /> : <p className="empty">{t.noHistory}</p>}
        {s?.ranges && signals && <dl className="ranges">{signals.levels.map((level, i) => <div key={level}><dt>{t.rangeRow(f.plain(level))}</dt>
          <dd>{t.rangeText(`Rp${f.price(s.ranges![i][0])}`, f.price(s.ranges![i][1]))}</dd></div>)}</dl>}
        {s?.ranges && cover && <p className="soft">{t.rangeNote(f.share(cover.held[0]), f.share(cover.held[1]), f.price(cover.forecasts))}</p>}
      </div>
      {s && signals && <Advice row={row} signals={signals} lang={lang} f={f} />}
    </div>
    {s && <div className="control"><h3>{t.monitor}</h3>
      {s.monitor.length ? <><p className="soft">{t.monitorNote} {t.alarms(s.monitor.filter(p => p.alarm).length)}</p><MonitorChart points={s.monitor} lang={lang} f={f} /></>
        : <p className="empty">{t.monitorNone}</p>}</div>}
  </section>;
}

function Board({ rows, selected, select, showAdvice, lang, f }: Shared & { rows: Row[]; selected: string; select: (s: string) => void; showAdvice: boolean }) {
  const t = strings[lang], split = rows.some(r => r.signal?.move.own != null);
  const max = Math.max(0.01, ...rows.flatMap(r => r.signal?.move.own == null ? [] : [Math.abs(r.signal.move.market!), Math.abs(r.signal.move.total)]));
  const state = (s: StockSignal) => s.monitor.at(-1)?.date === s.date && s.monitor.at(-1)!.alarm;
  return <table className={`board${split ? ' with-split' : ''}`}>
    <thead><tr><th>{t.stock}</th><th className="n">{t.price}</th><th className="n">{t.total}</th>
      {split && <><th>{t.split}</th><th className="n"><i className="key market" />{t.market}</th><th className="n"><i className="key own" />{t.own}</th><th>{t.status}</th></>}
      {showAdvice && <th>{t.advice}</th>}</tr></thead>
    <tbody>{rows.map(r => {
      const s = r.signal, m = s?.move, a = s && advice(s);
      return <tr key={r.symbol} className={r.symbol === selected ? 'selected' : ''} onClick={() => select(r.symbol)}>
        <th scope="row"><button aria-pressed={r.symbol === selected} onClick={e => { e.stopPropagation(); select(r.symbol); }}><strong>{r.symbol}</strong><span>{r.name}</span></button></th>
        <td className="n price">{r.price === null ? t.noChange : f.price(r.price)}</td>
        <td className={`n change ${tone(r.change)}`}>{r.change === null ? t.noChange : f.pct(r.change)}</td>
        {split && <>
          <td className="split-cell">{m?.own != null && <SplitBar market={m.market!} own={m.own} max={max} label={t.sentence(f.pct(m.total), f.pct(m.market!), f.pct(m.own))} />}</td>
          <td className="n part" data-label={t.market}>{m?.market != null ? f.pct(m.market) : t.noChange}</td>
          <td className="n part" data-label={t.own}>{m?.own != null ? f.pct(m.own) : t.noChange}</td>
          <td className="state">{s && <>{state(s) && <b className="warn">{t.unusual}</b>}{s.trend.up ? t.trendUp : t.trendDown}</>}</td></>}
        {showAdvice && <td className="say">{a && <b className={`tag ${a.action}`}>{t[a.action]}</b>}</td>}
      </tr>;
    })}</tbody>
  </table>;
}

export function App({ base }: { base: string }) {
  const { data, error, loading, refresh } = useMarket(null, `${base}data/market.json`), loaded = useSignals(`${base}data/signals.json`), signals = loaded ?? null;
  const [lang, setLang] = useState<Lang>(() => (remembered('idx-lens-lang') ?? (navigator.language.startsWith('en') ? 'en' : 'id')) === 'en' ? 'en' : 'id');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = remembered('idx-lens-theme');
    return saved === 'light' || saved === 'dark' ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [query, setQuery] = useState(''), [sort, setSort] = useState<Sort>('own'), [picked, setPicked] = useState(() => location.hash.slice(1).toUpperCase());
  const searchRef = useRef<HTMLInputElement>(null), t = strings[lang], f = useMemo(() => formats(lang), [lang]);

  useEffect(() => { document.documentElement.lang = lang; document.title = t.title; remember('idx-lens-lang', lang); }, [lang, t]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    const onHash = () => setPicked(location.hash.slice(1).toUpperCase());
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.('input,select,textarea')) return;
      e.preventDefault(); searchRef.current?.focus();
    };
    addEventListener('hashchange', onHash); addEventListener('keydown', onKey);
    return () => { removeEventListener('hashchange', onHash); removeEventListener('keydown', onKey); };
  }, []);

  const rows = useMemo(() => {
    const all = data ? rowsFrom(data, signals) : [], own = (r: Row) => Math.abs(r.signal?.move.own ?? r.change ?? 0);
    return all.sort((a, b) => sort === 'code' ? a.symbol.localeCompare(b.symbol) : sort === 'change' ? (b.change ?? -9) - (a.change ?? -9) : own(b) - own(a));
  }, [data, signals, sort]);
  const words = query.trim().toLowerCase(), found = rows.filter(r => `${r.symbol} ${r.name}`.toLowerCase().includes(words));
  const current = rows.find(r => r.symbol === picked) ?? rows[0];

  function select(symbol: string) {
    history.replaceState(null, '', `#${symbol}`); setPicked(symbol);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      document.getElementById('detail')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      document.getElementById('detail-name')?.focus({ preventScroll: true });
    });
  }

  const split = rows.some(r => r.signal?.move.own != null), day = signals?.asOf ?? (data ? jakartaDay(data.snapshotAt) : null);
  const index = data?.index, indexChange = index?.price && index.previousClose && (!signals || jakartaDay(index.quote.asOf) === signals.asOf) ? index.price / index.previousClose - 1 : null;
  const leader = split ? rows.filter(r => r.signal?.move.own != null).reduce((a, b) => Math.abs(b.signal!.move.own!) > Math.abs(a.signal!.move.own!) ? b : a) : null;
  const verdict = [
    index?.price ? t.indexMove(indexChange === null ? f.index(index.price) : indexChange === 0 ? t.flat : (indexChange > 0 ? t.up : t.down)(f.plain(Math.abs(indexChange)))) : null,
    leader ? t.leader(leader.symbol, f.pct(leader.signal!.move.own!)) : t.quotesOnly(rows.filter(r => (r.change ?? 0) > 0).length, rows.length),
  ].filter(Boolean).join(' ');

  return <>
    <a className="skip" href="#board">{t.skip}</a>
    <header className="bar">
      <a className="name" href={base}>IDX Lens</a>
      <input ref={searchRef} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} maxLength={60} />
      <div className="choices" role="group" aria-label={t.language}>{(['id', 'en'] as const).map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>{l === 'id' ? 'ID' : 'EN'}</button>)}</div>
      <button className="theme" aria-label={t.theme} title={t.theme} onClick={() => { const next = theme === 'dark' ? 'light' : 'dark'; setTheme(next); remember('idx-lens-theme', next); }}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M10 2.5a7.5 7.5 0 0 1 0 15Z" fill="currentColor" /></svg>
      </button>
    </header>
    <main>
      {!data || loaded === undefined ? <section className="waiting" aria-live="polite">{loading || data ? <p>{t.loading}</p> : <><p>{t.failed}</p><button className="action" onClick={refresh}>{t.retry}</button></>}</section> : <>
        <section className="verdict">
          <h1>{verdict}</h1>
          <p>{t.closing(f.date(day!), ageInDays(day!))}</p>
          {data.mode === 'demo' && <p className="note">{t.demo}</p>}
          {error && <p className="note" role="status">{t.kept} <button onClick={refresh}>{t.retry}</button></p>}
          {signals && ageInDays(signals.asOf) > MAX_AGE_DAYS && <p className="note">{t.expired}</p>}
          {!split && data.mode !== 'demo' && <p className="note">{t.noSplit}</p>}
        </section>
        <section id="board" aria-labelledby="board-title">
          <div className="heading"><h2 id="board-title">{split ? t.board : t.boardPlain}</h2>
            <div className="tools"><label>{t.sort} <select value={sort} onChange={e => setSort(e.target.value as Sort)}>{split && <option value="own">{t.byOwn}</option>}<option value="change">{t.byChange}</option><option value="code">{t.byCode}</option></select></label>
              <button className="action" onClick={() => saveCsv(found, day!)} disabled={!found.length}>{t.download}</button></div></div>
          {found.length ? <Board rows={found} selected={current.symbol} select={select} showAdvice={rows.some(r => r.signal?.signal)} lang={lang} f={f} />
            : <p className="empty">{t.none} <button className="action" onClick={() => setQuery('')}>{t.clear}</button></p>}
          {split && <p className="soft">{t.boardNote}</p>}
        </section>
        {current && <Detail key={current.symbol} row={current} signals={signals} lang={lang} f={f} />}
        <footer><h2>{t.sources}</h2>
          <p>{t.sourceText(data.stocks[0]?.quote.source ?? data.provider, f.date(data.sources?.[0]?.checkedAt ?? data.fetchedAt))}</p>
          {signals && <p>{t.methodText}</p>}<p>{t.disclaimer}</p>
          <p><a href="https://github.com/bijanaditri-dotcom/idx-lens">{t.repo}</a></p></footer>
      </>}
    </main>
  </>;
}
