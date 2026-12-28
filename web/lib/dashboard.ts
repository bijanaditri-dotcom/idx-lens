import type { Candle, IndexData, MarketData, Stock } from './types';
import type { Signals, StockSignal } from './signals';
import { isUnusual } from './signals';

export const jakartaDay = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);
export const isStockHash = (hash: string) => /^[A-Z]{4}$/.test(hash);

/** Changes are fractions here: 0.01 is 1%. */
export type Row = {
  symbol: string; name: string; stock: Stock; price: number | null; previous: number | null; change: number | null;
  /** The latest signal of this stock, possibly from an older session than the price. */
  signal: StockSignal | null;
  /** Market and own part, only when they describe the same session as the price. */
  split: { market: number; own: number } | null;
};

export function rowsFrom(stocks: Stock[], signals: Signals | null): Row[] {
  const byTicker = new Map(signals?.stocks.map(s => [s.ticker, s]));
  return stocks.map(stock => {
    const signal = byTicker.get(`${stock.symbol}.JK`) ?? null, move = signal?.move;
    const same = signal?.date === jakartaDay(stock.quote.asOf);
    return {
      symbol: stock.symbol, name: stock.name, stock, signal, price: stock.price,
      previous: stock.price !== null && stock.change !== null ? stock.price - stock.change : null,
      change: stock.changePercent === null ? null : stock.changePercent / 100,
      split: same && move && move.market !== null && move.own !== null ? { market: move.market, own: move.own } : null,
    };
  });
}

/** A missing previous close stays missing. Older bars fill in only when the source never reports one. */
export function indexMove(index: IndexData) {
  const price = index.price ?? index.candles.at(-1)?.close ?? null;
  const previous = index.previousClose !== undefined ? index.previousClose : index.candles.at(-2)?.close ?? null;
  const points = price !== null && previous ? price - previous : null;
  return { price, points, change: points === null ? null : points / previous! };
}

export function breadth(rows: Row[]) {
  const known = rows.filter(r => r.change !== null);
  const up = known.filter(r => r.change! > 0).length, down = known.filter(r => r.change! < 0).length;
  return { up, down, flat: known.length - up - down, known: known.length, total: rows.length };
}

export const RANGES = ['1W', '1M', '3M', '6M', '1Y', 'YTD', 'ALL'] as const;
export type Range = typeof RANGES[number];
const SESSIONS: Partial<Record<Range, number>> = { '1W': 5, '1M': 22, '3M': 66, '6M': 132, '1Y': 245 };

/** Sessions to show for a range, or null when the stored history is too short for it. */
export function sessionsFor(range: Range, candles: Candle[]): number | null {
  if (candles.length < 2) return null;
  if (range === 'ALL') return candles.length;
  if (range === 'YTD') {
    const year = candles.at(-1)!.time.slice(0, 4), count = candles.filter(c => c.time.startsWith(year)).length;
    return count > 1 && count < candles.length ? count : null;
  }
  return candles.length >= SESSIONS[range]! ? SESSIONS[range]! : null;
}

export function average(values: number[], size: number): (number | null)[] {
  let sum = 0;
  return values.map((v, i) => {
    sum += v - (i >= size ? values[i - size] : 0);
    return i >= size - 1 ? sum / size : null;
  });
}

export type ColumnKey = 'price' | 'previous' | 'change' | 'trend' | 'volume' | 'split' | 'market' | 'own' | 'state' | 'range' | 'score' | 'rsi' | 'foreign' | 'signal';
/** Sort value of each column; null means the stock has no data for it. */
export const columnValue: Record<ColumnKey, (r: Row) => number | null> = {
  price: r => r.price, previous: r => r.previous, change: r => r.change,
  trend: r => { const c = r.stock.candles.slice(-30); return c.length > 1 ? c.at(-1)!.close / c[0].close - 1 : null; },
  volume: r => r.stock.candles.at(-1)?.volume ?? null,
  split: r => r.split && Math.abs(r.split.own), market: r => r.split?.market ?? null, own: r => r.split?.own ?? null,
  state: r => r.signal ? Number(isUnusual(r.signal)) * 2 + Number(r.signal.trend.up) : null,
  range: r => r.signal?.ranges ? r.signal.ranges[0][1] / r.signal.ranges[0][0] - 1 : null,
  score: r => r.stock.overallScore, rsi: r => r.stock.indicators.rsi, foreign: r => r.stock.foreignDaily,
  signal: r => r.stock.recommendation === 'INCOMPLETE' ? null : ['AVOID', 'WATCH', 'BUY'].indexOf(r.stock.recommendation),
};
export const COLUMNS = Object.keys(columnValue) as ColumnKey[];
export const DEFAULT_COLUMNS: ColumnKey[] = ['price', 'previous', 'change', 'trend', 'split', 'state', 'score'];

