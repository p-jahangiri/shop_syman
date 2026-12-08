import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from '@sayman/web-shared/lib/config/schema-runtime.ts';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { api } from '../../api/api';
import { ErrorBox } from '../../components/ui';
import { adminViewRevision } from '../../auth/admin-view-authority';
import { readDashboardOrders } from './admin-dashboard-data';
import { moneyLabel } from '../catalog/product-editor-model';
import type { Page } from '../../layout/admin-navigation';

const integer = z.string().regex(/^\d+$/);
const sales = z.object({
  items: z
    .array(
      z.object({
        productId: z.string(),
        name: z.string(),
        quantity: integer,
        revenueRial: integer,
      }),
    )
    .max(10),
});
const analytics = z.object({
  from: z.string(),
  through: z.string(),
  views: integer,
  searches: z.array(z.object({ query: z.string(), count: integer })).max(10),
});
const number = new Intl.NumberFormat('fa-IR');
const date = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Tehran',
});

export function ConnectedDashboardInsights({
  accountId,
  permissions,
  onNavigate,
}: {
  accountId: string;
  permissions: readonly string[];
  onNavigate: (page: Page) => void;
}) {
  const canSell = permissions.includes('sales.read');
  const canCatalog = permissions.includes('catalog.read');
  const [selected, setSelected] = useState<'sales' | 'search'>('sales');
  const tab =
    selected === 'sales' && !canSell
      ? 'search'
      : selected === 'search' && !canCatalog
        ? 'sales'
        : selected;
  const top = useQuery({
    queryKey: ['admin', 'dashboard-insights', accountId, adminViewRevision(), 'sales'],
    enabled: canSell,
    queryFn: async ({ signal }) => sales.parse(await api('/admin/catalog/top-sales', { signal })),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  const traffic = useQuery({
    queryKey: ['admin', 'dashboard-insights', accountId, adminViewRevision(), 'analytics'],
    enabled: canCatalog,
    queryFn: async ({ signal }) =>
      analytics.parse(await api('/admin/catalog/analytics', { signal })),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  const recent = useQuery({
    queryKey: ['admin', 'dashboard', accountId, adminViewRevision(), 'orders'],
    enabled: canSell,
    queryFn: ({ signal }) => readDashboardOrders(signal),
    staleTime: 60_000,
  });
  if (!canSell && !canCatalog) return null;
  return (
    <Stack spacing={2}>
      <section
        className="panel dashboard-analytics-section"
        aria-label="گزارش واقعی کالا و جست‌وجو"
      >
        <h2>کالا و جست‌وجو</h2>
        <Stack
          direction="row"
          spacing={1}
          sx={{ flexWrap: 'wrap', mb: 2 }}
          role="group"
          aria-label="گزارش‌ها"
        >
          {canSell && (
            <Button
              aria-pressed={tab === 'sales'}
              onClick={() => setSelected('sales')}
              variant={tab === 'sales' ? 'contained' : 'outlined'}
            >
              پرفروش‌ترین کالاها
            </Button>
          )}
          {canCatalog && (
            <Button
              aria-pressed={tab === 'search'}
              onClick={() => setSelected('search')}
              variant={tab === 'search' ? 'contained' : 'outlined'}
            >
              جست‌وجو و بازدید
            </Button>
          )}
        </Stack>
        {tab === 'sales' ? (
          <>
            <Typography variant="body2" color="text.secondary">
              فروش ناخالص کالا در سفارش‌های پرداخت‌شده، تأیید چکی یا تحویل‌شده؛ سفارش نمونه و لغوشده
              محاسبه نمی‌شود. مبلغ، درآمد خالص پس از مرجوعی نیست.
            </Typography>
            <ErrorBox error={top.error} />
            {top.isPending ? (
              <p role="status">در حال دریافت فروش…</p>
            ) : top.data?.items.length === 0 ? (
              <p>فروش واجد شرایطی ثبت نشده است.</p>
            ) : (
              top.data?.items.map((item) => (
                <div key={item.productId} className="dashboard-stat-row">
                  <strong>{item.name}</strong>
                  <span>
                    {number.format(BigInt(item.quantity))} عدد · {moneyLabel(item.revenueRial)}
                  </span>
                </div>
              ))
            )}
          </>
        ) : (
          <>
            <ErrorBox error={traffic.error} />
            {traffic.isPending ? (
              <p role="status">در حال دریافت گزارش…</p>
            ) : (
              traffic.data && (
                <>
                  <p>
                    {number.format(BigInt(traffic.data.views))} بازدید ثبت‌شدهٔ کالا در ۳۰ روز اخیر؛
                    هر کالا در هر نشست تب مرورگر یک بار شمرده می‌شود.
                  </p>
                  {traffic.data.searches.length === 0 ? (
                    <p>هنوز جست‌وجویی ثبت نشده است.</p>
                  ) : (
                    traffic.data.searches.map((row) => (
                      <div key={row.query} className="dashboard-stat-row">
                        <strong>{row.query}</strong>
                        <span>{number.format(BigInt(row.count))} جست‌وجوی ثبت‌شده</span>
                      </div>
                    ))
                  )}
                </>
              )
            )}
          </>
        )}
        {(tab === 'sales' ? top.isError : traffic.isError) && (
          <Button onClick={() => void (tab === 'sales' ? top.refetch() : traffic.refetch())}>
            تلاش دوباره
          </Button>
        )}
      </section>
      {canSell && (
        <section className="panel dashboard-activity-feed" aria-label="سفارش‌های اخیر">
          <h2>آخرین سفارش‌های ثبت‌شده · ۱۴ روز اخیر</h2>
          <ErrorBox error={recent.error} />
          {recent.isPending ? (
            <p role="status">در حال دریافت…</p>
          ) : recent.data?.items.length === 0 ? (
            <p>سفارشی در این بازه ثبت نشده است.</p>
          ) : (
            recent.data?.items.slice(0, 5).map((order) => (
              <Button
                key={order.id}
                fullWidth
                onClick={() => onNavigate('orders')}
                sx={{ justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}
              >
                <span>
                  {order.reference} · {moneyLabel(order.payableTotalRial)}
                </span>
                <time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time>
              </Button>
            ))
          )}
          {recent.data && !recent.data.complete && <p>فهرست محدود به صفحات دریافت‌شده است.</p>}
        </section>
      )}
    </Stack>
  );
}

export function ConnectedDashboardTraffic({ accountId }: { accountId: string }) {
  const query = useQuery({
    queryKey: ['admin', 'dashboard-insights', accountId, adminViewRevision(), 'analytics'],
    queryFn: async ({ signal }) =>
      analytics.parse(await api('/admin/catalog/analytics', { signal })),
    staleTime: 60_000,
  });
  return (
    <>
      <ErrorBox error={query.error} />
      {query.data ? (
        <>
          <strong>{number.format(BigInt(query.data.views))}</strong>
          <p>بازدید ثبت‌شدهٔ کالا در ۳۰ روز اخیر</p>
        </>
      ) : (
        <p role="status">{query.isError ? 'دریافت آمار ناموفق بود.' : 'در حال دریافت آمار…'}</p>
      )}
    </>
  );
}
