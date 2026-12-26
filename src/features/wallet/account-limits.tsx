'use client';

import { useState } from 'react';
import { useResource } from '@/lib/use-data';
import { useApp } from '@/providers/app-provider';
import { Modal, State } from '@/components/ui';
import { decimalUnits } from '@/lib/numbers';
import { number } from '@/lib/format';

type Rule = {
  operation: string;
  asset: string;
  enabled: boolean;
  per_transaction: string | null;
  daily: string | null;
  daily_remaining: string | null;
  monthly: string | null;
  monthly_remaining: string | null;
  fee_bps: number;
};
type Policy = {
  rules: Rule[];
  kyc_level: number;
  vip: { manual_group: string | null; volume_irt: string; next_group: string | null; next_threshold_irt: string | null };
  trading: { fee_group_code: string; effective_maker_fee_bps: string; effective_taker_fee_bps: string; fee_discount_bps: number };
  crypto_withdrawal: { max_usdt: string; daily_usdt: string; remaining_usdt: string };
};

function usePolicy() {
  return useResource<Policy | null>('account-policy', '/account-policy', null);
}

const percent = (bps: number | string) => number(Number(bps) / 100, 6) + '٪';
const limit = (value: string | null) => value === null ? 'بدون سقف سطح' : <bdi>{value}</bdi>;

function Allowance({ rule }: { rule: Rule }) {
  if (!rule.enabled) return <p className="text-[var(--error-text)]">برای این حساب غیرفعال است.</p>;
  return <dl className="grid gap-2 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_dd]:break-all">
    <div><dt>کارمزد</dt><dd>{percent(rule.fee_bps)}</dd></div>
    <div><dt>هر تراکنش</dt><dd>{limit(rule.per_transaction)}</dd></div>
    <div><dt>باقی‌مانده ۲۴ ساعت</dt><dd>{limit(rule.daily_remaining)} {rule.daily && <>از {limit(rule.daily)}</>}</dd></div>
    <div><dt>باقی‌مانده ۳۰ روز</dt><dd>{limit(rule.monthly_remaining)} {rule.monthly && <>از {limit(rule.monthly)}</>}</dd></div>
  </dl>;
}

function estimate(amount: string, asset: string, rate: number, withdrawing: boolean) {
  const decimals = asset === 'IRT' ? 0 : 18;
  const units = decimalUnits(amount, decimals);
  if (!units) return null;
  const fee = units * BigInt(rate) / BigInt(10000);
  const format = (value: bigint) => {
    if (!decimals) return value.toString();
    const digits = value.toString().padStart(decimals + 1, '0');
    return (digits.slice(0, -decimals) + '.' + digits.slice(-decimals)).replace(/0+$/, '').replace(/[.]$/, '');
  };
  return <div className="grid gap-1">
    <p>مبلغ کارمزد <bdi>{format(fee)} {asset}</bdi></p>
    <strong>{withdrawing ? 'جمع کسر از کیف پول' : 'خالص واریز'} <bdi>{format(withdrawing ? units + fee : units - fee)} {asset}</bdi></strong>
  </div>;
}

export function FundingTerms({ asset, action, amount }: { asset: string; action: string | null; amount: string }) {
  const policy = usePolicy();
  const rule = policy.data?.rules.find(item => item.asset === asset && item.operation === (action === 'withdraw' ? 'withdrawal' : 'deposit'));
  if (!rule) return policy.error ? <p role="alert">دریافت سقف و کارمزد ممکن نشد.</p> : null;
  return <div className="grid gap-2 rounded-xl bg-[var(--soft)] p-4">
    <strong>سقف و کارمزد {asset}</strong>
    <Allowance rule={rule} />
    {rule.enabled && rule.fee_bps > 0 && estimate(amount, asset, rule.fee_bps, action === 'withdraw')}
    {asset !== 'IRT' && action === 'withdraw' && policy.data && <small>
      سقف هر برداشت {policy.data.crypto_withdrawal.max_usdt} تتر · باقی‌مانده ۲۴ ساعت {policy.data.crypto_withdrawal.remaining_usdt} تتر
    </small>}
    {rule.enabled && rule.fee_bps > 0 && <small>{action === 'withdraw'
      ? 'کارمزد علاوه بر مبلغ برداشت از موجودی کسر می‌شود.'
      : 'کارمزد از مبلغ واریزی کسر می‌شود.'}</small>}
  </div>;
}

