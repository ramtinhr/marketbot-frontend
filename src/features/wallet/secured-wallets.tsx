import { useState, type FormEvent } from 'react';
import { BadgeCheck, ShieldCheck, ChevronLeft } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { assetName, digits } from '@/lib/format';
import type { Wallet } from '@/lib/types';
import { useResource } from '@/lib/use-data';
import { useApp } from '@/providers/app-provider';
import styles from './wallet-overview.module.css';

type Terms = {
  credit_asset: string;
  requested_credit: string;
  collateral_asset: string;
  proposed_collateral: string;
};
type CreditRequest = Terms & {
  id: string;
  status: 'pending' | 'approved' | 'cancelled' | 'closed';
};

const path = '/secured-credit/requests';
const amountPattern = /^(?=.*[1-9])[0-9]{1,18}(?:[.][0-9]{1,8})?$/;
const normalizeAmount = (value: string) => digits(value.trim()).replace('٫', '.');

export function SecuredWallets({ wallet, hidden }: { wallet: Wallet; hidden: boolean }) {
  const { demo, notify } = useApp();
  const client = useQueryClient();
  const requests = useResource<{ requests: CreditRequest[] }>('secured-credit-requests', path, {
    requests: [],
  });
  const active = requests.data?.requests.find(
    (item) => item.status === 'pending' || item.status === 'approved',
  );
  const [step, setStep] = useState<'edit' | 'review' | 'details' | 'cancel' | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const balances = wallet.secured_credit;
  const collateral = balances?.collateral[0];
  const credit = balances?.credit[0];
  const symbols = [
    ...new Set(['IRT', ...wallet.assets, ...wallet.balances.map((item) => item.asset)]),
  ];
  const [terms, setTerms] = useState<Terms>({
    credit_asset: 'IRT',
    requested_credit: '',
    collateral_asset: symbols.includes('USDT') ? 'USDT' : symbols[0],
    proposed_collateral: '',
  });
  const available =
    wallet.balances.find((item) => item.asset === terms.collateral_asset)?.available ?? '0';
  const display = (amount: string, asset: string) => (
    <bdi dir="ltr">
      {hidden ? '••••••' : amount} {asset}
    </bdi>
  );

  function review(event: FormEvent) {
    event.preventDefault();
    if (
      !amountPattern.test(terms.requested_credit) ||
      !amountPattern.test(terms.proposed_collateral)
    ) {
      setFailure('هر دو مبلغ باید مثبت و با حداکثر ۸ رقم اعشار باشند.');
      return;
    }
    setFailure('');
    setStep('review');
  }

  async function save(cancelId?: string) {
    if (busy || demo) return;
    setBusy(true);
    setFailure('');
    try {
      if (cancelId) await api(`${path}/${encodeURIComponent(cancelId)}/cancel`, { method: 'POST' });
      else await api(path, { method: 'POST', body: terms });
      setStep(null);
      setTerms({ ...terms, proposed_collateral: '', requested_credit: '' });
      notify(cancelId ? 'درخواست لغو شد.' : 'درخواست برای بررسی ارسال شد.');
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      await Promise.all(
        ['secured-credit-requests', 'wallet'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setBusy(false);
    }
  }

  const pending = active?.status === 'pending';
  const details = active ?? terms;
  const unavailable = !balances || requests.isError;
  const title = active ? 'جزئیات درخواست' : step === 'review' ? 'بررسی درخواست' : 'درخواست اعتبار';
  return (
    <section className={styles.secured} aria-label="وثیقه و اعتبار">
      <div className={styles.metric}>
        <ShieldCheck aria-hidden size={22} />
        <div>
          <h2>کیف پول وثیقه</h2>
          <strong>
            {collateral
              ? display(collateral.locked, collateral.asset)
              : balances
                ? 'بدون وثیقه'
                : '—'}
          </strong>
        </div>
      </div>
      <div className={styles.metric}>
        <BadgeCheck aria-hidden size={22} />
        <div>
          <h2>کیف پول اعتباری</h2>
          <strong>
            {credit
              ? display(credit.approved_limit, credit.asset)
              : pending
                ? 'در انتظار بررسی'
                : balances
                  ? 'بدون اعتبار'
                  : '—'}
          </strong>
        </div>
      </div>
      {!demo &&
        (unavailable ? (
          <button
            className={styles.link}
            onClick={() => {
              void requests.refetch();
              void client.invalidateQueries({ queryKey: ['wallet'] });
            }}
          >
            دریافت دوباره اطلاعات
          </button>
        ) : (
          <button
            className={styles.link}
            disabled={busy || requests.isPending || (!!credit && !active)}
            onClick={() => {
              setFailure('');
              setStep(active ? 'details' : 'edit');
            }}
          >
            {active || credit ? 'مشاهده جزئیات' : 'درخواست اعتبار'} <ChevronLeft size={16} />
          </button>
        ))}
      <Modal
        open={step !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setStep(null);
        }}
        title={step === 'cancel' && pending ? 'لغو درخواست اعتبار' : title}
        description={
          active
            ? pending
              ? 'درخواست شما در انتظار بررسی است.'
              : 'اعتبار شما تأیید شده است.'
            : 'پس از تأیید، وثیقه تا زمان بستن قرارداد قفل می‌شود.'
        }
      >
        {step === 'edit' && !active ? (
          <form className={styles.form} onSubmit={review}>
            {(['credit', 'collateral'] as const).map((kind) => {
              const amount = kind === 'credit' ? 'requested_credit' : 'proposed_collateral';
              const asset = kind === 'credit' ? 'credit_asset' : 'collateral_asset';
              const label = kind === 'credit' ? 'اعتبار درخواستی' : 'وثیقه پیشنهادی';
              return (
                <div key={kind}>
                  <label htmlFor={amount}>{label}</label>
                  <div className={styles.amount}>
                    <input
                      id={amount}
                      dir="ltr"
                      inputMode="decimal"
                      placeholder="0"
                      required
                      maxLength={27}
                      value={terms[amount]}
                      onChange={(event) =>
                        setTerms({ ...terms, [amount]: normalizeAmount(event.target.value) })
                      }
                    />
                    <select
                      aria-label={`دارایی ${label}`}
                      value={terms[asset]}
                      onChange={(event) => setTerms({ ...terms, [asset]: event.target.value })}
                    >
                      {symbols.map((symbol) => (
                        <option key={symbol} value={symbol}>
                          {assetName(symbol)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {kind === 'collateral' && (
                    <small>موجودی قابل استفاده {display(available, terms.collateral_asset)}</small>
                  )}
                </div>
              );
            })}
            <button className={styles.primary}>بررسی درخواست</button>
          </form>
        ) : active || step === 'review' ? (
          <div className={styles.form}>
            <p>
              {active?.status === 'approved' ? 'سقف اعتبار' : 'اعتبار درخواستی'}{' '}
              {display(details.requested_credit, details.credit_asset)}
            </p>
            <p>
              {active?.status === 'approved' ? 'وثیقه قفل‌شده' : 'وثیقه پیشنهادی'}{' '}
              {display(details.proposed_collateral, details.collateral_asset)}
            </p>
            {pending &&
              (step === 'cancel' ? (
                <button
                  className={styles.danger}
                  disabled={busy}
                  onClick={() => void save(active.id)}
                >
                  تأیید لغو درخواست
                </button>
              ) : (
                <button className={styles.link} onClick={() => setStep('cancel')}>
                  لغو درخواست
                </button>
              ))}
            {!active && (
              <>
                <button className={styles.primary} disabled={busy} onClick={() => void save()}>
                  تأیید و ارسال
                </button>
                <button className={styles.link} disabled={busy} onClick={() => setStep('edit')}>
                  ویرایش مبالغ
                </button>
              </>
            )}
          </div>
        ) : (
          <p>وضعیت درخواست تغییر کرده است.</p>
        )}
        {failure && (
          <p role="alert" className="text-[var(--error-text)]">
            {failure}
          </p>
        )}
      </Modal>
    </section>
  );
}
