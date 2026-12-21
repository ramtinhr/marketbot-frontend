'use client';

import { useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeftRight, ChartCandlestick, ChartNoAxesCombined, ChevronDown } from 'lucide-react';
import { NavigationLink } from './navigation-link';
import { ui } from '@/lib/ui-styles';

export function TradingNavigation({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = pathname.startsWith('/trade/');
  const pro = searchParams.get('mode') === 'pro';
  const [expanded, setExpanded] = useState(active);
  const tradePath = active ? pathname : '/trade/USDT_IRT';

  return (
    <>
      <button
        type="button"
        {...ui(`nav-link ${active ? 'active' : ''}`)}
        className={`${ui(`nav-link ${active ? 'active' : ''}`).className} w-full text-start`}
        aria-expanded={expanded}
        aria-controls="trading-submenu"
        onClick={() => setExpanded(!expanded)}
      >
        <ArrowLeftRight size={19} aria-hidden="true" className="shrink-0" />
        <span>معامله</span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`ms-auto shrink-0 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      <ul
        id="trading-submenu"
        hidden={!expanded}
        className="ms-4 list-none border-s border-[var(--line)] ps-1"
      >
        {[false, true].map((value) => {
          const selected = active && pro === value;
          const Icon = value ? ChartCandlestick : ChartNoAxesCombined;
          return (
            <li key={String(value)}>
              <NavigationLink
                href={`${tradePath}${value ? '?mode=pro' : ''}`}
                {...ui(`nav-link ${selected ? 'active' : ''}`)}
                aria-current={selected ? 'page' : undefined}
                onClick={onNavigate}
              >
                <Icon size={17} aria-hidden="true" className="shrink-0" />
                <span>{value ? 'حرفه‌ای' : 'عادی'}</span>
              </NavigationLink>
            </li>
          );
        })}
      </ul>
    </>
  );
}
