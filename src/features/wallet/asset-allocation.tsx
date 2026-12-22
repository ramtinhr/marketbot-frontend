import { AssetLabel, Money, Panel, PanelTitle, State } from '@/components/ui';
import { number } from '@/lib/format';
import type { Wallet } from '@/lib/types';

const colors = ['#0ba88a', '#4675df', '#f3b342', '#9780d8', '#4bb8d3', '#e76c89'];

export function AssetAllocation({
  wallet,
  hidden,
  loading,
  error,
  retry,
}: {
  wallet?: Wallet;
  hidden: boolean;
  loading: boolean;
  error: unknown;
  retry: () => void;
}) {
  const funded = (wallet?.balances ?? [])
    .map((balance) => {
      const quantity = Number(balance.available) + Number(balance.frozen) + Number(balance.locked);
      const price = balance.asset === 'IRT' ? 1 : (wallet?.prices[balance.asset] ?? 0);
      return { asset: balance.asset, quantity, value: quantity * price };
    })
    .filter(({ quantity }) => quantity > 0);
  const priced = funded
    .filter(({ value }) => Number.isFinite(value) && value > 0)
    .sort((a, b) => b.value - a.value);
  const total = priced.reduce((sum, { value }) => sum + value, 0);
  let offset = 0;
  const allocations = priced.map((asset, index) => {
    const start = offset;
    offset += asset.value / total;
    return {
      start,
      end: offset,
      ...asset,
      color: colors[index % colors.length],
      share: (asset.value / total) * 100,
    };
  });

  return (
    <Panel>
      <PanelTitle title="ترکیب دارایی‌ها" />
      {!loading && hidden ? (
        <p className="px-6 pb-6 text-sm text-[var(--muted)]">موجودی‌ها پنهان هستند.</p>
      ) : (
        <State loading={loading} error={error} retry={retry}>
          {allocations.length ? (
            <div className="@container px-[var(--space-5)] pb-5 max-sm:px-[var(--space-4)]">
              <div className="flex flex-col items-center gap-5 @min-[320px]:flex-row">
                <svg
                  aria-hidden="true"
                  viewBox="-54 -54 108 108"
                  className="size-32 shrink-0 @min-[320px]:size-[30%] max-w-36"
                >
                  {allocations.map(({ asset, color, start, end, share }) => {
                    if (allocations.length === 1) return <circle key={asset} r="50" fill={color} />;
                    const angle = (start + end) * Math.PI;
                    const point = (fraction: number) =>
                      [
                        50 * Math.sin(fraction * 2 * Math.PI),
                        -50 * Math.cos(fraction * 2 * Math.PI),
                      ].join(' ');
                    return (
                      <path
                        key={asset}
                        fill={color}
                        stroke="var(--surface)"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                        transform={`translate(${2 * Math.sin(angle)} ${-2 * Math.cos(angle)})`}
                        d={`M0 0 L${point(start)} A50 50 0 ${share > 50 ? 1 : 0} 1 ${point(end)} Z`}
                      />
                    );
                  })}
                </svg>
                <ul
                  aria-label="سهم دارایی‌ها"
                  className="w-full min-w-0 max-h-52 overflow-y-auto divide-y divide-[var(--line)]"
                >
                  {allocations.map(({ asset, value, color, share }) => (
                    <li key={asset} className="flex flex-wrap items-center gap-2 py-1.5">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <AssetLabel asset={asset} />
                      <div className="ms-auto flex flex-col items-end gap-1 text-sm tabular-nums">
                        <Money value={value} />
                        <bdi className="min-w-14 rounded-md bg-[var(--soft)] px-2 py-1 text-center text-xs font-semibold">
                          {number(share, 1)}٪
                        </bdi>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="px-6 pb-6 text-sm text-[var(--muted)]">
              {funded.length
                ? 'قیمت بازار برای دارایی‌های شما در دسترس نیست.'
                : 'هنوز دارایی با موجودی مثبت ندارید.'}
            </p>
          )}
          {allocations.length > 0 && funded.length > allocations.length && (
            <p className="px-6 pb-5 text-xs text-[var(--muted)]">
              سهم‌ها بر اساس دارایی‌هایی محاسبه شده‌اند که قیمت بازار دارند.
            </p>
          )}
        </State>
      )}
    </Panel>
  );
}
