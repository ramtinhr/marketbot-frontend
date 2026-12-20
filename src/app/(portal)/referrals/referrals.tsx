'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Gift } from 'lucide-react';
import { api, errorText } from '@/lib/api';
import { number } from '@/lib/format';

type Referral = {
  id: string;
  code: string;
  label: string | null;
  is_default: boolean;
  signup_goal: number;
  completed_signups: number;
};

export function Referrals() {
  const query = useQuery({
    queryKey: ['customer-referrals'],
    queryFn: ({ signal }) => api<{ referrals: Referral[] }>('/referrals', { signal }),
  });
  const [feedback, setFeedback] = useState('');
  async function copy(code: string) {
    const link = new URL('/login', window.location.origin);
    link.searchParams.set('ref', code);
    try {
      await navigator.clipboard.writeText(link.href);
      setFeedback('لینک دعوت کپی شد.');
    } catch {
      setFeedback('کپی خودکار انجام نشد. می‌توانید کد دعوت را انتخاب و کپی کنید.');
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <header className="space-y-2">
        <Gift className="text-[var(--accent)]" aria-hidden />
        <h1 className="text-2xl font-bold">دعوت از دوستان</h1>
        <p className="text-sm text-slate-500">لینک دعوت را به اشتراک بگذارید و ثبت‌نام‌های تکمیل‌شده را دنبال کنید.</p>
      </header>
      {query.isPending && <p role="status">در حال بارگیری کدهای دعوت…</p>}
      {query.isError && <p role="alert">{errorText(query.error)} <button type="button" onClick={() => void query.refetch()}>تلاش دوباره</button></p>}
      {query.data?.referrals.length === 0 && <p>کد دعوتی برای این حساب پیدا نشد.</p>}
      <p role="status" className="text-sm text-[var(--accent)]">{feedback}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {query.data?.referrals.map((referral) => (
          <article key={referral.id} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold">{referral.label ?? (referral.is_default ? 'کد دعوت اصلی' : 'کد دعوت')}</h2>
            <code dir="ltr" className="block break-all rounded-lg bg-slate-50 p-3 text-center">{referral.code}</code>
            <div className="space-y-2 text-sm">
              <p>{number(referral.completed_signups)} از {number(referral.signup_goal)} ثبت‌نام تکمیل شده</p>
              <progress aria-label="پیشرفت هدف ثبت‌نام" className="block h-2 w-full accent-[var(--accent)]" value={Math.min(referral.completed_signups, referral.signup_goal)} max={referral.signup_goal} />
            </div>
            <button type="button" onClick={() => void copy(referral.code)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">
              <Copy size={16} aria-hidden /> کپی لینک دعوت
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
