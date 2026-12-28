'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { MarketData, Stock } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { isUnusual, signalsSchema, type Signals } from '@/lib/signals';
import { breadth, DEFAULT_COLUMNS, indexMove, isStockHash, jakartaDay, netForeign, recentNews, rowsFrom, type Row } from '@/lib/dashboard';
import { stockDetailWireSchema } from '@/lib/wire-schema';
import { useMarket } from '@/hooks/use-market';
import { useResearchScan } from '@/hooks/use-research-scan';
import { useIsMac, useMedia, useNow, useStored } from '@/hooks/use-stored';
import { Sparkline } from './charts';
import { ActionButton, Change, Flash, Help, tone } from './controls';
import { Dialog } from './dialog';
import { FlowPanel, NewsPanel } from './evidence';
import { MethodText, PreferencesPage, SourcesPage, type Theme } from './info';
import { LangProvider, useWords } from './lang';
import { MarketChart } from './market-chart';
import { DailyResearch, UniverseStatus } from './research-overview';
import { COLUMNS_KEY, Screener } from './screener';
import { BottomNav, Sidebar, Topbar, VIEWS, type View } from './shell';
import { EvaluationPage, NeedSignals, SignalsPage, SignalsSummary, UnusualPage } from './signals-view';
import { StockDetail } from './stock-detail';
import { WatchlistPanel } from './watchlist';

const DEFAULT_SAVED = ['BBCA', 'BBRI', 'BMRI', 'BBNI', 'TLKM', 'ASII'];
const DAY = 86_400_000;
function symbols(stored: string | null, fallback: string[]) {
  try { const value: unknown = JSON.parse(stored ?? 'null'); if (Array.isArray(value) && value.length <= 50 && value.every(x => typeof x === 'string' && isStockHash(x))) return [...new Set(value as string[])]; } catch { /* fall back */ }
  return fallback;
}

type Props = { initialData: MarketData | null; staticDataUrl?: string; signalsUrl?: string; initialSignals?: Signals | null };
export function Dashboard(props: Props) {
  const [stored, setLang] = useStored('idx-lens-lang');
  const guess = useMedia('all') && navigator.language.startsWith('en') ? 'en' : 'id', lang: Lang = stored === 'en' || stored === 'id' ? stored : guess;
  return <LangProvider lang={lang}><Workspace {...props} lang={lang} setLang={setLang} /></LangProvider>;
}

