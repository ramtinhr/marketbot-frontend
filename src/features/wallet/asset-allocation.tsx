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
  let cumulative = 0;
  const slices = priced.map((asset, index) => {
    const start = cumulative;
    cumulative += asset.value;
    return {
      ...asset,
      color: colors[index % colors.length],
      start: (start / total) * 100,
      end: (cumulative / total) * 100,
    };
  });

  return (
    <div className="mb-4">
      <Panel>
        <PanelTitle title="ترکیب دارایی‌ها" subtitle="سهم هر دارایی از ارزش سبد به تومان" />
        {!loading && hidden ? (
          <p className="px-6 pb-6 text-sm text-[var(--muted)]">موجودی‌ها پنهان هستند.</p>
        ) : (
          <State loading={loading} error={error} retry={retry}>
            {slices.length ? (
              <div className="grid items-center gap-6 px-5 pb-6 sm:grid-cols-[200px_minmax(0,1fr)]">
                <div
                  aria-hidden="true"
                  className="mx-auto grid size-44 place-items-center rounded-full sm:size-48"
                  style={{
                    background: `conic-gradient(${slices.map(({ color, start, end }) => `${color} ${start}% ${end}%`).join(', ')})`,
                  }}
                >
                  <span className="grid size-3/4 place-content-center rounded-full bg-[var(--surface)] text-center">
                    <strong className="text-xl">{number(slices.length)}</strong>
                    <span className="text-xs text-[var(--muted)]">دارایی در نمودار</span>
                  </span>
                </div>
                <ul aria-label="سهم دارایی‌ها" className="divide-y divide-[var(--line)]">
                  {slices.map(({ asset, value, color }) => (
                    <li
                      key={asset}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="size-2.5 rounded-full"
                          style={{ background: color }}
                        />
                        <AssetLabel asset={asset} />
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <Money value={value} />
                        <bdi className="min-w-12 text-end font-semibold">
                          {number((value / total) * 100, 1)}٪
                        </bdi>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="px-6 pb-6 text-sm text-[var(--muted)]">
                {funded.length
                  ? 'قیمت بازار برای دارایی‌های شما در دسترس نیست.'
                  : 'هنوز دارایی با موجودی مثبت ندارید.'}
              </p>
            )}
            {slices.length > 0 && funded.length > slices.length && (
              <p className="px-6 pb-5 text-xs text-[var(--muted)]">
                سهم‌ها بر اساس دارایی‌هایی محاسبه شده‌اند که قیمت بازار دارند.
              </p>
            )}
          </State>
        )}
      </Panel>
    </div>
  );
}