export type Sort = { key: ColumnKey | 'symbol'; down: boolean };
/** Stocks without the sorted value always come last. */
export function sortRows(rows: Row[], sort: Sort): Row[] {
  const { key, down } = sort;
  if (key === 'symbol') return [...rows].sort((a, b) => a.symbol.localeCompare(b.symbol) * (down ? -1 : 1));
  const value = columnValue[key];
  return [...rows].sort((a, b) => {
    const x = value(a), y = value(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null) || a.symbol.localeCompare(b.symbol);
    return (down ? y - x : x - y) || a.symbol.localeCompare(b.symbol);
  });
}

/** Ticker matches come before company-name matches. */
export function searchStocks<T extends { symbol: string; name: string }>(stocks: T[], query: string, limit = 8): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const rank = (s: T) => s.symbol.toLowerCase().startsWith(q) ? 0 : s.symbol.toLowerCase().includes(q) ? 1 : s.name.toLowerCase().includes(q) ? 2 : 3;
  return stocks.map(s => ({ s, r: rank(s) })).filter(x => x.r < 3).sort((a, b) => a.r - b.r || a.s.symbol.localeCompare(b.s.symbol)).slice(0, limit).map(x => x.s);
}

export function netForeign(stocks: Stock[]) {
  const known = stocks.filter(s => s.foreignDaily !== null);
  return { net: known.length ? known.reduce((sum, s) => sum + s.foreignDaily!, 0) : null, stocks: known.length };
}

// Text that a spreadsheet would run as a formula gets a leading quote; negative numbers do not.
const cell = (value: unknown) => `"${String(value ?? '').replace(/^[=+@-](?!\d)/, "'$&").replace(/"/g, '""')}"`;

/** Buy/sell states of the private signals file are never part of the export. */
export function toCsv(rows: Row[]): string {
  const head = ['Ticker', 'Company', 'Sector', 'Price IDR', 'Previous close IDR', 'Change %', 'Score /100', 'Coverage %', 'Score label', 'Fundamental', 'Technical', 'Smart money', 'Sentiment',
    'Foreign net daily IDR', 'Foreign net 5 sessions IDR', 'Market part %', 'Own part %', 'Unusual move', 'Trend', 'Range 80% low', 'Range 80% high', 'Signals session', 'Source kind', 'Quote as of', 'Stale'];
  const pct = (v: number | undefined) => v === undefined ? null : +(v * 100).toFixed(4);
  return [head, ...rows.map(({ stock: s, signal, split, previous }) => [s.symbol, s.name, s.sector, s.price, previous, s.changePercent, s.overallScore, s.coverage * 100, s.recommendation,
    s.layers.fundamental.score, s.layers.technical.score, s.layers.flow.score, s.layers.sentiment.score, s.foreignDaily, s.foreignWeekly, pct(split?.market), pct(split?.own),
    signal ? isUnusual(signal) : null, signal ? signal.trend.up ? 'up' : 'down' : null, signal?.ranges?.[0][0].toFixed(0), signal?.ranges?.[0][1].toFixed(0), signal?.date, s.quote.kind, s.quote.asOf, s.quote.stale])]
    .map(line => line.map(cell).join(',')).join('\r\n');
}

/** Headlines of the last seven days, newest first, each once. */
export function recentNews(data: MarketData, stocks: Stock[], now: number) {
  const clock = data.mode === 'demo' ? Date.parse(data.snapshotAt) : now;
  const all = [...(data.publications ?? []), ...stocks.flatMap(s => s.sentimentSource && !s.sentimentSource.stale ? s.articles : [])];
  return [...new Map(all.filter(a => Date.parse(a.publishedAt) <= clock && clock - Date.parse(a.publishedAt) <= 7 * 86_400_000).map(a => [a.id, a])).values()]
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}
