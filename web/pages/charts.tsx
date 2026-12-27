import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Candle } from '../lib/types';
import type { Signals, StockSignal } from './signals';
import { strings, type Formats, type Lang } from './strings';

/** Market part from zero, own part from there to the total: two lanes, one shared scale. */
export function SplitBar({ market, own, max, label }: { market: number; own: number; max: number; label: string }) {
  const x = (v: number) => 100 + (v / max) * 96;
  const lane = (from: number, to: number) => ({ x: Math.min(x(from), x(to)), width: Math.max(1.5, Math.abs(x(to) - x(from))) });
  const total = market + own;
  return <svg className="split" viewBox="0 0 200 30" preserveAspectRatio="none" role="img" aria-label={label}>
    <line x1="100" x2="100" y1="0" y2="30" className="zero" />
    <rect {...lane(0, market)} y="4" height="8" className="fill-market" />
    <line x1={x(market)} x2={x(market)} y1="4" y2="26" className="step" />
    <rect {...lane(market, total)} y="18" height="8" className="fill-own" />
  </svg>;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Four or fewer round axis values inside [low, high]. */
function ticks(low: number, high: number) {
  const raw = (high - low) / 4, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(m => m * power).find(s => s >= raw)!;
  const result: number[] = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) result.push(v);
  return result;
}

function average(values: number[], size: number) {
  let sum = 0;
  return values.map((v, i) => {
    sum += v - (i >= size ? values[i - size] : 0);
    return i >= size - 1 ? sum / size : null;
  });
}

