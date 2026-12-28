import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const num = z.number().finite();
const span = z.tuple([num, num]);
const result = z.object({ yearlyReturn: num, worstFall: num });

/** Output of ml/signals.py. `signal` is null in the public file. */
export const signalsSchema = z.object({
  schemaVersion: z.literal(1), createdAt: z.string(), asOf: day,
  horizon: num, levels: z.tuple([num, num]), fast: num, slow: num,
  coverage: z.object({ from: day, to: day, forecasts: num, held: span }).nullable(),
  trackRecord: z.object({
    from: day, to: day, trades: num, stocks: num, buyCost: num, sellCost: num,
    rule: result, hold: result, yearlyGap95: span,
  }).nullable(),
  stocks: z.array(z.object({
    ticker: z.string().regex(/^[A-Z]{4}\.JK$/), date: day, close: num.positive(),
    move: z.object({ total: num, beta: num.nullable(), market: num.nullable(), own: num.nullable() }),
    ranges: z.tuple([span, span]).nullable(),
    monitor: z.array(z.object({ date: day, z: num, limit: num.nullable(), alarm: z.boolean() })),
    trend: z.object({ up: z.boolean(), since: day, fast: num, slow: num }),
    signal: z.object({
      action: z.enum(['buy', 'sell', 'wait']), wait: z.enum(['old_bar', 'unusual_move']).nullable(),
    }).nullable(),
  })).min(1).max(50),
}).refine(s => new Set(s.stocks.map(x => x.ticker)).size === s.stocks.length, 'Duplicate signal tickers');

export type Signals = z.infer<typeof signalsSchema>;
export type StockSignal = Signals['stocks'][number];

/** The public build never carries buy/sell states, whatever the exported file holds. */
export const publicSignals = (signals: Signals): Signals => ({ ...signals, stocks: signals.stocks.map(s => ({ ...s, signal: null })) });

export const MAX_AGE_DAYS = 7;
export const ageInDays = (date: string, now: number) => Math.floor((now - Date.parse(`${date}T16:00:00+07:00`)) / 86_400_000);

/** What the reader may see: an old file never shows a buy or sell state. */
export function advice(stock: StockSignal, now: number) {
  if (!stock.signal) return null;
  if (ageInDays(stock.date, now) > MAX_AGE_DAYS) return { action: 'wait' as const, why: 'expired' as const };
  return { action: stock.signal.action, why: stock.signal.wait };
}

/** True when the last charted session of the stock was outside its own usual limit. */
export function isUnusual(stock: StockSignal) {
  const last = stock.monitor.at(-1);
  return Boolean(last && last.date === stock.date && last.alarm);
}
