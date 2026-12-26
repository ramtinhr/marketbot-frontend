'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { api, errorText } from '@/lib/api';
import { digits } from '@/lib/format';

export function AuthenticatorSettings() {
  const security = useQuery({ queryKey: ['account-security'], queryFn: () => api<{ enabled: boolean; available: boolean }>('/settings/security') });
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
        setSetup(null);
        setDisable(false);
        setCode('');
        await security.refetch();
      }
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }
  return <section className="grid gap-3 border-t border-[var(--line)] p-6">
    <strong>Google Authenticator</strong>
    <p>پس از کد پیامک، یک کد از برنامه احراز هویت برای ورود لازم است.</p>
    {security.isPending && <p>در حال بررسی…</p>}
    {security.isError && <p role="alert">{errorText(security.error)}</p>}
    {security.data && <p>{security.data.enabled ? 'فعال' : 'غیرفعال'}</p>}
    {security.data?.available && !setup && !disable && <button className="justify-self-start rounded-lg border px-4 py-2" disabled={busy}
      onClick={() => security.data.enabled ? setDisable(true) : void submit('setup')}>
      {security.data.enabled ? 'غیرفعال کردن' : 'راه‌اندازی'}
    </button>}
    {setup && <div className="grid gap-3">
      <p>کد QR را اسکن کنید یا کلید را به‌صورت دستی وارد کنید. سپس کد ۶ رقمی برنامه را وارد کنید.</p>
      <QRCodeSVG value={setup.uri} size={160} marginSize={2} />
      <code dir="ltr" className="select-all break-all">{setup.setup_key}</code>
    </div>}
    {(setup || disable) && <form className="grid gap-3" onSubmit={(event) => {
      event.preventDefault();
      if (!busy) void submit(disable ? 'disable' : 'enable');
    }}>
      <label className="grid gap-2">کد برنامه احراز هویت
        <input className="rounded-lg border px-3 py-2" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
          onChange={(event) => setCode(event.target.value)} />
      </label>
      <div className="flex flex-wrap gap-3">
        <button className="rounded-lg border px-4 py-2" disabled={busy || !/^\d{6}$/.test(digits(code))}>تأیید</button>
        <button className="rounded-lg px-4 py-2" type="button" disabled={busy}
          onClick={() => { setSetup(null); setDisable(false); setCode(''); setError(''); }}>انصراف</button>
      </div>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
