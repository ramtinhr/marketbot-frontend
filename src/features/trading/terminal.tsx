import { useEffect, useRef, useState, useMemo } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  type UTCTimestamp,
} from 'lightweight-charts';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { number } from '@/lib/format';
import type { Market, Wallet, Fill } from '@/lib/types';
import styles from './terminal.module.css';

const intervals = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
const green = '#029b69',
  red = '#f6465d';
function candles(trades: Fill[], step: number) {
  const bars: {
    time: UTCTimestamp;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }[] = [];
  for (const t of [...trades].sort(
    (a, b) => Date.parse(a.executed_at) - Date.parse(b.executed_at),
  )) {
    const time = (Math.floor(Date.parse(t.executed_at) / 1000 / step) * step) as UTCTimestamp;
    const price = Number(t.price),
      quantity = Number(t.quantity);
    if (!Number.isFinite(time) || !Number.isFinite(price) || !Number.isFinite(quantity)) continue;
    const last = bars.at(-1);
    if (last?.time === time) {
      last.high = Math.max(last.high, price);
      last.low = Math.min(last.low, price);
      last.close = price;
      last.volume += quantity;
    } else
      bars.push({ time, open: price, high: price, low: price, close: price, volume: quantity });
  }
  return bars;
}

function Candles({ bars }: { bars: ReturnType<typeof candles> }) {
  const host = useRef<HTMLDivElement>(null);
  const series = useRef<((data: typeof bars) => void) | null>(null);
  useEffect(() => {
    const chart = createChart(host.current!, {
      autoSize: true,
      layout: { textColor: '#66758a', fontSize: 11 },
      grid: { vertLines: { color: '#f1f3f6' }, horzLines: { color: '#f1f3f6' } },
      timeScale: { timeVisible: true },
      localization: { priceFormatter: (p: number) => number(p, 8) },
    });
    const price = chart.addSeries(CandlestickSeries, {
      upColor: green,
      downColor: red,
      wickUpColor: green,
      wickDownColor: red,
      borderVisible: false,
    });
    price.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.26 } });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    let initial = true;
    series.current = (data) => {
      price.setData(data);
      volume.setData(
        data.map((b) => ({
          time: b.time,
          value: b.volume,
          color: (b.close >= b.open ? green : red) + '70',
        })),
      );
      if (initial) chart.timeScale().fitContent();
      initial = false;
    };
    return () => {
      series.current = null;
      chart.remove();
    };
  }, []);
  useEffect(() => series.current?.(bars), [bars]);
  return <div dir="ltr" ref={host} className={styles.plot} />;
}

export function TerminalChart({
  trades,
  depth,
}: {
  trades: Fill[];
  depth: Market['depth'] | undefined;
}) {
  const [interval, setIntervalKey] = useState<keyof typeof intervals>('1m');
  const [book, setBook] = useState(false);
  const bars = useMemo(() => candles(trades, intervals[interval]), [trades, interval]);
  const data = (['bids', 'asks'] as const)
    .flatMap((side) => {
      let total = 0;
      return (depth?.[side] ?? []).map((l) => ({
        price: Number(l.price),
        [side]: (total += Number(l.quantity)),
      }));
    })
    .sort((a, b) => a.price - b.price);
  return (
    <section className={styles.chart}>
      <div className={styles.modes}>
        <button aria-pressed={!book} onClick={() => setBook(false)}>
          قیمت
        </button>
        <button aria-pressed={book} onClick={() => setBook(true)}>
          عمق بازار
        </button>
        {!book &&
          (Object.keys(intervals) as (keyof typeof intervals)[]).map((key) => (
            <button
              dir="ltr"
              key={key}
              aria-pressed={key === interval}
              onClick={() => setIntervalKey(key)}
            >
              {key}
            </button>
          ))}
      </div>
      {!(book ? data.length : bars.length) ? (
        <p>داده‌ای برای نمایش وجود ندارد.</p>
      ) : book ? (
        <div dir="ltr" className={styles.plot}>
          <ResponsiveContainer>
            <AreaChart data={data}>
              <XAxis type="number" domain={['dataMin', 'dataMax']} dataKey="price" />
              <YAxis width={48} />
              <Tooltip />
              <Area
                dataKey="bids"
                name="خرید"
                type="step"
                stroke={green}
                fill={green}
                isAnimationActive={false}
              />
              <Area
                dataKey="asks"
                name="فروش"
                type="step"
                stroke={red}
                fill={red}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Candles key={interval} bars={bars} />
      )}
      {!book && (
        <small>
          بر پایه معاملات اخیر · UTC ·{' '}
          <a href="https://www.tradingview.com/">TradingView Lightweight Charts™</a>
        </small>
      )}
    </section>
  );
}

export function MarketActivity({
  trades,
  wallet,
  base,
}: {
  trades: Fill[];
  wallet?: Wallet;
  base: string;
}) {
  return (
    <>
      <section className={styles.trades}>
        <h2>معاملات بازار</h2>
        <div>
          <span>قیمت (تومان)</span>
          <span>مقدار ({base})</span>
          <span>زمان</span>
        </div>
        {!trades.length && <p>معامله‌ای ثبت نشده است.</p>}
        {[...trades]
          .sort((a, b) => Date.parse(b.executed_at) - Date.parse(a.executed_at))
          .map((t) => (
            <div key={t.id}>
              <bdi style={{ color: t.taker_side === 'buy' ? green : red }}>
                {number(t.price, 8)}
              </bdi>
              <bdi>{number(t.quantity, 8)}</bdi>
              <bdi>{new Date(t.executed_at).toLocaleTimeString('fa-IR', { hour12: false })}</bdi>
            </div>
          ))}
      </section>
      <section className={styles.assets}>
        <h2>دارایی‌ها</h2>
        {[base, 'IRT'].map((asset) => {
          const b = wallet?.balances.find((row) => row.asset === asset);
          return (
            <div key={asset}>
              <strong>{asset}</strong>
              <p>
                در دسترس <bdi>{b ? number(b.available, 8) : '—'}</bdi>
              </p>
              <p>
                مسدود <bdi>{b ? number(b.locked, 8) : '—'}</bdi>
              </p>
            </div>
          );
        })}
      </section>
    </>
  );
}
