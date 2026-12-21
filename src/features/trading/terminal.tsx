import { useEffect, useRef, useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  createChart,
  CrosshairMode,
  CandlestickSeries,
  HistogramSeries,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { number } from '@/lib/format';
import { api } from '@/lib/api';
import { demoCandles } from '@/lib/demo';
import { useAppearance } from '@/components/appearance';
import { useApp } from '@/providers/app-provider';
import type { Market, Wallet, Fill } from '@/lib/types';
import {
  intervals,
  tick,
  midpoint,
  priceDigits,
  type History,
  type Bar,
  type Interval,
} from './candles';
import styles from './terminal.module.css';

const green = '#029b69',
  red = '#f6465d';
const timeLabel = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
export function useCandleHistory(symbol: string, enabled: boolean) {
  const { demo } = useApp();
  const [interval, select] = useState<Interval>('15m');
  const query = useQuery({
    queryKey: ['candles', symbol, interval, demo],
    queryFn: ({ signal }) =>
      demo
        ? Promise.resolve(demoCandles(symbol, intervals[interval]))
        : api<History>('/trade/candles?symbol=' + symbol + '&interval=' + interval, { signal }),
    enabled,
    refetchInterval: demo ? false : 30000,
    retry: 1,
  });
  return { query, interval, select };
}

function Candles({ bars }: { bars: Bar[] }) {
  const appearance = useAppearance();
  const refreshPalette = useRef<(() => void) | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Bar | null>(null);
  const current = hover ?? bars.at(-1);
  const digits = priceDigits(bars.at(-1)?.close ?? 0);
  const render = useRef<(data: Bar[]) => void>(null);
  useEffect(() => {
    const chart = createChart(host.current!, {
      autoSize: true,
      layout: {
        background: { color: 'transparent' },
        textColor: getComputedStyle(host.current!).color,
        fontFamily: getComputedStyle(host.current!).fontFamily,
        fontSize: 11,
      },
      crosshair: { mode: CrosshairMode.Normal },
      grid: {
        vertLines: { color: 'rgba(130,150,175,0.13)' },
        horzLines: { color: 'rgba(130,150,175,0.13)' },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 8,
        borderColor: 'rgba(130,150,175,0.24)',
        tickMarkFormatter: (t: number, kind: number) =>
          new Date(t * 1000).toLocaleString('fa-IR', {
            timeZone: 'Asia/Tehran',
            ...(kind >= 3
              ? { hour: '2-digit', minute: '2-digit' }
              : { month: 'short', day: 'numeric' }),
          }),
      },
      rightPriceScale: { borderColor: 'rgba(130,150,175,0.24)' },
      localization: {
        priceFormatter: (p: number) => number(p, digits),
        timeFormatter: (t: unknown) => timeLabel.format(Number(t) * 1000),
      },
    });
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const refresh = () =>
      chart.applyOptions({ layout: { textColor: getComputedStyle(host.current!).color } });
    refreshPalette.current = refresh;
    scheme.addEventListener('change', refresh);
    const price = chart.addSeries(CandlestickSeries, {
      upColor: green,
      downColor: red,
      wickUpColor: green,
      wickDownColor: red,
      borderVisible: false,
      priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits },
    });
    price.priceScale().applyOptions({ scaleMargins: { top: 0.14, bottom: 0.24 } });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    let previous: Bar[] = [];
    chart.subscribeCrosshairMove((event) =>
      setHover(previous.find((b) => b.time === event.time) ?? null),
    );
    render.current = (data) => {
      const bar = (b: Bar) => ({ ...b, time: b.time as UTCTimestamp });
      const histogram = (b: Bar) => ({
        time: b.time as UTCTimestamp,
        value: b.volume,
        color: (b.close >= b.open ? green : red) + '70',
      });
      const last = data.at(-1)!;
      if (
        previous.length &&
        data.length === previous.length &&
        previous.at(-1)?.time === last.time &&
        previous.at(-2) === data.at(-2)
      ) {
        price.update(bar(last));
        volume.update(histogram(last));
      } else {
        price.setData(data.map(bar));
        volume.setData(data.map(histogram));
      }
      previous = data;
    };
    return () => {
      render.current = null;
      refreshPalette.current = null;
      scheme.removeEventListener('change', refresh);
      chart.remove();
    };
  }, [digits]);
  useEffect(() => refreshPalette.current?.(), [appearance]);
  useEffect(() => render.current?.(bars), [bars, digits]);
  return (
    <div className={styles.plot}>
      <div dir="ltr" ref={host} className={styles.host} />
      {current && (
        <div
          className={styles.legend}
          style={{ color: current.close >= current.open ? 'var(--positive)' : 'var(--negative)' }}
        >
          <time>{timeLabel.format(current.time * 1000)}</time>
          {(
            [
              ['باز', current.open],
              ['بالا', current.high],
              ['پایین', current.low],
              ['بسته', current.close],
              ['حجم', current.volume],
            ] as const
          ).map(([label, value]) => (
            <span key={label}>
              <em>{label}</em> <bdi>{number(value, label === 'حجم' ? 5 : digits)}</bdi>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Depth({ depth }: { depth: Market['depth'] | undefined }) {
  const data = useMemo(
    () =>
      (['bids', 'asks'] as const)
        .flatMap((side) => {
          let total = 0;
          return (depth?.[side] ?? [])
            .slice(0, 120)
            .map((l) => ({ price: Number(l.price), [side]: (total += Number(l.quantity)) }));
        })
        .sort((a, b) => a.price - b.price),
    [depth],
  );
  if (!data.length) return <p className={styles.empty}>دفتر سفارش خالی است.</p>;
  return (
    <div dir="ltr" className={styles.plot}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 16, left: 10, right: 10, bottom: 6 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis
            type="number"
            domain={['dataMin', 'dataMax']}
            dataKey="price"
            tickFormatter={(p) => number(Number(p), 8)}
            minTickGap={30}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            orientation="right"
            width={52}
            tickLine={false}
            axisLine={false}
            tickFormatter={(p) => p.toLocaleString('fa-IR', { notation: 'compact' })}
          />
          <Tooltip
            labelFormatter={(p) => 'قیمت: ' + number(Number(p), 8)}
            formatter={(v) => number(Number(v), 8)}
          />
          <Area
            dataKey="bids"
            name="خرید تجمعی"
            type="stepBefore"
            stroke={green}
            fill={green}
            strokeWidth={1.5}
            fillOpacity={0.14}
            isAnimationActive={false}
          />
          <Area
            dataKey="asks"
            name="فروش تجمعی"
            type="stepAfter"
            stroke={red}
            fill={red}
            strokeWidth={1.5}
            fillOpacity={0.14}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TerminalChart({
  history,
  depth,
  auctionTrades,
}: {
  history: ReturnType<typeof useCandleHistory>;
  depth: Market['depth'] | undefined;
  auctionTrades?: Fill[];
}) {
  const [book, setBook] = useState(false);
  const { query, interval, select } = history;
  const step = intervals[interval];
  const [bars, setBars] = useState<Bar[]>([]);
  const source = useMemo(
    () =>
      auctionTrades
        ? [...auctionTrades]
            .sort((a, b) => Date.parse(a.executed_at) - Date.parse(b.executed_at))
            .reduce<Bar[]>((rows, t) => {
              const next = tick(rows, Number(t.price), step, Date.parse(t.executed_at));
              const last = next.at(-1);
              if (last) last.volume += Number(t.quantity);
              return next;
            }, [])
        : (query.data?.candles ?? []),
    [query.data, auctionTrades, step],
  );
  useEffect(() => setBars(source), [source]);
  useEffect(() => {
    const price = midpoint(depth);
    if (price && !auctionTrades && query.data) setBars((old) => tick(old, price, step, Date.now()));
  }, [depth, step, source, auctionTrades, query.data]);
  return (
    <section className={styles.chart}>
      <div className={styles.toolbar}>
        <div className={styles.modes}>
          <button aria-pressed={!book} onClick={() => setBook(false)}>
            قیمت
          </button>
          <button aria-pressed={book} onClick={() => setBook(true)}>
            عمق بازار
          </button>
        </div>
        {!book && (
          <div dir="ltr" className={styles.intervals}>
            {(Object.keys(intervals) as Interval[]).map((key) => (
              <button key={key} aria-pressed={key === interval} onClick={() => select(key)}>
                {key}
              </button>
            ))}
          </div>
        )}
      </div>
      {book ? (
        <Depth depth={depth} />
      ) : !auctionTrades && query.isPending ? (
        <p className={styles.empty}>در حال دریافت کندل‌ها…</p>
      ) : !auctionTrades && query.isError && !query.data ? (
        <button className={styles.empty} onClick={() => query.refetch()}>
          دریافت نمودار ناموفق بود. تلاش دوباره
        </button>
      ) : bars.length ? (
        <Candles key={interval} bars={bars} />
      ) : (
        <p className={styles.empty}>تاریخچه قیمت موجود نیست.</p>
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
              <bdi
                style={{ color: t.taker_side === 'buy' ? 'var(--positive)' : 'var(--negative)' }}
              >
                {number(t.price, priceDigits(Number(t.price)))}
              </bdi>
              <bdi>{number(t.quantity, 6)}</bdi>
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
