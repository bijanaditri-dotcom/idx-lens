import assert from 'node:assert/strict';
import test from 'node:test';
import { rowsFrom } from '../pages/app';
import { publicDemoSnapshot } from '../pages/snapshot';
import { advice, ageInDays, signalsSchema, type Signals } from '../pages/signals';
import { formats, strings } from '../pages/strings';

const NOW = Date.parse('2026-12-28T03:00:00Z');
const stock = {
  ticker: 'BBCA.JK', date: '2026-12-23', close: 5000,
  move: { total: -0.02, beta: 1.1, market: -0.005, own: -0.015 },
  ranges: [[4800, 5200], [4600, 5400]], monitor: [{ date: '2026-12-23', z: -1.4, limit: 3.6, alarm: false }],
  trend: { up: true, since: '2026-11-02', fast: 5100, slow: 5000 }, signal: { action: 'buy', wait: null },
};
const file = {
  schemaVersion: 1, createdAt: '2026-12-23T12:00:00+00:00', asOf: '2026-12-23', horizon: 5, levels: [0.8, 0.95],
  fast: 50, slow: 200, coverage: null, trackRecord: null, stocks: [stock],
};
const parsed = (change = {}): Signals['stocks'][number] => signalsSchema.parse({ ...file, stocks: [{ ...stock, ...change }] }).stocks[0];

test('an old file never shows a buy or sell state', () => {
  assert.deepEqual(advice(parsed(), NOW), { action: 'buy', why: null });
  assert.deepEqual(advice(parsed({ date: '2026-12-18' }), NOW), { action: 'wait', why: 'expired' });
  assert.equal(ageInDays('2026-12-23', NOW), 4);
});

test('the public file has no advice to show', () => {
  assert.equal(advice(parsed({ signal: null }), NOW), null);
});

test('invalid signal files stop the build', () => {
  assert.equal(signalsSchema.safeParse({ ...file, stocks: [stock, stock] }).success, false);
  assert.equal(signalsSchema.safeParse({ ...file, stocks: [{ ...stock, close: null }] }).success, false);
  assert.equal(signalsSchema.safeParse({ ...file, asOf: 'yesterday' }).success, false);
});

test('a row takes price and change from the same session', () => {
  const demo = publicDemoSnapshot(), rows = rowsFrom(demo, signalsSchema.parse(file));
  const bbca = rows.find(r => r.symbol === 'BBCA')!, other = rows.find(r => r.symbol !== 'BBCA')!;
  assert.deepEqual([bbca.price, bbca.change], [5000, -0.02]);
  assert.equal(other.signal, null);
  assert.equal(other.price, demo.stocks.find(s => s.symbol === other.symbol)!.price);
});

test('both languages format signs and decimals their own way', () => {
  assert.equal(formats('id').pct(-0.0394), '−3,94%');
  assert.equal(formats('en').pct(0.0064), '+0.64%');
  assert.deepEqual(Object.keys(strings.id), Object.keys(strings.en));
});
