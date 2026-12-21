'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Gift, Link2, Users } from 'lucide-react';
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

function ReferralCard({ referral }: { referral: Referral }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const { code, label, is_default, signup_goal, completed_signups } = referral;
  const hasGoal = signup_goal > 0;
  const progress = Math.min(Math.max(completed_signups, 0), signup_goal);

  async function copyLink() {
    const link = new URL('/login', window.location.origin);
    link.searchParams.set('ref', code);
    try {
      await navigator.clipboard.writeText(link.href);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <article className="min-w-0 overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-sm">
      <div className="p-5 sm:p-7">
        <h2 className="mb-4 text-sm font-bold text-[var(--text)]">
          {label ?? (is_default ? 'کد دعوت اصلی' : 'کد دعوت')}
        </h2>
        <div className="grid items-center gap-3 rounded-2xl border border-dashed border-emerald-300 bg-[var(--accent-soft)] p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-4">
          <code
            dir="ltr"
            className="block min-w-0 cursor-text select-all text-center font-mono text-2xl font-bold tracking-wider break-all text-[var(--text)] sm:text-start sm:text-3xl"
          >
            {code}
          </code>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--action)] px-4 py-2 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            {copyStatus === 'copied' ? <Check size={17} aria-hidden /> : <Link2 size={17} aria-hidden />}
            {copyStatus === 'copied' ? 'لینک کپی شد' : 'کپی لینک دعوت'}
          </button>
        </div>
        <p role="status" className={copyStatus === 'error' ? 'mt-3 text-xs text-[var(--error-text)]' : 'sr-only'}>
          {copyStatus === 'copied' && 'لینک دعوت کپی شد.'}
          {copyStatus === 'error' && 'کپی خودکار انجام نشد. می‌توانید کد دعوت را انتخاب و کپی کنید.'}
        </p>
      </div>
      <div className="border-t border-[var(--line)] bg-[var(--soft)] px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
          <p className="flex items-center gap-2 font-medium text-[var(--subtle)]">
            <Users size={16} className="text-[var(--accent-dark)]" aria-hidden />
            ثبت‌نام‌های تکمیل‌شده
          </p>
          <p className="text-[var(--subtle)]">
            <strong className="font-bold text-[var(--text)]">{number(completed_signups)}</strong>
            {hasGoal && <> از {number(signup_goal)}</>}
          </p>
        </div>
        {hasGoal && (
          <progress
            aria-label="پیشرفت هدف ثبت‌نام"
            className="mt-3 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-[var(--line)] [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-[var(--accent)] [&::-webkit-progress-bar]:bg-[var(--line)] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[var(--accent)]"
            value={progress}
            max={signup_goal}
          />
        )}
      </div>
    </article>
  );
}

export function Referrals() {
  const query = useQuery({
    queryKey: ['customer-referrals'],
    queryFn: ({ signal }) => api<{ referrals: Referral[] }>('/referrals', { signal }),
  });
  const referrals = query.data?.referrals;

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header className="relative isolate overflow-hidden rounded-3xl bg-[#102e2a] px-5 py-7 text-white sm:px-9 sm:py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,#176351,transparent_72%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-22 -left-15 -z-10 hidden size-80 rounded-full border border-emerald-100/15 shadow-[0_0_0_30px_#d1fae50b,0_0_0_60px_#d1fae509] sm:block"
        />
        <div className="mb-4 flex size-11 items-center justify-center rounded-xl border border-emerald-100/15 bg-emerald-100/10 text-emerald-200">
          <Gift size={21} aria-hidden />
        </div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">دعوت از دوستان</h1>
        <p className="mt-2 max-w-md text-sm leading-7 text-emerald-50/85">
          لینک دعوتتان را برای دوستانتان بفرستید و ثبت‌نام‌های تکمیل‌شده را همین‌جا ببینید.
        </p>
      </header>

      {query.isPending && (
        <div role="status" className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--subtle)] sm:p-7">
          <p>در حال بارگیری کدهای دعوت…</p>
          <div aria-hidden className="mt-4 h-16 rounded-2xl bg-[var(--soft)] motion-safe:animate-pulse" />
        </div>
      )}
      {query.isError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-100 bg-[var(--surface)] p-5">
          <p role="alert" className="text-[var(--error-text)]">{errorText(query.error)}</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="min-h-11 cursor-pointer rounded-xl bg-[var(--accent-soft)] px-4 font-bold text-[var(--accent-dark)] hover:bg-[var(--soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-default disabled:opacity-60"
          >
            تلاش دوباره
          </button>
        </div>
      )}
      {!query.isError && referrals?.length === 0 && (
        <p className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 text-[var(--subtle)]">
          کد دعوتی برای این حساب پیدا نشد.
        </p>
      )}
      {referrals && referrals.length > 0 && (
        <div className={referrals.length > 1 ? 'grid gap-4 lg:grid-cols-2' : undefined}>
          {referrals.map((referral) => <ReferralCard key={referral.id} referral={referral} />)}
        </div>
      )}
    </section>
  );
}