export function AccountLimits() {
  const [open, setOpen] = useState(false);
  const [asset, setAsset] = useState('IRT');
  const { demo } = useApp();
  const policy = usePolicy();
  const data = policy.data;
  if (demo) return null;
  return <>
    <button className="min-h-11 text-sm font-semibold text-[var(--accent-dark)]" onClick={() => setOpen(true)}>سقف‌ها و کارمزدها</button>
    <Modal open={open} onOpenChange={setOpen} title="سقف‌ها و کارمزدها" description="سقف‌ها بر اساس فعالیت ۲۴ ساعت و ۳۰ روز گذشته محاسبه می‌شوند.">
      <State loading={policy.isPending} error={policy.error} retry={() => void policy.refetch()}>
        {data && <div className="grid gap-4">
          <strong>سطح احراز هویت {number(data.kyc_level)} · گروه <bdi>{data.trading.fee_group_code}</bdi></strong>
          <div className="grid gap-2 rounded-xl bg-[var(--soft)] p-4 text-sm">
            {data.vip && <>
              <div className="flex items-center justify-between gap-2">
                <span>حجم معاملات ۳۰ روز اخیر</span>
                <strong>{number(Number(data.vip.volume_irt))} تومان</strong>
              </div>
              {data.vip.manual_group ? <p>گروه شما به‌صورت دستی تعیین شده است.</p> :
                data.vip.next_threshold_irt && data.vip.next_group ? <>
                  <progress className="h-2 w-full accent-[var(--accent-dark)]" aria-label="پیشرفت تا گروه بعدی"
                    value={Number(data.vip.volume_irt)} max={Number(data.vip.next_threshold_irt)} />
                  <p>تا گروه <bdi>{data.vip.next_group}</bdi> · {number(Math.ceil(Number(data.vip.next_threshold_irt) - Number(data.vip.volume_irt)))} تومان دیگر</p>
                </> : <p>بالاترین گروه خودکار فعال است.</p>}
              <small>حجم معاملات نقدی و حراج در ۳۰ روز گذشته ملاک ارتقا و کاهش گروه خودکار است.</small>
            </>}
            <p>کارمزد سفارش‌گذار {percent(data.trading.effective_maker_fee_bps)} · سفارش‌بردار {percent(data.trading.effective_taker_fee_bps)}</p>
            <p>تخفیف دعوت اعمال‌شده {percent(data.trading.fee_discount_bps)}</p>
            {data.rules.filter(item => item.asset === '*').map(item =>
              <p key={item.operation}>{item.operation === 'trade' ? 'معامله' : 'اعتبار با وثیقه'} · {item.enabled ? 'مجاز' : 'غیرفعال'}</p>)}
          </div>
          <label className="flex items-center justify-between">دارایی
            <select className="rounded-lg border p-2" value={asset} onChange={event => setAsset(event.target.value)}>
              {data.rules.filter(item => item.operation === 'deposit').map(item => <option key={item.asset}>{item.asset}</option>)}
            </select>
          </label>
          {data.rules.filter(item => item.asset === asset).map(item =>
            <div key={item.operation} className="grid gap-2 border-t border-[var(--line)] pt-3">
              <strong>{item.operation === 'deposit' ? 'واریز' : 'برداشت'} {asset}</strong>
              <Allowance rule={item} />
            </div>)}
          {asset !== 'IRT' && <p className="text-sm">سقف مشترک برداشت رمزارز به تتر · هر برداشت {data.crypto_withdrawal.max_usdt} · باقی‌مانده ۲۴ ساعت {data.crypto_withdrawal.remaining_usdt} از {data.crypto_withdrawal.daily_usdt}</p>}
        </div>}
      </State>
    </Modal>
  </>;
}
