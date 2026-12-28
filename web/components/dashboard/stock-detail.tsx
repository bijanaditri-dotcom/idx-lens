'use client';
import { useState, type ReactNode } from 'react';
import type { Row } from '@/lib/dashboard';
import { advice, ageInDays, isUnusual, MAX_AGE_DAYS, type Signals } from '@/lib/signals';
import { MonitorChart, RangePlot, SplitBar } from './charts';
import { BookmarkButton, Change, Flash, Help, Segmented, tone } from './controls';
import { Dialog } from './dialog';
import { ArticleItem } from './evidence';
import { MethodText } from './info';
import { useWords } from './lang';
import { ChartControls, SourceToggle, type Source } from './market-chart';
import { TrackRecord } from './signals-view';
import { Provenance, ScoreBars, ScoreLabel } from './ui';

function Facts({ items }: { items: [string, ReactNode][] }) {
  return <dl className="facts">{items.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}
type Tab = 'overview' | 'impact' | 'range' | 'fundamentals' | 'technical' | 'flow' | 'news' | 'method';

/** Only sections with data get a tab; the overview names what is missing and why. */
export function StockDetail({ row, signals, now, dark, saved, onSave, onClose }: { row: Row; signals: Signals | null; now: number | null; dark: boolean; saved: boolean; onSave: () => void; onClose: () => void }) {
  const { t, f, tr } = useWords(), { stock, signal } = row, d = t.detail, i = stock.indicators, last = stock.candles.at(-1);
  const [tab, setTab] = useState<Tab>('overview'), [source, setSource] = useState<Source>('own');
  const hasTechnical = i.rsi !== null || i.ema20 !== null;
  const tabs = ([['overview', true], ['impact', signal], ['range', signal], ['fundamentals', stock.fundamentals], ['technical', hasTechnical], ['flow', stock.foreignFlows.length], ['news', stock.articles.length], ['method', true]] as const).filter(([, on]) => on).map(([value]) => value);
  const gaps = [!last && t.missing.history, !signal && t.missing.signals, !stock.fundamentals && t.missing.fundamentals, !stock.foreignFlows.length && t.missing.flow, !stock.articles.length && t.missing.news].filter(g => g !== false);
  const lows = stock.candles.map(c => c.low), highs = stock.candles.map(c => c.high);
  const metrics: [keyof typeof d.metrics, (v: number | null) => string][] = [['per', f.index], ['pbv', f.index], ['roe', v => f.plain(v === null ? null : v / 100)], ['der', f.index], ['dividendYield', v => f.plain(v === null ? null : v / 100)], ['marketCap', f.money], ['revenueGrowth', v => f.plain(v === null ? null : v / 100)], ['netProfitMargin', v => f.plain(v === null ? null : v / 100)]];
  const move = signal?.move, state = signal && now !== null ? advice(signal, now) : null, age = signal && now !== null ? ageInDays(signal.date, now) : 0;

  return <Dialog title={d.label(stock.symbol)} onClose={onClose} heading={<div className="detail-name"><h2>{stock.symbol}</h2><p className="soft">{stock.name}{stock.sector !== 'Not supplied' && `, ${tr(stock.sector)}`}</p></div>}>
    <div className="detail-price"><p><strong><Flash value={row.price}>{row.price === null ? t.none : `Rp${f.price(row.price)}`}</Flash></strong> <Change value={row.change} />{signal && isUnusual(signal) && row.split && <span className="flag">{t.signal.unusual}</span>}</p>
      <BookmarkButton text symbol={stock.symbol} saved={saved} onToggle={onSave} /></div>
    <Provenance stamp={stock.quote} />
    <Segmented tabs label={d.section} value={tab} onChange={setTab} options={tabs.map(value => ({ value, label: d[value], panel: 'detail-panel' }))} />
    <div id="detail-panel" role="tabpanel" aria-labelledby={`detail-panel-tab-${tab}`} key={tab} className="tab-panel">
      {tab === 'overview' && <>
        {row.split && <p className="lead">{t.signal.sentence(f.pct(row.split.market + row.split.own), f.pct(row.split.market), f.pct(row.split.own))}</p>}
        {last ? <div className="detail-chart"><SourceToggle source={source} setSource={setSource} /><ChartControls symbol={stock.symbol} name={`${stock.symbol}, ${stock.name}`} candles={stock.candles} row={row} signals={signals} dark={dark} source={source} /></div>
          : <p className="soft">{t.chart.noHistory} <a href={`https://www.tradingview.com/symbols/IDX-${stock.symbol}/`} target="_blank" rel="noopener noreferrer">{t.chart.tvOpen}</a></p>}
        <h3>{d.facts}</h3>
        <Facts items={[[d.previous, f.price(row.previous)], ...(last ? [[d.dayRange, t.signal.rangeTo(f.price(last.low), f.price(last.high))], [d.volume, f.big(last.volume)], [d.week52, t.signal.rangeTo(f.price(Math.min(...lows)), f.price(Math.max(...highs)))]] as [string, ReactNode][] : [])]} />
        {stock.overallScore !== null && <div className="score-panel"><div><h3>{d.score}</h3><p className="figure"><strong>{f.price(stock.overallScore)}</strong> <ScoreLabel value={stock.recommendation} /></p><p className="soft">{d.scoreNote(f.whole(stock.coverage))}</p></div><ScoreBars stock={stock} /></div>}
        {gaps.length > 0 && <div className="gaps"><h3>{t.missing.title}</h3><ul>{gaps.map(g => <li key={g}>{g}</li>)}</ul></div>}
      </>}
      {tab === 'impact' && signal && move && <>
        {age > MAX_AGE_DAYS && <p className="notice">{t.signal.old(f.date(signal.date), age)}</p>}
        {move.market !== null && move.own !== null ? <>
          <p className="lead">{t.signal.sentence(f.pct(move.total), f.pct(move.market), f.pct(move.own))}</p>
          <SplitBar market={move.market} own={move.own} max={Math.max(.005, Math.abs(move.market), Math.abs(move.total))} label={t.signal.split} />
          <Facts items={[[t.signal.total, <Change key="t" value={move.total} />], [t.signal.market, <><i className="key market" /><Change value={move.market} /></>], [t.signal.own, <><i className="key own" /><Change value={move.own} /></>], [t.signal.beta, <>{f.index(move.beta)} <Help label={t.signal.beta}>{t.signal.betaText}</Help></>]]} />
          <p className="soft">{t.signal.session(f.date(signal.date))}. {t.signal.splitText}</p></> : <p className="notice">{t.signal.monitorNone}</p>}
        <h3>{t.signal.monitor}</h3>
        {signal.monitor.length ? <><p className="soft">{t.signal.monitorText} {t.signal.alarms(signal.monitor.filter(p => p.alarm).length, signal.monitor.length)}</p><MonitorChart points={signal.monitor} name={stock.symbol} /></> : <p className="soft">{t.signal.monitorNone}</p>}
      </>}
      {tab === 'range' && signal && signals && <>
        {age > MAX_AGE_DAYS && <p className="notice">{t.signal.old(f.date(signal.date), age)}</p>}
        <h3>{t.signal.ranges}</h3>
        {signal.ranges ? <><RangePlot stocks={[signal]} signals={signals} />
          <Facts items={[...signals.levels.map((level, k): [string, ReactNode] => [t.signal.rangeLevel(f.whole(level)), t.signal.rangeTo(`Rp${f.price(signal.ranges![k][0])}`, f.price(signal.ranges![k][1]))]), [t.signal.reference, `Rp${f.price(signal.close)}`], [t.signal.horizon, t.signal.sessions(signals.horizon)]]} />
          <p className="soft">{t.signal.rangesText(f.date(signal.date))} {signals.coverage && t.signal.held(f.share(signals.coverage.held[0]), f.share(signals.coverage.held[1]), f.price(signals.coverage.forecasts))}</p></> : <p className="soft">{t.none}</p>}
        <h3>{t.signal.trend}</h3>
        <p className="lead">{(signal.trend.up ? t.signal.above : t.signal.below)(signals.fast, signals.slow, f.date(signal.trend.since))}</p><p className="soft">{t.signal.descriptive}</p>
        {state && <div className="notice"><h4>{t.rule.localTitle}</h4><p><strong>{t.rule[state.action]}</strong>{state.why && `. ${t.rule[state.why]}`}</p></div>}
        <h3>{t.rule.record}</h3><TrackRecord signals={signals} />
      </>}
      {tab === 'fundamentals' && stock.fundamentals && <>
        <Facts items={metrics.map(([key, show]) => [d.metrics[key], show(stock.fundamentals![key])])} />
        {stock.fundamentalNotes?.length ? <><h3>{d.calculated}</h3><ul className="soft" lang="en">{stock.fundamentalNotes.map(n => <li key={n}>{n}</li>)}</ul></> : null}
        <p className="soft">{tr(stock.layers.fundamental.note)} {d.fundNote}</p><Provenance stamp={stock.fundamentalSource} />
      </>}
      {tab === 'technical' && <>
        <Facts items={[[d.techTrend, d.trends[i.trend]], ...(['rsi', 'macd', 'macdSignal', 'histogram', 'ema20', 'ema50', 'sma200', 'relativeVolume', 'support', 'resistance'] as const).map((key): [string, ReactNode] => [d.tech[key], f.index(i[key])])]} />
        <h3>{d.crossings}</h3>{i.signals.length ? <ul>{i.signals.map(s => <li key={s}>{tr(s.replace(/ · (BUY|SELL|WATCH)$/, m => m === ' · BUY' ? ' ↑' : m === ' · SELL' ? ' ↓' : ''))}</li>)}</ul> : <p className="soft">{d.noCrossings}</p>}
        <p className="soft">{d.techNote} {t.signal.descriptive}</p>
      </>}
      {tab === 'flow' && <>
        <Facts items={[[t.flow.title, t.flow.patterns[stock.bandar]], [d.daily, <span key="d" className={tone(stock.foreignDaily)}>{f.moneySigned(stock.foreignDaily)}</span>], [d.weekly, <span key="w" className={tone(stock.foreignWeekly)}>{f.moneySigned(stock.foreignWeekly)}</span>], [d.cmf, f.index(i.cmf)], [d.coverage, f.whole(stock.layers.flow.coverage)]]} />
        <div className="scroll" tabIndex={0} role="region" aria-label={t.flow.title}><table><thead><tr><th>{t.date}</th><th className="n">{d.buy}</th><th className="n">{d.sell}</th><th className="n">{d.net}</th></tr></thead>
          <tbody>{stock.foreignFlows.slice(-5).map(x => <tr key={x.date}><td>{f.date(x.date)}</td><td className="n">{f.money(x.buy)}</td><td className="n">{f.money(x.sell)}</td><td className={`n ${tone(x.buy - x.sell)}`}>{f.moneySigned(x.buy - x.sell)}</td></tr>)}</tbody></table></div>
        <p className="soft">{tr(stock.layers.flow.note)} {d.flowNote}</p><Provenance stamp={stock.flowSource} />
      </>}
      {tab === 'news' && <><ul className="articles">{stock.articles.map(a => <ArticleItem key={a.id} article={a} />)}</ul><p className="soft">{t.news.note} {t.news.detail}</p><Provenance stamp={stock.sentimentSource} /></>}
      {tab === 'method' && <MethodText />}
    </div>
  </Dialog>;
}
