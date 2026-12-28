'use client';
import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { IndexData } from '@/lib/types';
import type { Signals } from '@/lib/signals';
import { RANGES, indexMove, sessionsFor, type Range, type Row } from '@/lib/dashboard';
import { MovesChart, PriceChart, TradingViewChart, type Lines } from './charts';
import { Change, Flash, Segmented, Switch } from './controls';
import { Dialog } from './dialog';
import { useWords } from './lang';

export type Source = 'own' | 'tv';
export function SourceToggle({ source, setSource }: { source: Source; setSource: (source: Source) => void }) {
  const { t } = useWords();
  return <Segmented label={t.chart.source} value={source} onChange={setSource} options={[{ value: 'own', label: t.chart.own }, { value: 'tv', label: 'TradingView' }]} />;
}

/** Range and indicator controls around the price chart. Shared by the overview and the stock details. */
export function ChartControls({ symbol, name, candles, row, signals, digits, dark, tall, source }: {
  symbol: string; name: string; candles: IndexData['candles']; row?: Row; signals: Signals | null; digits?: 0 | 2; dark: boolean; tall?: boolean; source: Source;
}) {
  const { t } = useWords(), hasHistory = candles.length > 1;
  const [picked, setPicked] = useState<Range>('6M'), [lines, setLines] = useState<Lines>({ average: true, ema: false, volume: true });
  const range = sessionsFor(picked, candles) ? picked : 'ALL', sessions = sessionsFor(range, candles) ?? candles.length;
  return <>
    {source === 'own' && hasHistory && <div className="chart-tools">
      <Segmented label={t.chart.range} value={range} onChange={setPicked}
        options={RANGES.map(r => { const off = sessionsFor(r, candles) === null; return { value: r, label: t.chart.ranges[r], name: t.chart.rangeNames[r], disabled: off, hint: off ? t.chart.tooShort : undefined }; })} />
      <div className="switches" role="group" aria-label={t.chart.indicators}>
        <Switch checked={lines.average} onChange={v => setLines({ ...lines, average: v })} label={`50/200, ${t.chart.average(50)}, ${t.chart.average(200)}`}>50/200</Switch>
        <Switch checked={lines.ema} onChange={v => setLines({ ...lines, ema: v })} label="EMA 20">EMA 20</Switch>
        {candles.some(c => c.volume > 0) && <Switch checked={lines.volume} onChange={v => setLines({ ...lines, volume: v })} label={t.chart.volume}>{t.chart.volume}</Switch>}
      </div>
    </div>}
    {source === 'own' && hasHistory ? <PriceChart name={name} candles={candles} sessions={sessions} lines={lines} stock={row?.signal} signals={signals} digits={digits} tall={tall} /> : <TradingViewChart symbol={symbol} dark={dark} />}
  </>;
}

export function MarketChart({ index, rows, signals, dark, onSelect }: { index: IndexData; rows: Row[]; signals: Signals | null; dark: boolean; onSelect: (symbol: string) => void }) {
  const { t, f } = useWords(), [picked, setPicked] = useState('IHSG'), [large, setLarge] = useState(false), [source, setSource] = useState<Source>('own');
  const market = indexMove(index), charted = rows.filter(r => r.stock.candles.length > 1), hasIndex = index.candles.length > 1;
  const names = [...(hasIndex ? ['IHSG'] : []), ...charted.map(r => r.symbol)], symbol = names.includes(picked) ? picked : names[0];
  if (!symbol) return <section className="panel chart-panel" aria-labelledby="chart-title">
    <div className="panel-head"><h2 id="chart-title">{source === 'tv' ? t.chart.title : t.chart.moves}</h2><SourceToggle source={source} setSource={setSource} /></div>
    {source === 'tv' ? <TradingViewChart symbol="IHSG" dark={dark} /> : <><MovesChart rows={rows} index={market} onSelect={onSelect} /><p className="soft">{t.chart.movesText}</p></>}
  </section>;
  const row = rows.find(r => r.symbol === symbol), isIndex = symbol === 'IHSG';
  const name = isIndex ? t.chart.index : row!.name, price = isIndex ? market.price : row!.price, change = isIndex ? market.change : row!.change;
  const controls = (tall: boolean) => <ChartControls key={symbol} symbol={symbol} name={`${symbol}, ${name}`} candles={isIndex ? index.candles : row!.stock.candles} row={row} signals={signals} digits={isIndex ? 2 : 0} dark={dark} tall={tall} source={source} />;
  const heading = <div className="instrument">
    {names.length > 1 ? <select aria-label={t.chart.instrument} value={symbol} onChange={e => setPicked(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</select> : <strong>{symbol}</strong>}
    <span className="instrument-price"><Flash value={price}>{isIndex ? f.index(price) : f.price(price)}</Flash> <Change value={change} /></span><span className="soft">{name}</span>
  </div>;
  return <section className="panel chart-panel" aria-label={t.chart.title}>
    <div className="panel-head">{heading}<div className="chart-actions"><SourceToggle source={source} setSource={setSource} /><button type="button" className="icon-button" aria-label={t.chart.expand} title={t.chart.expand} onClick={() => setLarge(true)}><Maximize2 size={17} /></button></div></div>
    {controls(false)}
    {large && <Dialog kind="full" title={t.chart.title} heading={heading} onClose={() => setLarge(false)}>{controls(true)}</Dialog>}
  </section>;
}
