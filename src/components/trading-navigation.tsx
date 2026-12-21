'use client';

import { useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';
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
        data-trading-trigger=""
        aria-expanded={expanded}
        aria-controls="trading-submenu"
        onClick={() => setExpanded(!expanded)}
      >
        <ArrowLeftRight size={19} aria-hidden="true" className="shrink-0" />
        <span>معامله</span>
        <span data-ui="trading-chevron" className="ms-auto inline-flex shrink-0">
          <ChevronDown size={14} aria-hidden="true" className={expanded ? 'rotate-180' : ''} />
        </span>
      </button>
      <ul id="trading-submenu" hidden={!expanded} data-ui="trading-submenu">
        {[false, true].map((value) => {
          const selected = active && pro === value;
          return (
            <li key={String(value)}>
              <NavigationLink
                href={`${tradePath}${value ? '?mode=pro' : ''}`}
                data-ui="trading-submenu-link"
                aria-current={selected ? 'page' : undefined}
                onClick={onNavigate}
              >
                <span data-ui="trading-submenu-dot" aria-hidden="true" />
                <span>{value ? 'حرفه‌ای' : 'عادی'}</span>
              </NavigationLink>
            </li>
          );
        })}
      </ul>
    </>
  );
}
