import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Panel, PanelTitle, State } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import type { Wallet } from '@/lib/types';
import { useResource } from '@/lib/use-data';
import { useApp } from '@/providers/app-provider';

type CreditRequest = {
  id: string;
  status: 'pending' | 'approved' | 'cancelled' | 'closed';
  requested_credit: string;
  credit_asset: string;
  proposed_collateral: string;
  collateral_asset: string;
};

const path = '/secured-credit/requests';
const fields = [
  ['credit_asset', 'دارایی اعتبار', 'IRT'],
  ['requested_credit', 'مبلغ اعتبار', ''],
  ['collateral_asset', 'دارایی وثیقه', 'USDT'],
  ['proposed_collateral', 'مبلغ وثیقه', ''],
] as const;

export function SecuredWallets({ wallet, hidden }: { wallet: Wallet; hidden: boolean }) {
  const { demo } = useApp();
  const client = useQueryClient();
  const requests = useResource<{ requests: CreditRequest[] }>('secured-credit-requests', path, { requests: [] });
  const active = requests.data?.requests.find((item) => item.status === 'pending' || item.status === 'approved');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const balances = wallet.secured_credit;

  async function mutate(url: string, body?: Record<string, FormDataEntryValue>) {
    if (busy || demo) return;
    setBusy(true);
    setFailure('');
    try {
      await api(url, { method: 'POST', body });
      await Promise.all([
        client.invalidateQueries({ queryKey: ['secured-credit-requests'] }),
        client.invalidateQueries({ queryKey: ['wallet'] }),
      ]);
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void mutate(path, Object.fromEntries(new FormData(event.currentTarget)));
  }

  const showAmount = (amount: string, asset: string) => <bdi>{hidden ? '••••••' : amount} {asset}</bdi>;
  return <div className="mb-6 grid gap-4 sm:grid-cols-2">
    <Panel>
      <PanelTitle title="کیف پول وثیقه" subtitle="دارایی قفل‌شده برای اعتبار" />
      <div className="px-5 pb-5">
        {balances?.collateral.length ? balances.collateral.map((item) =>
          <p key={item.asset}>{showAmount(item.locked, item.asset)}</p>,
        ) : <p>{balances ? 'وثیقه‌ای قفل نشده است.' : 'موجودی وثیقه در دسترس نیست.'}</p>}
      </div>
    </Panel>
    <Panel>
      <PanelTitle title="کیف پول اعتباری" subtitle="سقف اعتبار تأییدشده" />
      <div className="px-5 pb-5">
        {balances?.credit.length ? balances.credit.map((item) =>
          <p key={item.asset}>{showAmount(item.approved_limit, item.asset)}</p>,
        ) : <p>{balances ? 'اعتباری تأیید نشده است.' : 'سقف اعتبار در دسترس نیست.'}</p>}
      </div>
    </Panel>
    {!demo && <div className="sm:col-span-2"><Panel>
      <PanelTitle title="درخواست اعتبار با وثیقه" />
      <State loading={requests.isPending} error={requests.error} retry={() => void requests.refetch()}>
        <div className="grid gap-3 px-5 pb-5">
          {active ? <div className="grid gap-2">
            <p>{active.status === 'pending' ? 'در انتظار بررسی' : 'تأیید شده'}</p>
            <p>اعتبار درخواستی {showAmount(active.requested_credit, active.credit_asset)} · وثیقه پیشنهادی {showAmount(active.proposed_collateral, active.collateral_asset)}</p>
            {active.status === 'pending' && <button type="button" className="w-fit rounded border px-3 py-2" disabled={busy} onClick={() => void mutate(`${path}/${encodeURIComponent(active.id)}/cancel`)}>لغو درخواست</button>}
          </div> : <form onSubmit={submit}>
            <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
              {fields.map(([name, label, initial]) => {
                const asset = name.endsWith('_asset');
                return <label key={name} className="grid gap-1">
                  {label}
                  <input name={name} defaultValue={initial} dir="ltr" required
                    inputMode={asset ? 'text' : 'decimal'} maxLength={asset ? 15 : 27}
                    pattern={asset ? '[A-Za-z0-9]{2,15}' : '[0-9]{1,18}([.][0-9]{1,8})?'}
                    className="rounded border px-3 py-2" />
                </label>;
              })}
              <button className="w-fit rounded bg-[var(--action)] px-4 py-2 text-white">ثبت درخواست</button>
            </fieldset>
          </form>}
          {failure && <p role="alert" className="text-[var(--error-text)]">{failure}</p>}
        </div>
      </State>
    </Panel></div>}
  </div>;
}
