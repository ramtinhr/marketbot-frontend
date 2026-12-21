import type { Market } from '@/lib/types';

export const intervals = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
export type Interval = keyof typeof intervals;
export type Bar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
export type History = { candles: Bar[]; summary: Market['summary'] };

export function midpoint(depth: Market['depth'] | undefined) {
  const bid = Number(depth?.bids[0]?.price),
    ask = Number(depth?.asks[0]?.price);
  return bid > 0 && ask > 0
    ? (bid + ask) / 2
    : ask > 0
      ? ask
      : bid > 0
        ? bid
        : Number(depth?.last_price) || null;
}

export function tick(bars: Bar[], price: number, step: number, now: number) {
  const time = Math.floor(now / 1000 / step) * step;
  const last = bars.at(-1);
  if (!Number.isFinite(price) || price <= 0 || (last && last.time > time)) return bars;
  if (last?.time === time) {
    if (last.close === price) return bars;
    return [
      ...bars.slice(0, -1),
      { ...last, close: price, high: Math.max(last.high, price), low: Math.min(last.low, price) },
    ];
  }
  const open = last?.close ?? price;
  return [
    ...bars.slice(-499),
    {
      time,
      open,
      high: Math.max(open, price),
      low: Math.min(open, price),
      close: price,
      volume: 0,
    },
  ];
}

export function priceDigits(price: number) {
  if (!price || price >= 1000) return 0;
  if (price >= 100) return 1;
  if (price >= 10) return 2;
  return price >= 1 ? 4 : 6;
}