/** Read again with every new snapshot. undefined while loading, null when there is no readable file. */
function useSignals(url: string | undefined, initial: Signals | null, snapshot: string | undefined) {
  const [signals, setSignals] = useState<Signals | null | undefined>(url ? undefined : initial);
  useEffect(() => {
    if (!url || !snapshot) return;
    let active = true;
    fetch(url, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(value => { if (active) setSignals(value ? signalsSchema.parse(value) : null); }).catch(() => { if (active) setSignals(null); });
    return () => { active = false; };
  }, [url, snapshot]);
  return signals;
}

/** The exchange-wide list is compact, so the server application fetches one full stock at a time. */
function useFullStock(symbol: string | null) {
  const [state, setState] = useState<{ symbol: string; stock: Stock | null; error: boolean } | null>(null);
  useEffect(() => {
    if (!symbol) return;
    let active = true, busy = false, controller: AbortController | null = null;
    async function load() {
      if (!active || busy || document.visibilityState !== 'visible') return;
      busy = true; controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 35_000);
      try {
        const response = await fetch(`/api/market?symbol=${symbol}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const result = stockDetailWireSchema.parse(await response.json());
        if (active) setState({ symbol: symbol!, stock: result.stock as Stock, error: false });
      } catch { if (active) setState(s => ({ symbol: symbol!, stock: s?.symbol === symbol ? s.stock : null, error: true })); }
      finally { busy = false; clearTimeout(timeout); }
    }
    void load();
    const timer = setInterval(() => void load(), 60_000);
    document.addEventListener('visibilitychange', load);
    return () => { active = false; clearInterval(timer); controller?.abort(); document.removeEventListener('visibilitychange', load); };
  }, [symbol]);
  return state?.symbol === symbol ? state : null;
}

/** The address holds the page (#screener) or the open stock (#BBCA), so Back closes a stock and links can be shared. */
function useRoute() {
  const [view, setView] = useState<View>('overview'), [selected, setSelected] = useState<string | null>(null), opened = useRef(false);
  useEffect(() => {
    const read = () => {
      const hash = location.hash.slice(1);
      if (isStockHash(hash)) { setSelected(hash); return; }
      setSelected(null); opened.current = false;
      if ((VIEWS as readonly string[]).includes(hash)) setView(hash as View); else if (!hash) setView('overview');
    };
    read(); addEventListener('popstate', read);
    return () => removeEventListener('popstate', read);
  }, []);
  const go = useCallback((next: View) => { if (next !== view) history.pushState(null, '', next === 'overview' ? location.pathname + location.search : `#${next}`); setView(next); setSelected(null); scrollTo(0, 0); }, [view]);
  const open = useCallback((symbol: string) => { history.pushState(null, '', `#${symbol}`); opened.current = true; setSelected(symbol); }, []);
  const close = useCallback(() => {
    if (opened.current) history.back(); else { history.replaceState(null, '', view === 'overview' ? location.pathname + location.search : `#${view}`); setSelected(null); }
  }, [view]);
  return { view, selected, go, open, close };
}

function Workspace({ initialData, staticDataUrl, signalsUrl, initialSignals = null, lang, setLang }: Props & { lang: Lang; setLang: (lang: Lang) => void }) {
  const { t, f } = useWords(), { data, error, loading, refresh } = useMarket(initialData, staticDataUrl), loaded = useSignals(signalsUrl, initialSignals, data?.snapshotAt), signals = data?.mode === 'demo' ? null : loaded ?? null;
  const { view, selected, go, open, close } = useRoute(), searchRef = useRef<HTMLInputElement>(null), now = useNow(), mac = useIsMac();
  const mobile = useMedia('(max-width: 767px)'), narrow = useMedia('(max-width: 1099px)'), systemDark = useMedia('(prefers-color-scheme: dark)');
  const [themeText, setTheme] = useStored('idx-lens-theme'), theme: Theme = themeText === 'light' || themeText === 'system' ? themeText : 'dark', dark = theme === 'system' ? systemDark : theme === 'dark';
  const [sidebar, setSidebar] = useStored('idx-lens-sidebar'), collapsed = sidebar === null ? narrow : sidebar === 'closed';
  const [savedText, setSaved] = useStored('idx-lens-watchlist-v1'), saved = useMemo(() => symbols(savedText, DEFAULT_SAVED), [savedText]);
  const [recentText, setRecent] = useStored('idx-lens-recent'), recent = useMemo(() => symbols(recentText, []), [recentText]), [, setColumns] = useStored(COLUMNS_KEY);
  const [announcement, announce] = useState(''), isStatic = Boolean(staticDataUrl), exchangeWide = !isStatic && Boolean(data?.universe);
  const scan = useResearchScan(exchangeWide, data?.universe?.due ?? 0, refresh), full = useFullStock(exchangeWide ? selected : null);

  useEffect(() => { document.documentElement.lang = lang; document.title = view === 'overview' ? t.title : `${t.head[view]}, IDX Lens`; }, [lang, t, view]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.('input,select,textarea'), shortcut = e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey;
      if (document.querySelector('dialog[open]') || !(shortcut || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey))) return;
      e.preventDefault(); searchRef.current?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  // After a lost connection the last prices stay visible, but nothing is presented as a current label.
  const stocks = useMemo(() => data?.stocks.map(s => error ? { ...s, recommendation: 'INCOMPLETE' as const, quote: { ...s.quote, stale: true } } : s) ?? [], [data, error]);
  const rows = useMemo(() => rowsFrom(stocks, signals), [stocks, signals]);
  const news = useMemo(() => data ? recentNews(data, stocks, now ?? Date.parse(data.fetchedAt)) : [], [data, stocks, now]);
  const toggle = useCallback((symbol: string) => {
    const has = saved.includes(symbol);
    setSaved(JSON.stringify(has ? saved.filter(x => x !== symbol) : [...saved, symbol])); announce(has ? t.watch.removed(symbol) : t.watch.added(symbol));
  }, [saved, setSaved, t]);
  const pick = (symbol: string) => { setRecent(JSON.stringify([symbol, ...recent.filter(x => x !== symbol)].slice(0, 5))); open(symbol); };

  const hasFlow = stocks.some(s => s.foreignDaily !== null), nav = {
    view, go, saved: saved.filter(s => rows.some(r => r.symbol === s)).length, hidden: data?.daily ? [] : ['daily' as const],
    empty: data && loaded !== undefined ? [...(hasFlow ? [] : ['flow' as const]), ...(news.length ? [] : ['news' as const]), ...(signals ? [] : ['signals' as const, 'unusual' as const, 'evaluation' as const])] : [],
  };
  const age = data && now !== null ? Math.max(0, Math.floor((now - Date.parse(data.snapshotAt)) / DAY)) : null, demo = data?.mode === 'demo';
  const status = data ? { market: t.market[data.session.status], open: data.session.status === 'OPEN', note: data.session.calendarVerified ? null : t.market.estimate, data: error ? t.market.offline : demo ? t.market.demo : age === null ? t.market.fresh : t.market.old(age), warn: Boolean(error) || demo || (age ?? 0) > 4 } : null;
  const day = data ? jakartaDay(data.snapshotAt) : '';
  const current = selected ? exchangeWide ? full?.stock ? rowsFrom([full.stock], signals)[0] : null : rows.find(r => r.symbol === selected) ?? null : null;

  function page(market: MarketData) {
    const table = <Screener key={view} rows={rows} saved={saved} toggle={toggle} selected={selected} onSelect={open} day={day} page={view === 'screener' || view === 'watchlist' ? view : undefined} />;
    const watch = <WatchlistPanel rows={rows} saved={saved} toggle={toggle} onSelect={open} onOpen={() => go('watchlist')} />, chart = <MarketChart index={market.index} rows={rows} signals={signals} dark={dark} onSelect={open} />;
    switch (view) {
      case 'overview': return <>
        <Metrics data={market} rows={rows} signals={signals} go={go} />
        {mobile ? <>{watch}{table}{chart}</> : <><div className="chart-row">{chart}{watch}</div>{table}</>}
        {signals && <SignalsSummary signals={signals} now={now} onSelect={open} onOpen={() => go('signals')} />}
        {(hasFlow || news.length > 0) && <div className="halves panels">{hasFlow && <FlowPanel stocks={stocks} onSelect={open} onOpen={() => go('flow')} />}{news.length > 0 && <NewsPanel articles={news} stocks={stocks} onSelect={open} onOpen={() => go('news')} />}</div>}
        <Gaps items={[!signals && t.missing.signals, !hasFlow && t.missing.flow, !news.length && t.missing.news].filter(g => g !== false)} go={go} /></>;
      case 'daily': return <><DailyResearch data={market} onSelect={open} /><UniverseStatus data={market} scan={scan} /></>;
      case 'screener': case 'watchlist': return table;
      case 'flow': return <FlowPanel stocks={stocks} onSelect={open} onMethod={() => go('method')} />;
      case 'news': return <NewsPanel articles={news} stocks={stocks} onSelect={open} />;
      case 'signals': return signals ? <SignalsPage signals={signals} now={now} onSelect={open} /> : <NeedSignals />;
      case 'unusual': return signals ? <UnusualPage signals={signals} now={now} onSelect={open} /> : <NeedSignals />;
      case 'evaluation': return signals ? <EvaluationPage signals={signals} /> : <NeedSignals />;
      case 'sources': return <><SourcesPage data={market} signals={signals} news={{ all: news.length, social: news.filter(a => a.channel === 'social').length }} isStatic={isStatic} /><UniverseStatus data={market} scan={scan} /></>;
      case 'method': return <section className="panel"><MethodText heading="h2" /></section>;
      case 'preferences': return <PreferencesPage theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} saved={saved.length} clearSaved={() => setSaved('[]')} recent={recent.length} clearRecent={() => setRecent('[]')} resetColumns={() => setColumns(DEFAULT_COLUMNS.join(','))} />;
    }
  }

  return <div className="app" data-collapsed={collapsed ? '' : undefined}>
    <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>{t.skip}</a>
    {!mobile && <Sidebar {...nav} collapsed={collapsed} setCollapsed={next => setSidebar(next ? 'closed' : 'open')} />}
    <div className="shell">
      <Topbar stocks={stocks} recent={recent} onPick={pick} searchRef={searchRef} shortcut={mac ? '⌘K' : 'Ctrl K'} lang={lang} setLang={setLang} dark={dark} setDark={next => setTheme(next ? 'dark' : 'light')} status={status} go={go} />
      <main id="main" tabIndex={-1}><div className="content">
        {!data || loaded === undefined ? loading || data ? <Skeleton /> : <section className="panel failed" role="alert"><h1>{t.failed}</h1><p className="soft">{t.failedText}</p><ActionButton icon={RefreshCw} words={{ ...t.refresh, idle: t.retry }} run={refresh} /></section> : <>
          <header className="page-head"><div><h1>{t.head[view]}</h1><p>{view === 'overview' ? <Summary data={data} rows={rows} /> : t.lead[view]}</p>
            {view === 'overview' && <dl className="session"><div><dt>{t.summary.session}</dt><dd>{f.date(day)}</dd></div><div><dt>{t.summary.updated}</dt><dd>{f.stamp(data.fetchedAt)}</dd></div><div><dt>{t.summary.status}</dt><dd>{demo ? t.summary.demo : isStatic ? t.summary.snapshot : t.summary.feed}</dd></div></dl>}</div>
            {!['method', 'preferences'].includes(view) && <ActionButton icon={RefreshCw} words={t.refresh} run={refresh} />}</header>
          {demo && <p className="notice">{t.summary.demoNote}</p>}
          {error && <p className="notice" role="status">{t.summary.lost}</p>}
          {!demo && !error && view === 'overview' && age !== null && age > 4 && <p className="notice">{t.summary.stale(age)}</p>}
          {page(data)}
          <footer className="foot"><p>{t.method.disclaimer}</p></footer>
        </>}
      </div></main>
    </div>
    {mobile && <BottomNav {...nav} lang={lang} setLang={setLang} />}
    <p className="sr-only" role="status">{announcement}</p>
    {current && <StockDetail key={current.symbol} row={current} signals={signals} now={now} dark={dark} saved={saved.includes(current.symbol)} onSave={() => toggle(current.symbol)} onClose={close} />}
    {selected && !current && exchangeWide && <Dialog title={t.detail.label(selected)} onClose={close}>{full?.error ? <div className="empty"><div><strong>{t.detail.error}</strong><p>{t.detail.errorText}</p></div></div> : <div role="status"><p><strong>{t.detail.loading(selected)}</strong></p><p className="soft">{t.detail.loadingText}</p><div className="bone tall" /></div>}</Dialog>}
  </div>;
}

/** One plain sentence about the session, built only from values that exist. */
function Summary({ data, rows }: { data: MarketData; rows: Row[] }) {
  const { t, f } = useWords(), { price, change } = indexMove(data.index), count = breadth(rows), s = t.summary;
  return <>{[
    price === null ? null : change === null ? s.level(f.index(price)) : change === 0 ? s.flat(f.index(price)) : s.move((change > 0 ? s.up : s.down)(f.plain(Math.abs(change))), f.index(price)),
    count.known ? s.breadth(count.up, count.known) : null,
  ].filter(Boolean).join(' ')}</>;
}

function Metrics({ data, rows, signals, go }: { data: MarketData; rows: Row[]; signals: Signals | null; go: (view: View) => void }) {
  const { t, f } = useWords(), k = t.kpi, index = indexMove(data.index), count = breadth(rows), foreign = netForeign(data.stocks), unusual = signals?.stocks.filter(isUnusual).length ?? 0;
  return <section className="metrics" aria-label={k.label}>
    <div className="panel metric"><h2>{k.ihsg}<Help label={`${k.ihsg}, ${t.details}`}>{k.ihsgHelp}</Help></h2>
      {index.price === null ? <p className="value none">{k.unavailable}</p> : <p className="value"><Flash value={index.price}>{f.index(index.price)}</Flash>{index.change !== null && <Change value={index.change} />}</p>}
      <p className="soft">{index.price === null ? k.noIndex : index.points === null ? k.noPrevious : k.points(f.points(index.points))}</p><Sparkline candles={data.index.candles} change={index.change} /></div>
    <div className="panel metric"><h2>{k.foreign}<Help label={`${k.foreign}, ${t.details}`}>{k.foreignHelp}</Help></h2>
      {foreign.net === null ? <><p className="value none">{k.unavailable}</p><p className="soft">{k.noForeign}</p></> : <><p className={`value ${tone(foreign.net)}`}><Flash value={foreign.net}>{f.moneySigned(foreign.net)}</Flash></p><p className="soft">{foreign.net >= 0 ? k.buying : k.selling}, {k.from(foreign.stocks)}</p></>}</div>
    <div className="panel metric"><h2>{k.breadth}<Help label={`${k.breadth}, ${t.details}`}>{k.breadthHelp}</Help></h2>
      {count.known ? <><p className="value"><Flash value={count.up}>{count.up}</Flash> <small>{k.of(count.known)}</small></p><div className="tone-track" role="img" aria-label={k.counts(count.up, count.flat, count.down)}>{([['positive', count.up], ['neutral', count.flat], ['negative', count.down]] as const).map(([name, n]) => n > 0 && <i key={name} className={name} style={{ flexGrow: n }} />)}</div><p className="soft">{k.counts(count.up, count.flat, count.down)}. {k.scope(count.total)}</p></> : <p className="value none">{k.unavailable}</p>}</div>
    <div className="panel metric"><h2>{k.signals}<Help label={`${k.signals}, ${t.details}`}>{k.signalsHelp}</Help></h2>
      {signals ? <><p className="value"><Flash value={unusual}>{unusual}</Flash> <small>{k.of(signals.stocks.length)}</small></p><p className="soft">{k.trendUp(signals.stocks.filter(s => s.trend.up).length, f.date(signals.asOf))}</p></> : <><p className="value none">{k.unavailable}</p><p className="soft">{k.noSignals}</p></>}
      <button type="button" className="link" onClick={() => go('signals')}>{t.details}</button></div>
  </section>;
}

function Gaps({ items, go }: { items: string[]; go: (view: View) => void }) {
  const { t } = useWords();
  return items.length ? <section className="gaps wide" aria-labelledby="gaps-title"><h2 id="gaps-title">{t.missing.title}</h2><ul>{items.map(i => <li key={i}>{i}</li>)}</ul><p className="soft">{t.missing.text} <button type="button" className="link" onClick={() => go('sources')}>{t.nav.sources}</button></p></section> : null;
}

/** Same boxes as the loaded overview, so nothing jumps when the data arrives. */
function Skeleton() {
  const { t } = useWords();
  return <div className="skeleton" role="status" aria-label={t.loading}><div className="bone title" /><div className="metrics">{[0, 1, 2, 3].map(i => <div key={i} className="panel metric"><div className="bone" /><div className="bone value-bone" /><div className="bone" /></div>)}</div>
    <div className="chart-row"><div className="panel"><div className="bone tall" /></div><div className="panel"><div className="bone tall" /></div></div></div>;
}
