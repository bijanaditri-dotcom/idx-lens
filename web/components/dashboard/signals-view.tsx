'use client';
import { useMemo } from 'react';
import { ArrowRight, Sigma } from 'lucide-react';
import { ageInDays, isUnusual, MAX_AGE_DAYS, type Signals, type StockSignal } from '@/lib/signals';
import { MonitorChart, RangePlot, SplitBar } from './charts';
import { Change, Empty } from './controls';
import { useWords } from './lang';

type Props = { signals: Signals; now: number | null; onSelect: (symbol: string) => void };
type Split = StockSignal & { move: { market: number; own: number } };
const code = (s: StockSignal) => s.ticker.slice(0, 4);
const bySize = (signals: Signals) => signals.stocks.filter((s): s is Split => s.move.own !== null && s.move.market !== null).sort((a, b) => Math.abs(b.move.own) - Math.abs(a.move.own));

export function NeedSignals() {
  const { t } = useWords();
  return <section className="panel"><Empty icon={Sigma} title={t.signal.needTitle}><p>{t.signal.need}</p><ul>{t.signal.needs.map(n => <li key={n}>{n}</li>)}</ul></Empty></section>;
}
function OldNote({ signals, now }: { signals: Signals; now: number | null }) {
  const { t, f } = useWords(), age = now === null ? 0 : ageInDays(signals.asOf, now);
  return age > MAX_AGE_DAYS ? <p className="notice">{t.signal.old(f.date(signals.asOf), age)}</p> : null;
}

/** The overview shows what the table cannot: the stock that left the market furthest, and the ranges. */
export function SignalsSummary({ signals, now, onSelect, onOpen }: Props & { onOpen: () => void }) {
  const { t, f } = useWords(), leader = useMemo(() => bySize(signals)[0], [signals]);
  return <section className="panel" aria-labelledby="signals-title">
    <div className="panel-head"><div><h2 id="signals-title">{t.nav.signals}</h2><p className="soft">{t.signal.session(f.date(signals.asOf))}</p></div><button type="button" className="link" onClick={onOpen}>{t.details}<ArrowRight size={15} aria-hidden="true" /></button></div>
    <OldNote signals={signals} now={now} />
    <div className="halves">
      {leader && <div><h3>{t.signal.leader(code(leader))}</h3><p className="soft">{t.signal.sentence(f.pct(leader.move.total), f.pct(leader.move.market), f.pct(leader.move.own))}</p>
        {leader.monitor.length > 0 && <MonitorChart points={leader.monitor} name={code(leader)} />}</div>}
      <div><h3>{t.signal.ranges}</h3><RangePlot stocks={signals.stocks} signals={signals} onSelect={onSelect} /></div>
    </div>
  </section>;
}

export function SignalsPage({ signals, now, onSelect }: Props) {
  const { t, f } = useWords(), rows = bySize(signals), max = Math.max(.01, ...rows.flatMap(s => [Math.abs(s.move.market), Math.abs(s.move.total)]));
  return <>
    <OldNote signals={signals} now={now} />
    <section className="panel" aria-labelledby="split-title">
      <div className="panel-head"><div><h2 id="split-title">{t.signal.split}</h2><p className="soft">{t.signal.session(f.date(signals.asOf))}</p></div><p className="legend"><span><i className="key market" />{t.signal.market}</span><span><i className="key own" />{t.signal.own}</span></p></div>
      {rows.length ? <ul className="split-list">{rows.map(s => <li key={s.ticker}><button type="button" onClick={() => onSelect(code(s))}>
        <strong>{code(s)}</strong><SplitBar market={s.move.market} own={s.move.own} max={max} label={t.signal.sentence(f.pct(s.move.total), f.pct(s.move.market), f.pct(s.move.own))} />
        <span><small>{t.signal.total}</small><Change value={s.move.total} /></span><span><small>{t.table1.cols.market}</small><Change value={s.move.market} /></span><span><small>{t.table1.cols.own}</small><Change value={s.move.own} /></span>
        <span className="state">{isUnusual(s) && <b className="flag">{t.signal.unusual}</b>}{s.trend.up ? t.signal.trendUp : t.signal.trendDown}</span>
      </button></li>)}</ul> : <p className="soft pad">{t.signal.monitorNone}</p>}
      <p className="soft">{t.signal.splitText}</p>
    </section>
    <section className="panel" aria-labelledby="ranges-title">
      <div className="panel-head"><div><h2 id="ranges-title">{t.signal.ranges}</h2><p className="soft">{t.signal.rangesText(f.date(signals.asOf))}</p></div></div>
      <RangePlot stocks={signals.stocks} signals={signals} onSelect={onSelect} />
      {signals.coverage && <p className="soft">{t.signal.held(f.share(signals.coverage.held[0]), f.share(signals.coverage.held[1]), f.price(signals.coverage.forecasts))}</p>}
    </section>
  </>;
}

