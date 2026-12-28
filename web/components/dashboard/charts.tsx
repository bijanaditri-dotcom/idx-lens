'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ExternalLink, WifiOff } from 'lucide-react';
import type { Candle, Stock } from '@/lib/types';
import type { Signals, StockSignal } from '@/lib/signals';
import type { Row } from '@/lib/dashboard';
import { average } from '@/lib/dashboard';
import { emaSeries } from '@/lib/analysis/indicators';
import { MISSING } from '@/lib/i18n';
import { Change, tone } from './controls';
import { useWords } from './lang';

function useSize() {
  const ref = useRef<HTMLDivElement>(null), [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) }));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Round axis values inside [low, high]. */
function ticks(low: number, high: number, count = 5) {
  const raw = (high - low) / count, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(m => m * power).find(s => s >= raw)!;
  const result: number[] = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) result.push(v);
  return result;
}
const path = (points: ([number, number] | null)[]) =>
  points.map((p, i) => p && `${i && points[i - 1] ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).filter(Boolean).join('');
const arrow = (e: KeyboardEvent) => e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
const clampIndex = (i: number, last: number) => Math.max(0, Math.min(last, i));

export function Sparkline({ candles, change }: { candles: Candle[]; change: number | null }) {
  const values = candles.slice(-30).map(c => c.close);
  if (values.length < 2) return null;
  const low = Math.min(...values), span = Math.max(...values) - low || 1;
  return <svg className={`spark ${tone(change)}`} viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
    <path d={path(values.map((v, i) => [i / (values.length - 1) * 100, 25 - (v - low) / span * 22]))} vectorEffect="non-scaling-stroke" />
  </svg>;
}

/** Market part from zero, own part from there to the total: two lanes on one shared scale. */
export function SplitBar({ market, own, max, label }: { market: number; own: number; max: number; label: string }) {
  const x = (v: number) => 100 + (v / max) * 96, total = market + own;
  const lane = (from: number, to: number) => ({ x: Math.min(x(from), x(to)), width: Math.max(1.5, Math.abs(x(to) - x(from))) });
  return <svg className="split" viewBox="0 0 200 26" preserveAspectRatio="none" role="img" aria-label={label}>
    <line x1="100" x2="100" y1="0" y2="26" className="zero" vectorEffect="non-scaling-stroke" />
    <rect {...lane(0, market)} y="3" height="8" className="fill-market" />
    <line x1={x(market)} x2={x(market)} y1="3" y2="23" className="step" vectorEffect="non-scaling-stroke" />
    <rect {...lane(market, total)} y="15" height="8" className="fill-own" />
  </svg>;
}

export type Lines = { average: boolean; ema: boolean; volume: boolean };

/** Price with its volume in a separate pane. The values under the crosshair are read out above the plot. */
export function PriceChart({ name, candles, sessions, lines, stock, signals, digits = 0, tall = false }: {
  name: string; candles: Candle[]; sessions: number; lines: Lines; stock?: StockSignal | null; signals?: Signals | null; digits?: 0 | 2; tall?: boolean;
}) {
  const { t, f } = useWords(), [ref, { width, height }] = useSize(), [at, setAt] = useState<number | null>(null);
  const value = digits ? f.index : f.price, fast = signals?.fast ?? 50, slow = signals?.slow ?? 200;
  const from = Math.max(0, candles.length - sessions), shown = useMemo(() => candles.slice(from), [candles, from]);
  const series = useMemo(() => {
    const closes = candles.map(c => c.close);
    return { fast: average(closes, fast).slice(from), slow: average(closes, slow).slice(from), ema: emaSeries(closes, 20).slice(from) };
  }, [candles, from, fast, slow]);
  const drawn = [lines.average && { key: 'fast', label: t.chart.average(fast), values: series.fast }, lines.average && { key: 'slow', label: t.chart.average(slow), values: series.slow }, lines.ema && { key: 'ema', label: 'EMA 20', values: series.ema }]
    .filter(line => line !== false).filter(line => line.values.some(v => v !== null));
  const last = shown.at(-1)!, end = shown.length - 1, ranges = stock?.date === last.time ? stock.ranges : null;
  const ahead = ranges ? Math.max(5, Math.round(shown.length * .09)) : 0;
  const right = digits ? 68 : 58, bottom = 26, top = 8, hasVolume = lines.volume && shown.some(c => c.volume > 0);
  const volumeHeight = hasVolume ? Math.round(height * .16) : 0, floor = height - bottom - (hasVolume ? volumeHeight + 12 : 0);
  const all = [...shown.map(c => c.close), ...drawn.flatMap(l => l.values), ...(ranges?.flat() ?? [])].filter((v): v is number => v !== null);
  const pad = (Math.max(...all) - Math.min(...all)) * .06 || 1, low = Math.min(...all) - pad, high = Math.max(...all) + pad;
  const plot = Math.max(10, width - right), steps = Math.max(1, end + ahead), x = (i: number) => 2 + i / steps * (plot - 4);
  const y = (v: number) => top + (1 - (v - low) / (high - low)) * (floor - top);
  const maxVolume = Math.max(1, ...shown.map(c => c.volume)), barWidth = Math.max(1, Math.min(14, (plot - 4) / steps - 2));
  const fan = ([lo, hi]: [number, number]) => `M${x(end)},${y(last.close)}L${x(end + ahead)},${y(hi)}L${x(end + ahead)},${y(lo)}Z`;
  const point = at === null ? null : clampIndex(at, end), read = shown[point ?? end];
  const labels = Math.max(2, Math.min(6, Math.floor(plot / 110))), marks = [...new Set(Array.from({ length: labels }, (_, k) => Math.round(k * end / (labels - 1))))];
  const dateLabel = shown.length > 260 ? f.monthYear : f.dayMonth;
  const move = (e: PointerEvent<SVGSVGElement>) => setAt(clampIndex(Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - 2) / (plot - 4) * steps), end));
  return <div className="chart">
    <div className="readout" aria-live={point === null ? 'off' : 'polite'}>
      <span>{f.date(read.time)}</span><span><i className="key close" />{t.chart.close} <b>{value(read.close)}</b></span>
      {drawn.map(l => { const v = l.values[point ?? end]; return <span key={l.key}><i className={`key ${l.key}`} />{l.label} <b>{value(v)}</b></span>; })}
      {hasVolume && <span><i className="key volume" />{t.chart.volume} <b>{f.big(read.volume)}</b></span>}
    </div>
    <div className={`plot ${tall ? 'tall' : ''}`} ref={ref}>
      {width > 0 && height > 0 && <svg width={width} height={height} role="img" tabIndex={0} aria-label={t.chart.aria(name, f.date(shown[0].time), value(shown[0].close), f.date(last.time), value(last.close))}
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={e => { const step = arrow(e); if (step) { e.preventDefault(); setAt(clampIndex((at ?? end + 1) + step, end)); } }}>
        {ticks(low, high, Math.max(2, Math.floor(floor / 44))).map(v => <g key={v}><line x1="0" x2={plot} y1={y(v)} y2={y(v)} className="grid" />{Math.abs(y(v) - y(read.close)) > 16 && <text x={plot + 8} y={y(v) + 4}>{f.price(v)}</text>}</g>)}
        {marks.map((i, k) => <text key={i} x={x(i)} y={height - 6} textAnchor={k === 0 ? 'start' : k === marks.length - 1 && !ahead ? 'end' : 'middle'}>{dateLabel(shown[i].time)}</text>)}
        {hasVolume && shown.map((c, i) => { const h = c.volume / maxVolume * volumeHeight; return <rect key={c.time} className={`volume ${i === point ? 'on' : ''}`} x={x(i) - barWidth / 2} width={barWidth} y={height - bottom - h} height={h} />; })}
        {ranges && <><path d={fan(ranges[1])} className="fan wide" /><path d={fan(ranges[0])} className="fan" /></>}
        {drawn.map(l => <path key={l.key} d={path(l.values.map((v, i) => v === null ? null : [x(i), y(v)]))} className={`line ${l.key}`} />)}
        <path d={path(shown.map((c, i) => [x(i), y(c.close)]))} className="line close" />
        {point === null ? <><circle cx={x(end)} cy={y(last.close)} r="4" className="dot-end" /><Tag x={plot + 2} y={y(last.close)} width={right - 4} text={value(last.close)} /></> : <>
          <line x1={x(point)} x2={x(point)} y1={top} y2={height - bottom} className="cross" /><line x1="0" x2={plot} y1={y(read.close)} y2={y(read.close)} className="cross" />
          <circle cx={x(point)} cy={y(read.close)} r="4.5" className="dot-end" /><Tag x={plot + 2} y={y(read.close)} width={right - 4} text={value(read.close)} /></>}
      </svg>}
    </div>
    <details className="as-table"><summary>{t.table}</summary><div className="scroll" tabIndex={0} role="region" aria-label={t.table}><table><thead><tr><th>{t.date}</th><th className="n">{t.chart.open}</th><th className="n">{t.chart.high}</th><th className="n">{t.chart.low}</th><th className="n">{t.chart.close}</th><th className="n">{t.chart.volume}</th></tr></thead>
      <tbody>{shown.slice().reverse().map(c => <tr key={c.time}><td>{f.date(c.time)}</td><td className="n">{value(c.open)}</td><td className="n">{value(c.high)}</td><td className="n">{value(c.low)}</td><td className="n">{value(c.close)}</td><td className="n">{f.big(c.volume)}</td></tr>)}</tbody></table></div></details>
  </div>;
}
function Tag({ x, y, width, text }: { x: number; y: number; width: number; text: string }) {
  return <g className="tag"><rect x={x} y={y - 10} width={width} height="20" rx="4" /><text x={x + 6} y={y + 4}>{text}</text></g>;
}

/** Real change of each stock, for data that has prices but no history to draw. */
export function MovesChart({ rows, index, onSelect }: { rows: Row[]; index: { change: number | null }; onSelect: (symbol: string) => void }) {
  const { t } = useWords(), known = rows.filter(r => r.change !== null).sort((a, b) => b.change! - a.change!);
  const picked = known.length > 12 ? [...known.slice(0, 6), ...known.slice(-6)] : known;
  const max = Math.max(.005, Math.abs(index.change ?? 0), ...picked.map(r => Math.abs(r.change!)));
  const bar = (v: number) => <span className="move-track" aria-hidden="true"><i className={tone(v)} style={{ left: `${v < 0 ? 50 + v / max * 50 : 50}%`, width: `${Math.max(.4, Math.abs(v) / max * 50)}%` }} /></span>;
  if (!picked.length) return <p className="soft">{t.chart.noMoves}</p>;
  return <ul className="moves">
    {index.change !== null && <li className="index"><div><strong>IHSG</strong>{bar(index.change)}<Change value={index.change} /></div></li>}
    {picked.map(r => <li key={r.symbol}><button type="button" onClick={() => onSelect(r.symbol)}><strong>{r.symbol}</strong>{bar(r.change!)}<Change value={r.change} /></button></li>)}
  </ul>;
}

/** Each range as a share of its own reference price, so stocks compare on one axis. */
export function RangePlot({ stocks, signals, onSelect }: { stocks: StockSignal[]; signals: Signals; onSelect?: (symbol: string) => void }) {
  const { t, f } = useWords(), rows = stocks.filter(s => s.ranges);
  if (!rows.length) return <p className="soft">{t.none}</p>;
  const max = Math.max(...rows.flatMap(s => s.ranges![1].map(v => Math.abs(v / s.close - 1)))) * 1.05;
  const span = ([lo, hi]: [number, number], close: number) => ({ left: `${50 + (lo / close - 1) / max * 50}%`, right: `${50 - (hi / close - 1) / max * 50}%` });
  return <div className="ranges">
    <p className="range-text soft">{t.signal.rangeLevel(f.whole(signals.levels[0]))}</p><ul>{rows.map(s => {
      const symbol = s.ticker.slice(0, 4), [inner, outer] = s.ranges!;
      const body = <><strong>{symbol}</strong><span className="range-track" aria-hidden="true"><i className="outer" style={span(outer, s.close)} /><i className="inner" style={span(inner, s.close)} /><i className="mid" /></span>
        <span className="range-text">{t.signal.rangeTo(f.price(inner[0]), f.price(inner[1]))}</span></>;
      return <li key={symbol}>{onSelect ? <button type="button" onClick={() => onSelect(symbol)}>{body}</button> : <div>{body}</div>}</li>;
    })}</ul>
    <p className="legend"><span><i className="key inner" />{t.signal.rangeLevel(f.whole(signals.levels[0]))}</span><span><i className="key outer" />{t.signal.rangeLevel(f.whole(signals.levels[1]))}</span><span><i className="key mid" />{t.signal.reference}</span></p>
  </div>;
}

export function MonitorChart({ points, name }: { points: StockSignal['monitor']; name: string }) {
  const { t, f } = useWords(), [ref, { width }] = useSize(), [at, setAt] = useState<number | null>(null);
  const height = 150, pad = 10, right = 36, last = points.length - 1, alarms = points.filter(p => p.alarm).length;
  const max = Math.max(3, ...points.map(p => Math.max(Math.abs(p.z), p.limit ?? 0))) * 1.1, plot = Math.max(10, width - right);
  const x = (i: number) => pad + i / Math.max(1, last) * (plot - 2 * pad), y = (v: number) => height / 2 - v / max * (height / 2 - pad);
  const limit = (sign: number) => path(points.map((p, i) => p.limit === null ? null : [x(i), y(sign * p.limit)])), p = points[at ?? last];
  const move = (e: PointerEvent<SVGSVGElement>) => setAt(clampIndex(Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - pad) / (plot - 2 * pad) * last), last));
  return <div className="chart">
    <div className="readout" aria-live={at === null ? 'off' : 'polite'}><span>{f.date(p.date)}</span><span>{t.signal.size} <b>{f.decimal(p.z)}</b></span><span>{t.signal.limit} <b>{p.limit === null ? MISSING : `±${f.decimal(p.limit)}`}</b></span>{p.alarm && <span className="flag">{t.signal.unusual}</span>}</div>
    <div ref={ref} style={{ height }}>{width > 0 && <svg width={width} height={height} role="img" tabIndex={0} aria-label={`${name}. ${t.signal.alarms(alarms, points.length)}`}
      onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={e => { const step = arrow(e); if (step) { e.preventDefault(); setAt(clampIndex((at ?? last + 1) + step, last)); } }}>
      <line x1="0" x2={plot} y1={y(0)} y2={y(0)} className="grid" /><text x={plot + 6} y={y(0) + 4}>0</text>
      {[1, -1].map(s => <path key={s} d={limit(s)} className="limit" />)}
      {points[last].limit !== null && [1, -1].map(s => <text key={s} x={plot + 6} y={y(s * points[last].limit!) + 4}>{f.decimal(s * points[last].limit!)}</text>)}
      <path d={path(points.map((q, i) => [x(i), y(q.z)]))} className="line thin" />
      {points.map((q, i) => q.alarm ? <rect key={q.date} x={x(i) - 5} y={y(q.z) - 5} width="10" height="10" transform={`rotate(45 ${x(i)} ${y(q.z)})`} className="alarm" /> : <circle key={q.date} cx={x(i)} cy={y(q.z)} r={i === at ? 4.5 : 2.6} className="dot" />)}
    </svg>}</div>
    <details className="as-table"><summary>{t.table}</summary><div className="scroll" tabIndex={0} role="region" aria-label={t.table}><table><thead><tr><th>{t.date}</th><th className="n">{t.signal.size}</th><th className="n">{t.signal.limit}</th><th>{t.signal.status}</th></tr></thead>
      <tbody>{points.slice().reverse().map(q => <tr key={q.date}><td>{f.date(q.date)}</td><td className="n">{f.decimal(q.z)}</td><td className="n">{q.limit === null ? MISSING : `±${f.decimal(q.limit)}`}</td><td>{q.alarm ? t.signal.unusual : t.signal.usual}</td></tr>)}</tbody></table></div></details>
  </div>;
}

export function flowRows(stocks: Stock[]) {
  const fresh = stocks.filter(s => s.flowSource && !s.flowSource.stale), totals = new Map<string, number>();
  for (const flow of fresh.flatMap(s => s.foreignFlows)) totals.set(flow.date, (totals.get(flow.date) ?? 0) + flow.buy - flow.sell);
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).slice(-5).map(([date, net]) => ({ date, net }));
}
export function FlowChart({ stocks }: { stocks: Stock[] }) {
  const { t, f } = useWords(), rows = useMemo(() => flowRows(stocks), [stocks]), max = Math.max(1, ...rows.map(r => Math.abs(r.net)));
  return <ul className="flow-bars" aria-label={t.flow.aria}>{rows.map(r => <li key={r.date}><span>{f.dayMonth(r.date)}</span><span className="move-track" aria-hidden="true"><i className={tone(r.net)} style={{ left: `${r.net < 0 ? 50 + r.net / max * 50 : 50}%`, width: `${Math.max(.4, Math.abs(r.net) / max * 50)}%` }} /></span><b className={tone(r.net)}>{f.moneySigned(r.net)}</b></li>)}</ul>;
}

export function TradingViewChart({ symbol, dark }: { symbol: string; dark: boolean }) {
  const { t, lang } = useWords(), container = useRef<HTMLDivElement>(null), key = `${symbol} ${dark} ${lang}`;
  const [result, setResult] = useState<{ key: string; status: 'ready' | 'error' } | null>(null), status = result?.key === key ? result.status : 'loading';
  useEffect(() => {
    const target = container.current;
    if (!target) return;
    target.replaceChildren();
    const widget = document.createElement('div'), script = document.createElement('script'), css = getComputedStyle(document.documentElement);
    widget.className = 'tradingview-widget-container__widget'; widget.style.height = '100%';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'; script.async = true;
    script.textContent = JSON.stringify({ autosize: true, symbol: `IDX:${symbol === 'IHSG' ? 'COMPOSITE' : symbol}`, interval: 'D', timezone: 'Asia/Jakarta', theme: dark ? 'dark' : 'light', style: '1', locale: lang === 'id' ? 'id' : 'en', backgroundColor: dark ? '#111B2B' : '#FFFFFF', gridColor: dark ? 'rgba(135,159,191,.08)' : 'rgba(60,80,110,.1)', allow_symbol_change: false, hide_side_toolbar: true, withdateranges: true, save_image: false, calendar: false, support_host: 'https://www.tradingview.com', fontFamily: css.fontFamily });
    script.onerror = () => setResult({ key, status: 'error' });
    target.appendChild(widget); target.appendChild(script);
    // An iframe appearing confirms embedding, not the exchange's data entitlement.
    const observer = new MutationObserver(() => { if (target.querySelector('iframe')) setResult({ key, status: 'ready' }); });
    observer.observe(target, { childList: true, subtree: true });
    const timeout = setTimeout(() => { if (!target.querySelector('iframe')) setResult({ key, status: 'error' }); }, 12_000);
    return () => { observer.disconnect(); clearTimeout(timeout); script.onerror = null; target.replaceChildren(); };
  }, [symbol, dark, lang, key]);
  const link = `https://www.tradingview.com/symbols/IDX-${symbol === 'IHSG' ? 'COMPOSITE' : symbol}/`;
  return <div className="tradingview">
    <div className="plot"><div ref={container} className="tradingview-widget-container" />
      {status !== 'ready' && <div className="tradingview-status" role="status">{status === 'error' && <WifiOff size={18} aria-hidden="true" />}<p>{status === 'loading' ? t.chart.tvLoading : t.chart.tvError}</p></div>}</div>
    <p className="soft"><a href={link} target="_blank" rel="noopener noreferrer">{t.chart.tvOpen}<ExternalLink size={13} aria-hidden="true" /></a> {t.chart.tvNote}</p>
  </div>;
}
