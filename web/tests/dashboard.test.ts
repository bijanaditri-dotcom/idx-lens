import assert from 'node:assert/strict';
import test from 'node:test';
import { publicDemoSnapshot } from '../pages/snapshot';
import { breadth, columnValue, indexMove, isStockHash, rowsFrom, searchStocks, sessionsFor, sortRows, toCsv } from '../lib/dashboard';
import { formats, MISSING, strings, translate } from '../lib/i18n';
import { advice, ageInDays, isUnusual, publicSignals, signalsSchema, type Signals } from '../lib/signals';
import { snapshotFreshness } from '../lib/snapshot-freshness';

const NOW = Date.parse('2026-12-28T03:00:00Z'), demo = publicDemoSnapshot(), SESSION = '2026-10-27';
const signal = {
  ticker: 'BBCA.JK', date: SESSION, close: 9450, move: { total: -.02, beta: 1.1, market: -.005, own: -.015 },
  ranges: [[9000, 9900], [8700, 10200]], monitor: [{ date: SESSION, z: -4, limit: 3.6, alarm: true }],
  trend: { up: true, since: '2026-09-02', fast: 9400, slow: 9000 }, signal: { action: 'buy', wait: null },
};
const file = { schemaVersion: 1, createdAt: '2026-10-27T12:00:00+00:00', asOf: SESSION, horizon: 5, levels: [.8, .95], fast: 50, slow: 200, coverage: null, trackRecord: null, stocks: [signal] };
const parse = (change = {}): Signals => signalsSchema.parse({ ...file, stocks: [{ ...signal, ...change }] });
const candles = (count: number, end = '2026-10-27') => Array.from({ length: count }, (_, i) => ({ time: new Date(Date.parse(end) - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10), open: 1, high: 1, low: 1, close: 1, volume: 1 }));

test('buy and sell states never reach the public file or the CSV', () => {
  assert.equal(publicSignals(parse()).stocks[0].signal, null);
  assert.deepEqual(publicSignals(parse()).stocks[0].move, signal.move);
  assert.doesNotMatch(toCsv(rowsFrom(demo.stocks, parse())), /action|wait/i);
});

test('a local buy or sell state expires with its data', () => {
  const at = (date: string) => advice(parse({ date }).stocks[0], NOW);
  assert.deepEqual(at('2026-12-23'), { action: 'buy', why: null });
  assert.deepEqual(at('2026-12-18'), { action: 'wait', why: 'expired' });
  assert.equal(ageInDays('2026-12-23', NOW), 4);
});

test('invalid signal files are rejected', () => {
  assert.equal(signalsSchema.safeParse({ ...file, stocks: [signal, signal] }).success, false);
  assert.equal(signalsSchema.safeParse({ ...file, stocks: [{ ...signal, close: null }] }).success, false);
});

test('the market split joins a price only when both describe the same session', () => {
  const same = rowsFrom(demo.stocks, parse()).find(r => r.symbol === 'BBCA')!, older = rowsFrom(demo.stocks, parse({ date: '2026-10-26' })).find(r => r.symbol === 'BBCA')!;
  assert.deepEqual(same.split, { market: -.005, own: -.015 });
  assert.equal(older.split, null);
  assert.equal(older.signal?.date, '2026-10-26');
  assert.equal(isUnusual(same.signal!), true);
});

test('a missing previous close gives no change instead of zero', () => {
  const index = { ...demo.index, price: 5057.05 };
  assert.deepEqual(indexMove({ ...index, previousClose: null }), { price: 5057.05, points: null, change: null });
  assert.equal(indexMove({ ...index, previousClose: 5000 }).change! > .011, true);
  assert.notEqual(indexMove(demo.index).change, null);
});

test('breadth counts only stocks with a known change', () => {
  const rows = rowsFrom(demo.stocks, null).slice(0, 4).map((r, i) => ({ ...r, change: [.01, 0, -.02, null][i] }));
  assert.deepEqual(breadth(rows), { up: 1, down: 1, flat: 1, known: 3, total: 4 });
});

test('chart ranges need enough stored sessions', () => {
  assert.equal(sessionsFor('1M', candles(21)), null);
  assert.equal(sessionsFor('1M', candles(22)), 22);
  assert.equal(sessionsFor('ALL', candles(1)), null);
  assert.equal(sessionsFor('YTD', candles(10, '2026-01-05')), 5);
  assert.equal(sessionsFor('YTD', candles(10)), null);
});

test('stocks without the sorted value come last in both directions', () => {
  const rows = rowsFrom(demo.stocks, parse());
  for (const down of [true, false]) assert.equal(sortRows(rows, { key: 'own', down })[0].symbol, 'BBCA');
  assert.equal(columnValue.own(rows.find(r => r.symbol === 'BBRI')!), null);
});

test('search puts ticker matches before company names', () => {
  const found = searchStocks([{ symbol: 'ASII', name: 'Astra, bbca partner' }, { symbol: 'BBCA', name: 'Bank Central Asia' }], 'bbca').map(s => s.symbol);
  assert.deepEqual(found, ['BBCA', 'ASII']);
  assert.deepEqual(searchStocks(demo.stocks, '  '), []);
  assert.equal(isStockHash('BBCA'), true); assert.equal(isStockHash('screener'), false);
});

test('the CSV keeps negative numbers as numbers and defuses formulas', () => {
  const [row] = rowsFrom(demo.stocks, null), csv = toCsv([{ ...row, stock: { ...row.stock, name: '=HYPERLINK("x")', changePercent: -1.5 } }]);
  assert.match(csv, /"-1\.5"/);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
});

test('market hours of a published file follow the reader’s clock', () => {
  const live = { ...demo, mode: 'live' as const, session: { ...demo.session, status: 'OPEN' as const } };
  assert.equal(snapshotFreshness(live, Date.parse('2026-12-27T03:00:00Z')).session.status, 'CLOSED');
  assert.equal(snapshotFreshness(live, NOW).session.status, 'OPEN');
});

test('both languages have the same words and their own number style', () => {
  const shape = (value: unknown): unknown => Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)])) : typeof value;
  assert.deepEqual(shape(strings.id), shape(strings.en));
  assert.equal(formats('id').pct(-.0394), '−3,94%'); assert.equal(formats('en').pct(.0064), '+0.64%');
  assert.equal(formats('id').pct(null), MISSING); assert.equal(formats('id').index(5057.05), '5.057,05');
  assert.doesNotMatch(JSON.stringify([strings.id, strings.en]), /—/);
});

test('fixed sentences in the demo data have an Indonesian version', () => {
  for (const text of [...demo.warnings, ...new Set(demo.stocks.map(s => s.sector))]) assert.notEqual(translate('id', text), text, text);
});
