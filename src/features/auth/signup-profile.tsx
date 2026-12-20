'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Mail, UserRound } from 'lucide-react';
import { Field } from '@/components/ui';
import { VerificationCodeInput } from '@/components/verification-code-input';
import { api, ApiError, errorText } from '@/lib/api';
import { digits } from '@/lib/format';

function validId(id: string) {
  if (!/^\d{10}$/.test(id) || /^(\d)\1{9}$/.test(id)) return false;
  const sum =
    [...id.slice(0, 9)].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0) %
    11;
  return Number(id[9]) === (sum < 2 ? sum : 11 - sum);
}
const messages: Record<string, string> = {
  email_otp_wrong: 'کد ایمیل درست نیست. دوباره تلاش کنید.',
  email_otp_locked: 'تعداد تلاش‌ها به پایان رسید. شمارهٔ موبایل را دوباره تأیید کنید.',
  email_otp_limited: 'تعداد درخواست‌ها زیاد است. یک ساعت دیگر امتحان کنید.',
  email_failed: 'ارسال ایمیل انجام نشد. تأیید موبایل را از ابتدا انجام دهید.',
  email_unavailable: 'ارسال ایمیل در دسترس نیست. می‌توانید بدون ایمیل ادامه دهید.',
  signup_conflict:
    'ثبت‌نام با این مشخصات امکان‌پذیر نیست. برای ورود یا ثبت‌نام مجدد به مرحلهٔ اول برگردید.',
  signup_invalid: 'زمان تأیید پایان یافته است. شمارهٔ موبایل را دوباره تأیید کنید.',
};
export function SignupProfile({
  flow,
  phone,
  destination,
  restart,
}: {
  flow: string;
  phone: string;
  destination: string;
  restart: () => void;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), 600000);
    return () => clearTimeout(timer);
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || expired) return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? '').trim();
    const profile = {
      first_name: read('first_name'),
      last_name: read('last_name'),
      national_id: digits(read('national_id')),
      referral_id: read('referral_id') || null,
    };
    if (!profile.first_name || !profile.last_name)
      return setError('نام و نام خانوادگی را کامل وارد کنید.');
    if (!validId(profile.national_id)) return setError('کد ملی ۱۰ رقمی معتبر وارد کنید.');
    if (profile.referral_id && !/^[a-zA-Z0-9_-]+$/.test(profile.referral_id))
      return setError('کد معرف را با حروف انگلیسی، عدد، خط تیره یا زیرخط وارد کنید.');
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (email.trim() && !sent) {
        await api('/auth/signup/email/send', {
          method: 'POST',
          body: { flow, email: email.trim() },
        });
        setSent(true);
        return;
      }
      await api('/auth/signup/complete', {
        method: 'POST',
        body: {
          flow,
          ...profile,
          email: email.trim() || null,
          email_code: sent ? code : undefined,
        },
      });
      await client.invalidateQueries({ queryKey: ['session'] });
      router.replace(destination);
    } catch (e) {
      if (e instanceof ApiError) {
        if (
          ['signup_invalid', 'signup_conflict', 'email_failed', 'email_otp_locked'].includes(e.code)
        )
          setExpired(true);
        if (e.code === 'email_already_requested') setSent(true);
        setError(messages[e.code] ?? errorText(e));
      } else setError(errorText(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <div className="mb-5 flex items-center justify-between text-xs text-[var(--accent)]">
        <span className="grid size-12 place-items-center rounded-xl bg-[#ecf8f2]">
          {sent ? <Mail /> : <UserRound />}
        </span>
        <span className="flex items-center gap-1">
          <Check size={16} />
          <bdi>{phone}</bdi> تأیید شد
        </span>
      </div>
      <h1>{sent ? 'تأیید ایمیل' : 'مشخصات فردی'}</h1>
      <p>
        {sent ? (
          <>
            کد ۶ رقمی ارسال‌شده به <bdi className="break-all">{email}</bdi> را وارد کنید.
          </>
        ) : (
          'نام و کد ملی را مطابق کارت ملی وارد کنید.'
        )}
      </p>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <fieldset disabled={busy} hidden={sent} className="min-w-0">
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="نام">
                <input
                  autoFocus
                  required
                  name="first_name"
                  autoComplete="given-name"
                  maxLength={100}
                />
              </Field>
              <Field label="نام خانوادگی">
                <input required name="last_name" autoComplete="family-name" maxLength={100} />
              </Field>
            </div>
            <Field label="کد ملی">
              <input
                required
                name="national_id"
                dir="ltr"
                inputMode="numeric"
                autoComplete="off"
                maxLength={10}
                placeholder="۰۰۰۰۰۰۰۰۰۰"
              />
            </Field>
            <Field label="ایمیل (اختیاری)">
              <input
                type="email"
                autoComplete="email"
                dir="ltr"
                maxLength={254}
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label="کد معرف (اختیاری)">
              <input name="referral_id" dir="ltr" maxLength={128} autoComplete="off" />
            </Field>
          </div>
        </fieldset>
        {sent && (
          <Field label="کد تأیید ایمیل">
            <VerificationCodeInput
              value={code}
              disabled={busy || expired}
              invalid={Boolean(error)}
              onChange={(value) => {
                setCode(value);
                setError('');
              }}
            />
          </Field>
        )}
        {(error || expired) && (
          <p role="alert" className="rounded-lg bg-[#fff1f3] p-3 text-sm text-[var(--error-text)]">
            {error || messages.signup_invalid}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || expired || (sent && code.length !== 6)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 font-bold text-white disabled:opacity-50"
        >
          {busy
            ? 'در حال پردازش…'
            : email.trim() && !sent
              ? 'ارسال کد تأیید ایمیل'
              : 'تکمیل ثبت‌نام'}
          <ArrowLeft size={17} />
        </button>
        <button
          type="button"
          className="text-sm text-[var(--accent)]"
          disabled={busy}
          onClick={restart}
        >
          {sent || expired ? 'شروع دوباره با تأیید موبایل' : 'تغییر شمارهٔ موبایل'}
        </button>
      </form>
    </>
  );
}
