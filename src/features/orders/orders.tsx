'use client';
import { Select, SelectOption } from '@/components/select';
import { ui } from '@/lib/ui-styles';

import { useTradingLive } from '@/lib/use-trading-live';
import { useApp } from '@/providers/app-provider';
import { api, errorText } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useOrders, useResource } from '@/lib/use-data';
import { Panel, PageHeading, State } from '@/components/ui';
import { OrderTable } from './order-table';
import type { Order } from '@/lib/types';
export function Orders() {
  useTradingLive('USDT_IRT');
  const { demo, notify } = useApp();
  const client = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const [scope, setScope] = useState('open');
  const [side, setSide] = useState('all');
  const [venue, setVenue] = useState('exchange');
  const normal = useOrders();
  const auctions = useResource<{ orders: Order[] }>('auction-orders', '/auction/orders?scope=all', {
    orders: [],
  });
  const query = venue === 'exchange' ? normal : auctions;
  const orders =
    query.data?.orders.filter(
      (o) =>
        (scope === 'open'
          ? ['open', 'partial'].includes(o.status)
          : !['open', 'partial'].includes(o.status)) &&
        (side === 'all' || side === o.side),
    ) ?? [];
  return (
    <>
      <PageHeading
        title="سفارش‌های من"
        description="سفارش‌های باز و تاریخچهٔ معاملات خود را مدیریت کنید."
      />
      {venue === 'auction' && scope === 'open' && orders.length > 0 && (
        <button
          data-ui="button secondary"
          disabled={cancelling}
          onClick={async () => {
            if (!window.confirm('همهٔ آگهی‌های باز شما حذف و موجودی مسدودشده آزاد شود؟')) return;
            setCancelling(true);
            try {
              if (demo)
                client.setQueryData<{ orders: Order[] }>(['auction-orders'], (old) => ({
                  orders: (old?.orders ?? []).map((o) =>
                    ['open', 'partial'].includes(o.status) ? { ...o, status: 'cancelled' } : o,
                  ),
                }));
              else {
                await api('/auction/orders/cancel-all', { method: 'POST', body: {} });
                await client.invalidateQueries();
              }
              notify('آگهی‌های باز حذف شدند.');
            } catch (e) {
              notify(errorText(e), true);
            } finally {
              setCancelling(false);
            }
          }}
        >
          حذف همهٔ آگهی‌های باز
        </button>
      )}
      <Panel>
        <div
          data-ui="table-toolbar"
          className="flex items-center justify-between [gap:16px] [padding-top:10px] [padding-right:20px] [padding-bottom:10px] [padding-left:20px] [border-bottom-width:1px] [border-bottom-style:solid] [border-bottom-color:var(--line)] [min-height:68px] flex-wrap [@media(width<=640px)]:[gap:14px] [@media(width<=640px)]:[padding-top:6px] [@media(width<=640px)]:[padding-right:16px] [@media(width<=640px)]:[padding-bottom:12px] [@media(width<=640px)]:[padding-left:16px]"
        >
          <div
            data-ui="tabs"
            className="flex [gap:23px] items-center [align-self:stretch] [@media(width<=640px)]:[gap:20px] [@media(width<=640px)]:[max-width:100%] [@media(width<=640px)]:[overflow-x:auto] [&_>_button]:flex [&_>_button]:items-center [&_>_button]:justify-center [&_>_button]:[gap:6px] [&_>_button]:[border-bottom-width:2px] [&_>_button]:[border-bottom-style:solid] [&_>_button]:[border-bottom-color:transparent] [&_>_button]:[padding-top:12px] [&_>_button]:[padding-right:0] [&_>_button]:[padding-bottom:12px] [&_>_button]:[padding-left:0] [&_>_button]:[font-size:var(--text-sm)] [&_>_button]:[color:var(--muted)] [&_>_button]:whitespace-nowrap [&_>_button[data-ui~='active']]:[color:var(--accent)] [&_>_button[data-ui~='active']]:[border-bottom-color:var(--accent)] [&_>_button[data-ui~='active']]:font-semibold [@media(width<=640px)]:[&_>_button]:[padding-top:13px] [@media(width<=640px)]:[&_>_button]:[padding-bottom:13px]"
          >
            <button {...ui(scope === 'open' ? 'active' : '')} onClick={() => setScope('open')}>
              سفارش‌های باز
            </button>
            <button
              {...ui(scope === 'history' ? 'active' : '')}
              onClick={() => setScope('history')}
            >
              تاریخچهٔ سفارش‌ها
            </button>
          </div>
          <div
            data-ui="table-filters"
            className="flex [gap:12px] items-center [@media(width<=640px)]:[gap:8px] [@media(width<=640px)]:[width:100%] [@media(width<=640px)]:justify-between [@media(width<=640px)]:flex-wrap [&_select]:[font-size:var(--text-sm)] [&_select]:[border-top-color:var(--line)] [&_select]:[border-right-color:var(--line)] [&_select]:[border-bottom-color:var(--line)] [&_select]:[border-left-color:var(--line)] [&_select]:[background:var(--surface)] [&_select]:[padding-top:7px] [&_select]:[padding-right:9px] [&_select]:[padding-bottom:7px] [&_select]:[padding-left:9px] [&_[data-ui~='checkbox-label']]:[color:var(--muted)] [@media(width<=640px)]:[&_[data-ui~='search-field']]:[flex:1] [@media(width<=640px)]:[&_[data-ui~='search-field']]:min-w-0 [@media(width<=640px)]:[&_[data-ui~='checkbox-label']]:[font-size:var(--text-xs)] [@media(width<=640px)]:[&_[data-ui~='checkbox-label']]:whitespace-nowrap"
          >
            <Select aria-label="نوع بازار" value={venue} onValueChange={(value) => setVenue(value)}>
              <SelectOption value="exchange">بازار معاملاتی</SelectOption>
              <SelectOption value="auction">مزایده</SelectOption>
            </Select>
            <Select aria-label="نوع سفارش" value={side} onValueChange={(value) => setSide(value)}>
              <SelectOption value="all">خرید و فروش</SelectOption>
              <SelectOption value="buy">خرید</SelectOption>
              <SelectOption value="sell">فروش</SelectOption>
            </Select>
          </div>
        </div>
        <State
          loading={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
          empty={!orders.length}
        >
          <OrderTable orders={orders} auction={venue === 'auction'} />
        </State>
      </Panel>
    </>
  );
}
