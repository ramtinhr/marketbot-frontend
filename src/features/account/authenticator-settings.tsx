'use client';
import { Fingerprint, ChevronLeft, Copy, Check } from 'lucide-react';
import { Modal, StatusBadge } from '@/components/ui';
import { VerificationCodeInput } from '@/components/verification-code-input';
import { useApp } from '@/providers/app-provider';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { api, errorText } from '@/lib/api';
import { digits } from '@/lib/format';

export function AuthenticatorSettings() {
  const { notify } = useApp();
  const [verify, setVerify] = useState(false);
  const [copied, setCopied] = useState(false);
  const security = useQuery({
    queryKey: ['account-security'],
    queryFn: () => api<{ enabled: boolean; available: boolean }>('/settings/security'),
  });
  const [setup, setSetup] = useState<{ setup_key: string; uri: string } | null>(null);
  const [disable, setDisable] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(action: 'setup' | 'enable' | 'disable') {
    setBusy(true);
    setError('');
    try {
      if (action === 'setup') {
        setSetup(await api('/settings/security/setup', { method: 'POST', body: {} }));
      } else {
        await api('/settings/security/' + action, { method: 'POST', body: { code: digits(code) } });
        reset();
        notify(action === 'enable' ? 'برنامه احراز هویت فعال شد' : 'برنامه احراز هویت غیرفعال شد');
        await security.refetch();
      }
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setSetup(null);
    setDisable(false);
    setCode('');
    setError('');
    setVerify(false);
    setCopied(false);
  }
  const enabled = security.data?.enabled;
  const primary =
    'flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--action)] px-5 font-semibold text-white hover:brightness-95';
  const secondary =
    'min-h-11 rounded-xl bg-[var(--soft)] px-4 text-[var(--subtle)] hover:text-[var(--text)]';
  return (
    <section className="border-t border-[var(--line)] px-4 py-5 sm:px-6">
      <div className="flex items-start gap-3">
        <span className="grid size-[41px] shrink-0 place-items-center rounded-xl bg-[var(--purple-soft)] text-[var(--purple)]">
          <Fingerprint size={23} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong dir="ltr">Google Authenticator</strong>
            {security.data && (
              <StatusBadge good={enabled}>{enabled ? 'فعال' : 'غیرفعال'}</StatusBadge>
            )}
          </div>
          <p className="mt-1 text-xs leading-6 text-[var(--subtle)]">
            با فعال‌سازی، پس از کد پیامک باید کد ۶ رقمی برنامه را هم برای ورود وارد کنید.
          </p>
          {security.isPending && <p role="status">در حال بررسی…</p>}
          {security.isError ? (
            <p role="alert">
              {errorText(security.error)}{' '}
              <button className="text-[var(--accent-dark)]" onClick={() => void security.refetch()}>
                تلاش دوباره
              </button>
            </p>
          ) : security.data?.available ? (
            <button
              className={
                enabled
                  ? 'mt-3 rounded-lg bg-[var(--negative-soft)] px-4 py-2 text-[var(--negative)] hover:underline'
                  : primary + ' mt-3'
              }
              disabled={busy}
              onClick={() => (enabled ? setDisable(true) : void submit('setup'))}
            >
              {enabled ? (
                'غیرفعال کردن'
              ) : busy && !setup ? (
                'در حال آماده‌سازی…'
              ) : (
                <>
                  راه‌اندازی <ChevronLeft size={16} />
                </>
              )}
            </button>
          ) : (
            security.data && <p>تغییر این تنظیم فعلاً در دسترس نیست.</p>
          )}
          {!setup && !disable && error && (
            <p role="alert" className="text-[var(--negative)]">
              {error}
            </p>
          )}
        </div>
      </div>
      <Modal
        open={!!setup || disable}
        onOpenChange={(open) => {
          if (!open && !busy) reset();
        }}
        size="compact"
        title={
          disable
            ? 'غیرفعال کردن برنامه احراز هویت'
            : verify
              ? 'تأیید کد برنامه'
              : 'اتصال Google Authenticator'
        }
        description={
          disable
            ? 'پس از غیرفعال‌سازی، ورود فقط با کد پیامک انجام می‌شود.'
            : verify
              ? 'مرحله ۲ از ۲ · کد ۶ رقمی Google Authenticator را وارد کنید.'
              : 'مرحله ۱ از ۲ · در برنامه روی + بزنید و این کد را اسکن کنید.'
        }
      >
        {setup && !verify ? (
          <div className="grid gap-5">
            <div className="mx-auto rounded-2xl border border-[var(--line)] bg-white p-2 shadow-sm">
              <QRCodeSVG value={setup.uri} size={176} marginSize={4} />
            </div>
            <details className="rounded-xl bg-[var(--soft)] p-3">
              <summary className="cursor-pointer font-medium">ورود دستی کلید به‌جای اسکن</summary>
              <p className="my-2 text-xs text-[var(--subtle)]">
                کلید را در برنامه وارد کنید و نوع کلید را «مبتنی بر زمان» انتخاب کنید. این کلید را
                در اختیار دیگران نگذارید.
              </p>
              <code
                dir="ltr"
                className="block select-all break-all rounded-lg bg-[var(--surface)] p-2 text-center"
              >
                {setup.setup_key}
              </code>
              <button
                className="mt-2 flex items-center gap-2 text-[var(--accent-dark)]"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(setup.setup_key);
                    setCopied(true);
                    setError('');
                  } catch {
                    setError('کلید را انتخاب و دستی کپی کنید.');
                  }
                }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'کپی شد' : 'کپی کلید'}
              </button>
            </details>
            {error && <p role="alert">{error}</p>}
            <button
              className={primary}
              onClick={() => {
                setVerify(true);
                setError('');
              }}
            >
              ادامه و ورود کد <ChevronLeft size={17} />
            </button>
          </div>
        ) : (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy && code.length === 6) void submit(disable ? 'disable' : 'enable');
            }}
          >
            {disable && <p>برای تأیید، کد ۶ رقمی فعلی برنامه را وارد کنید.</p>}
            <VerificationCodeInput
              value={code}
              disabled={busy}
              invalid={!!error}
              onChange={(value) => {
                setCode(value);
                setError('');
              }}
            />
            {error && (
              <p role="alert" className="text-[var(--negative)]">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                className={primary + ' flex-1 ' + (disable ? 'bg-[#b43e54]!' : '')}
                disabled={busy || code.length !== 6}
              >
                {busy ? 'در حال بررسی…' : disable ? 'تأیید غیرفعال‌سازی' : 'فعال‌سازی'}
              </button>
              <button
                className={secondary}
                type="button"
                disabled={busy}
                onClick={() => {
                  if (disable) reset();
                  else {
                    setVerify(false);
                    setCode('');
                    setError('');
                  }
                }}
              >
                {disable ? 'انصراف' : 'بازگشت'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