const path = (points: ([number, number] | null)[]) =>
  points.map((p, i) => p && `${i && points[i - 1] ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).filter(Boolean).join('');

export function PriceChart({ candles, signals, stock, sessions, lang, f }: {
  candles: Candle[]; signals: Signals | null; stock: StockSignal | null; sessions: number; lang: Lang; f: Formats;
}) {
  const t = strings[lang], [ref, width] = useWidth(), [at, setAt] = useState<number | null>(null);
  const height = 300, right = 62, bottom = 26, top = 10;
  const closes = candles.map(c => c.close), fast = signals?.fast ?? 50, slow = signals?.slow ?? 200;
  const from = Math.max(0, candles.length - sessions), shown = candles.slice(from);
  const fastLine = average(closes, fast).slice(from), slowLine = average(closes, slow).slice(from);
  const last = shown.at(-1)!, ranges = stock?.date === last.time ? stock.ranges : null;
  const ahead = ranges ? Math.max(5, Math.round(shown.length * 0.09)) : 0;
  const values = [...shown.map(c => c.close), ...fastLine, ...slowLine, ...(ranges?.flat() ?? [])].filter((v): v is number => v !== null);
  const pad = (Math.max(...values) - Math.min(...values)) * 0.05 || 1, low = Math.min(...values) - pad, high = Math.max(...values) + pad;
  const plot = Math.max(10, width - right), x = (i: number) => (i / Math.max(1, shown.length - 1 + ahead)) * plot;
  const y = (v: number) => top + (1 - (v - low) / (high - low)) * (height - top - bottom);
  const end = shown.length - 1;
  const fan = (lo: number, hi: number) => `M${x(end)},${y(last.close)}L${x(end + ahead)},${y(hi)}L${x(end + ahead)},${y(lo)}Z`;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setAt(Math.max(0, Math.min(end, Math.round((px / plot) * (shown.length - 1 + ahead)))));
  };
  const point = at === null ? null : Math.min(at, end), marks = [0, Math.round(end / 2), end];
  return <div className="chart" ref={ref}>
    {width > 0 && <svg width={width} height={height} role="img" tabIndex={0}
      aria-label={`${t.history}. ${f.date(shown[0].time)}: ${f.price(shown[0].close)}. ${f.date(last.time)}: ${f.price(last.close)}.`}
      onPointerMove={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={e => {
        const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        if (step) { e.preventDefault(); setAt(Math.max(0, Math.min(end, (at ?? end + 1) + step))); }
      }}>
      {ticks(low, high).map(v => <g key={v}><line x1="0" x2={plot} y1={y(v)} y2={y(v)} className="grid" /><text x={plot + 8} y={y(v) + 4}>{f.price(v)}</text></g>)}
      {marks.map((i, k) => <text key={i} x={x(i)} y={height - 6} textAnchor={k === 0 ? 'start' : 'middle'}>{f.date(shown[i].time).replace(/ \d{4}$/, '')}</text>)}
      {ranges && <><path d={fan(...ranges[1])} className="fan wide" /><path d={fan(...ranges[0])} className="fan" /></>}
      <path d={path(slowLine.map((v, i) => v === null ? null : [x(i), y(v)]))} className="line slow" />
      <path d={path(fastLine.map((v, i) => v === null ? null : [x(i), y(v)]))} className="line fast" />
      <path d={path(shown.map((c, i) => [x(i), y(c.close)]))} className="line close" />
      <circle cx={x(end)} cy={y(last.close)} r="4" className="last" />
      {point !== null && <><line x1={x(point)} x2={x(point)} y1={top} y2={height - bottom} className="cross" /><circle cx={x(point)} cy={y(shown[point].close)} r="4" className="last" /></>}
    </svg>}
    {point !== null && <div className="tip" role="status" style={{ left: Math.min(x(point) + 12, Math.max(0, width - 190)) }}>
      <strong>{f.price(shown[point].close)}</strong><span>{f.date(shown[point].time)}</span>
      {fastLine[point] !== null && <span>{t.avg(fast)}: {f.price(fastLine[point]!)}</span>}
      {slowLine[point] !== null && <span>{t.avg(slow)}: {f.price(slowLine[point]!)}</span>}
    </div>}
    <ul className="legend">
      <li><i className="key close" />{t.closeLine}</li><li><i className="key fast" />{t.avg(fast)}</li><li><i className="key slow" />{t.avg(slow)}</li>
    </ul>
    <details><summary>{t.table}</summary><div className="scroll"><table><thead><tr><th>{t.date}</th><th>{t.price}</th></tr></thead>
      <tbody>{shown.slice().reverse().map(c => <tr key={c.time}><td>{f.date(c.time)}</td><td>{f.price(c.close)}</td></tr>)}</tbody></table></div></details>
  </div>;
}

export function MonitorChart({ points, lang, f }: { points: StockSignal['monitor']; lang: Lang; f: Formats }) {
  const t = strings[lang], [ref, width] = useWidth(), [at, setAt] = useState<number | null>(null);
  const height = 170, pad = 12, right = 34;
  const max = Math.max(3, ...points.map(p => Math.max(Math.abs(p.z), p.limit ?? 0))) * 1.08, plot = Math.max(10, width - right);
  const x = (i: number) => pad + (i / Math.max(1, points.length - 1)) * (plot - 2 * pad), y = (v: number) => height / 2 - (v / max) * (height / 2 - pad);
  const limit = (sign: number) => path(points.map((p, i) => p.limit === null ? null : [x(i), y(sign * p.limit)]));
  const p = at === null ? null : points[at];
  return <div className="chart" ref={ref}>
    {width > 0 && <svg width={width} height={height} role="img" tabIndex={0} aria-label={`${t.monitor} ${t.alarms(points.filter(q => q.alarm).length)}`}
      onPointerMove={e => setAt(Math.max(0, Math.min(points.length - 1, Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - pad) / (plot - 2 * pad) * (points.length - 1)))))}
      onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={e => {
        const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        if (step) { e.preventDefault(); setAt(Math.max(0, Math.min(points.length - 1, (at ?? points.length) + step))); }
      }}>
      <line x1="0" x2={plot} y1={y(0)} y2={y(0)} className="grid strong" /><text x={plot + 6} y={y(0) + 4}>0</text>
      <path d={limit(1)} className="limit" /><path d={limit(-1)} className="limit" />
      {points.at(-1)?.limit != null && [1, -1].map(s => <text key={s} x={plot + 6} y={y(s * points.at(-1)!.limit!) + 4}>{f.decimal(s * points.at(-1)!.limit!)}</text>)}
      <path d={path(points.map((q, i) => [x(i), y(q.z)]))} className="line thin" />
      {points.map((q, i) => q.alarm
        ? <rect key={q.date} x={x(i) - 5} y={y(q.z) - 5} width="10" height="10" transform={`rotate(45 ${x(i)} ${y(q.z)})`} className="alarm" />
        : <circle key={q.date} cx={x(i)} cy={y(q.z)} r={i === at ? 4.5 : 2.8} className="dot" />)}
    </svg>}
    {p && <div className="tip" role="status" style={{ left: Math.min(x(at!) + 12, Math.max(0, width - 170)) }}><strong>{f.decimal(p.z)}</strong><span>{f.date(p.date)}</span><span>{p.alarm ? t.unusual : t.usual}</span></div>}
    <details><summary>{t.table}</summary><div className="scroll"><table><thead><tr><th>{t.date}</th><th>{t.value}</th><th>{t.limit}</th><th>{t.status}</th></tr></thead>
      <tbody>{points.slice().reverse().map(q => <tr key={q.date}><td>{f.date(q.date)}</td><td>{f.decimal(q.z)}</td><td>{q.limit === null ? '' : `±${f.decimal(q.limit)}`}</td><td>{q.alarm ? t.unusual : t.usual}</td></tr>)}</tbody></table></div></details>
  </div>;
}