export function UnusualPage({ signals, now, onSelect }: Props) {
  const { t, f } = useWords(), alarms = signals.stocks.flatMap(s => s.monitor.filter(p => p.alarm).map(p => ({ ...p, symbol: code(s) }))).sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <OldNote signals={signals} now={now} />
    <section className="panel" aria-labelledby="alarms-title">
      <div className="panel-head"><h2 id="alarms-title">{t.signal.recent}</h2></div>
      {alarms.length ? <ul className="alarm-list">{alarms.map(a => <li key={a.symbol + a.date}><button type="button" onClick={() => onSelect(a.symbol)}><strong>{a.symbol}</strong><span>{f.date(a.date)}</span><span className="soft">{t.signal.size} <b>{f.decimal(a.z)}</b>, {t.signal.limit.toLowerCase()} ±{f.decimal(a.limit)}</span></button></li>)}</ul> : <p className="soft">{t.signal.noAlarms}</p>}
      <p className="soft">{t.signal.monitorText}</p>
    </section>
    <div className="halves panels">{signals.stocks.filter(s => s.monitor.length).map(s => <section key={s.ticker} className="panel" aria-label={code(s)}>
      <div className="panel-head"><div><h2>{code(s)}</h2><p className="soft">{t.signal.alarms(s.monitor.filter(p => p.alarm).length, s.monitor.length)}</p></div><button type="button" className="link" onClick={() => onSelect(code(s))} aria-label={`${t.details}, ${code(s)}`}>{t.details}<ArrowRight size={15} aria-hidden="true" /></button></div>
      <MonitorChart points={s.monitor} name={code(s)} /></section>)}</div>
  </>;
}

export function TrackRecord({ signals }: { signals: Signals }) {
  const { t, f } = useWords(), r = signals.trackRecord;
  if (!r) return <p className="soft">{t.rule.noRecord}</p>;
  const [low, high] = r.yearlyGap95;
  return <div className="record">
    <p><strong>{high < 0 ? t.rule.worse : low > 0 ? t.rule.better : t.rule.same}</strong></p>
    <div className="scroll" tabIndex={0} role="region" aria-label={`${t.rule.yearly}, ${t.rule.worst}`}><table><thead><tr><td /><th className="n">{t.rule.yearly}</th><th className="n">{t.rule.worst}</th></tr></thead><tbody>
      {([[t.rule.rule, r.rule], [t.rule.hold, r.hold]] as const).map(([name, x]) => <tr key={name}><th scope="row">{name}</th><td className="n">{f.share(x.yearlyReturn)}</td><td className="n">{f.share(x.worstFall)}</td></tr>)}
      <tr><th scope="row">{t.rule.gap}</th><td className="n" colSpan={2}>{t.signal.rangeTo(f.share(low), f.share(high))}</td></tr></tbody></table></div>
    <p className="soft">{t.rule.note(f.date(r.from), f.date(r.to), r.stocks, r.trades, f.plain(r.buyCost), f.plain(r.sellCost))}</p>
  </div>;
}

export function EvaluationPage({ signals }: { signals: Signals }) {
  const { t, f } = useWords(), c = signals.coverage;
  return <><div className="halves panels">
    <section className="panel" aria-labelledby="coverage-title"><div className="panel-head"><h2 id="coverage-title">{t.rule.coverage}</h2></div>
      {c ? <><ul className="coverage">{signals.levels.map((level, i) => <li key={level}><span>{t.signal.rangeLevel(f.whole(level))}</span><strong>{f.share(c.held[i])}</strong>
        <span className="coverage-track" aria-hidden="true"><i style={{ width: `${c.held[i] * 100}%` }} /><b style={{ left: `${level * 100}%` }} /></span><small>{t.rule.target(f.whole(level))}</small></li>)}</ul>
        <p className="soft">{t.rule.coverageText(f.price(c.forecasts), f.date(c.from), f.date(c.to))}</p></> : <p className="soft">{t.rule.noCoverage}</p>}</section>
    <section className="panel" aria-labelledby="record-title"><div className="panel-head"><h2 id="record-title">{t.rule.record}</h2></div><TrackRecord signals={signals} /></section>
  </div><p className="soft">{t.rule.forecast}</p></>;
}
