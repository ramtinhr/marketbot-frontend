'use client';

import { useState } from 'react';
import { Check, Clock3, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Modal, Panel, State } from '@/components/ui';
import { useApp } from '@/providers/app-provider';
import { api, errorText } from '@/lib/api';
import { date, number } from '@/lib/format';
import { useResource } from '@/lib/use-data';

const titles = ['ثبت‌نام', 'تأیید هویت', 'تأیید مالکیت و چهره', 'بررسی تکمیلی'];
const labels: Record<string, string> = {
  government_id: 'مدرک شناسایی معتبر',
  mobile_ownership: 'شماره موبایل به نام شما',
  selfie_liveness: 'تطبیق چهره و بررسی زنده بودن تصویر',
  bank_account_ownership: 'حساب بانکی به نام شما',
  proof_of_address: 'مدرک محل سکونت',
  source_of_funds: 'مدرک منبع وجوه',
};
type Status = {
  kyc_level: number;
  levels: { level: number; checks: string[] }[];
  latest_review: { status: string; created_at: string; target_level: number } | null;
};
const demoStatus: Status = {
  kyc_level: 1, latest_review: null,
  levels: [[], ['government_id', 'mobile_ownership'], ['selfie_liveness', 'bank_account_ownership'],
    ['proof_of_address', 'source_of_funds']].map((checks, level) => ({ level, checks })),
};

export default function Verification() {
  const { demo, notify } = useApp();
  const status = useResource<Status>('kyc', '/kyc', demoStatus);
  const [target, setTarget] = useState<number | null>(null);
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = status.data?.kyc_level ?? 0;
  const latest = status.data?.latest_review;
  const pending = latest?.status === 'pending';
  const rejected = latest?.status === 'rejected' && latest.target_level === current + 1;

  async function prepare(file: File) {
    setImage('');
    setError('');
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('تصویر باید JPG یا PNG و حداکثر ۱۰ مگابایت باشد.');
      return;
    }
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext('2d');
      context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      if (!context || Math.min(canvas.width, canvas.height) < 300) throw new Error();
      for (const quality of [0.9, 0.8, 0.7, 0.6]) {
        const preview = canvas.toDataURL('image/jpeg', quality);
        if (preview.length < 960000) {
          setImage(preview);
          return;
        }
      }
      throw new Error();
    } catch {
      setError('تصویر خوانا نیست یا اندازه مناسب ندارد. عکس دیگری انتخاب کنید.');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if ((target === 1 && !image) || busy || demo || pending || target !== current + 1) return;
    setBusy(true);
    try {
      await api('/kyc/requests', { method: 'POST', body: { target_level: target, identity_image: target === 1 ? image.split(',')[1] : undefined } });
      setImage('');
      setTarget(null);
      notify('درخواست بررسی ثبت شد.');
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      await status.refetch();
      setBusy(false);
    }
  }

  return <section className="mx-auto grid max-w-3xl gap-5">
    <h1 className="text-2xl font-bold">احراز هویت</h1>
    <State loading={status.isPending} error={status.error} retry={() => void status.refetch()}>
      <Panel>
        <div className="flex items-center gap-4 bg-[var(--soft)] p-6">
          <ShieldCheck className="text-[var(--accent-dark)]" size={38} />
          <div>
            <p className="text-sm text-[var(--muted)]">سطح فعلی شما</p>
            <strong className="text-lg">سطح {number(current)} · {titles[current]}</strong>
          </div>
        </div>
        <ol className="divide-y divide-[var(--line)]">
          {status.data?.levels.map(({ level, checks }) => {
            const done = level <= current;
            const next = level === current + 1;
            const Icon = done ? Check : next && pending ? Clock3 : next ? ShieldCheck : LockKeyhole;
            return <li key={level} className="flex items-start gap-4 p-5 sm:p-6">
              <span className="rounded-full bg-[var(--soft)] p-3">
                <Icon size={20} className={done || next ? 'text-[var(--accent-dark)]' : 'text-[var(--muted)]'} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">سطح {number(level)} · {titles[level]}</h2>
                  <span className="text-sm text-[var(--muted)]">{done ? 'تکمیل شده' : next ? pending ? 'در انتظار بررسی' : 'مرحله بعد' : 'قفل'}</span>
                </div>
                {checks.length > 0 && <ul className="mt-2 list-inside list-disc text-sm leading-7 text-[var(--subtle)]">
                  {checks.map((check) => <li key={check}>{labels[check] ?? check}</li>)}
                </ul>}
                {next && pending && <p className="mt-3 text-sm" role="status">زمان ثبت درخواست {date(latest.created_at)}</p>}
                {next && !pending && <div className="mt-4">
                  {rejected && <p role="status" className="mb-3 text-sm text-[var(--error-text)]">درخواست قبلی تأیید نشد. پس از بررسی مدارک، دوباره درخواست دهید.</p>}
                  <button disabled={demo || busy} className="min-h-11 rounded-xl bg-[var(--action)] px-5 text-sm font-semibold text-white disabled:opacity-50"
                    onClick={() => { setError(''); setTarget(level); }}>{rejected ? 'درخواست بررسی مجدد' : 'درخواست بررسی هویت'}</button>
                </div>}
              </div>
            </li>;
          })}
        </ol>
      </Panel>
    </State>
    <Modal open={target !== null} onOpenChange={(open) => { if (!open && !busy) { setImage(''); setTarget(null); } }}
      title={titles[target ?? 0]} description="با ارسال درخواست، پرونده شما در صف بررسی کارشناسان قرار می‌گیرد.">
      <div className="grid gap-4">
        {target === 1 ? <>
          <p>تصویر روی کارت ملی یا مدرک شناسایی معتبر را بارگذاری کنید. هر چهار گوشه و نوشته‌ها باید واضح باشند.</p>
          <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--soft)] p-4 text-center focus-within:ring-2">
            {image && <img className="mx-auto max-h-56 rounded-lg object-contain" src={image} alt="پیش‌نمایش مدرک هویتی" />}
            <strong>{image ? 'انتخاب تصویر دیگر' : 'انتخاب تصویر مدرک'}</strong>
            <small>JPG یا PNG تا ۱۰ مگابایت</small>
            <input type="file" className="sr-only" disabled={busy} accept="image/jpeg,image/png"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void prepare(file);
              }} />
          </label>
        </> : <p>مدارک این مرحله را برای بررسی آماده داشته باشید.</p>}
        {error && <p role="alert">{error}</p>}
        <button className="min-h-11 rounded-xl bg-[var(--action)] text-white" disabled={(target === 1 && !image) || busy || pending || target !== current + 1} onClick={() => void submit()}>
          {busy ? 'در حال ارسال…' : 'تأیید و ارسال درخواست'}
        </button>
      </div>
    </Modal>
  </section>;
}
