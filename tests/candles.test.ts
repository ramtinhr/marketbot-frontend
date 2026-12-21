import test from 'node:test';
import assert from 'node:assert/strict';
import { tick, midpoint, priceDigits } from '../src/features/trading/candles.ts';
test('live midpoint includes both sides, a one-sided quote or last price', () => {
  const bids = [{ price: '99', quantity: '2' }];
  const asks = [{ price: '103', quantity: '1' }];
  assert.equal(midpoint({ bids, asks }), 101);
  assert.equal(midpoint({ bids, asks: [] }), 99);
  assert.equal(midpoint({ bids: [], asks: [], last_price: '90' }), 90);
  assert.equal(midpoint(null), null);
});
test('live candle preserves recorded volume, range and opening price across ticks', () => {
  const first = [{ time: 900, open: 90, low: 80, high: 110, close: 102, volume: 15 }];
  const bars = tick(first, 120, 900, 1750000);
  assert.deepEqual(bars, [{ ...first[0], high: 120, close: 120 }]);
  const next = tick(bars, 105, 900, 1800000);
  assert.deepEqual(next[1], { time: 1800, open: 120, high: 120, low: 105, close: 105, volume: 0 });
  assert.equal(tick(next, 91, 900, 1200000), next);
  assert.equal(first[0].close, 102);
});
test('price precision matches the market chart', () => {
  assert.deepEqual([1000, 100, 10, 1, 0.01].map(priceDigits), [0, 1, 2, 4, 6]);
});
