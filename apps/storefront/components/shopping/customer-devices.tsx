'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Headphones,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useCustomerSession } from '@/components/auth/auth-provider';
import { useI18n } from '@/components/navigation/locale-provider';
import Link from '@/components/navigation/localized-link';
import { Button } from '@/components/shared/ui';
import { listOrdersV2, readOrderV2 } from '@/lib/orders/order-v2-client';
import type { OrderDetailV2 } from '@sayman/web-shared/lib/orders/order-v2-contract.ts';
import './shopping.css';

export function CustomerDevices({ examples }: { examples: boolean }) {
  const auth = useCustomerSession();
  const { locale } = useI18n();
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  return (
    <section className="container shopping-hub devices-page">
      <header className="devices-header">
        <nav className="breadcrumbs" aria-label={text('مسیر صفحه', 'Breadcrumb')}>
          <Link href="/account">{text('حساب کاربری', 'My account')}</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{text('دستگاه‌های من', 'My devices')}</span>
        </nav>
        <div className="devices-header-card">
          <span className="devices-header-icon" aria-hidden="true">
            <Smartphone size={23} />
          </span>
          <div>
            <h1>{text('دستگاه‌های من', 'My devices')}</h1>
            <p>
              {text(
                'کالاهای فیزیکی تحویل‌شده، اطلاعات گارانتی ثبت‌شده هنگام خرید و دسترسی مستقیم به پشتیبانی.',
                'Delivered physical items, warranty details recorded at purchase and direct support access.',
              )}
            </p>
          </div>
          <Link href="/orders" className="button button-outline">
            <Package size={16} aria-hidden="true" />
            {text('همهٔ سفارش‌ها', 'All orders')}
          </Link>
        </div>
      </header>
      {auth.status === 'member' && auth.session ? (
        <DeliveredItems key={auth.session.user.id} />
      ) : auth.status === 'restoring' ? (
        <p role="status">{text('در حال بررسی حساب…', 'Checking your account…')}</p>
      ) : (
        <div className="card-panel devices-guest-card">
          <p>
            {text(
              'برای دیدن دستگاه‌های تحویل‌شده و اطلاعات گارانتی، وارد حساب خود شوید.',
              'Sign in to view your delivered devices and warranty details.',
            )}
          </p>
          <Button asChild>
            <Link href="/account?returnTo=/devices">
              {text('ورود به حساب', 'Sign in')}
            </Link>
          </Button>
        </div>
      )}
      {examples && (
        <section aria-labelledby="example-devices">
          <h2 id="example-devices">
            {text('دستگاه‌های نمونهٔ توسعه', 'Development sample devices')}
          </h2>
          <div className="shopping-device-list">
            <article className="card-panel device-card">
              <div className="device-card-head">
                <span className="device-card-icon" aria-hidden="true">
                  <Smartphone size={20} />
                </span>
                <div>
                  <h3>iPhone 14</h3>
                  <p>{text('نمونهٔ نمایشی · مشکی، ۲۵۶ گیگابایت', 'Example only · Black, 256 GB')}</p>
                </div>
              </div>
            </article>
            <article className="card-panel device-card">
              <div className="device-card-head">
                <span className="device-card-icon" aria-hidden="true">
                  <Package size={20} />
                </span>
                <div>
                  <h3>Galaxy S25</h3>
                  <p>
                    {text('نمونهٔ نمایشی · نقره‌ای، ۱۲۸ گیگابایت', 'Example only · Silver, 128 GB')}
                  </p>
                </div>
              </div>
            </article>
          </div>
        </section>
      )}
    </section>
  );
}

function DeliveredItems() {
  const { store, session } = useCustomerSession();
  const { locale, digits } = useI18n();
  const owner = session?.user.id;
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const [cursor, setCursor] = useState<string | null>(null);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ orders: OrderDetailV2[]; nextCursor: string | null }>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(true);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    const active = () => !controller.signal.aborted && store.snapshot().session?.user.id === owner;
    const signal = controller.signal;
    setBusy(true);
    setError(false);
    async function load() {
      const list = await listOrdersV2(store.fetch, cursor, signal);
      const delivered = list.items.filter((item) => item.state === 'Fulfilled');
      const orders: OrderDetailV2[] = [];
      for (let i = 0; i < delivered.length; i += 4) {
        orders.push(
          ...(await Promise.all(
            delivered.slice(i, i + 4).map((item) => readOrderV2(store.fetch, item.id, signal)),
          )),
        );
      }
      if (!active()) return;
      setResult((previous) => {
        const byId = new Map(
          (cursor ? (previous?.orders ?? []) : []).map((item) => [item.summary.id, item]),
        );
        for (const order of orders) {
          if (order.summary.state === 'Fulfilled') byId.set(order.summary.id, order);
        }
        return { orders: [...byId.values()], nextCursor: list.nextCursor };
      });
    }
    void load()
      .catch(() => {
        if (active()) setError(true);
      })
      .finally(() => {
        if (active()) setBusy(false);
      });
    return () => controller.abort();
  }, [owner, store, cursor, attempt]);
  const items = useMemo(
    () =>
      (result?.orders ?? []).flatMap((order) =>
        order.lines
          .filter((line) => !line.isDigital)
          .map((line) => ({ line, order: order.summary })),
      ),
    [result],
  );
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(({ line, order }) =>
      `${line.name} ${line.label} ${line.warranty ?? ''} ${order.reference}`
        .toLowerCase()
        .includes(q),
    );
  }, [items, query]);
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', {
      dateStyle: 'medium',
      timeZone: 'Asia/Tehran',
    }).format(new Date(value));
  return (
    <>
      {busy && !result && (
        <div
          className="shopping-device-list"
          role="status"
          aria-label={text('در حال دریافت دستگاه‌ها…', 'Loading devices…')}
        >
          <div className="skeleton skeleton-card device-skeleton" />
          <div className="skeleton skeleton-card device-skeleton" />
        </div>
      )}
      {error && (
        <div className="card-panel devices-error-card" role="alert">
          <p>{text('دریافت خریدها کامل نشد.', 'Could not load all purchases.')}</p>
          <Button type="button" variant="outline" onClick={() => retry((x) => x + 1)}>
            <RefreshCw size={15} aria-hidden="true" />
            {text('تلاش دوباره', 'Retry')}
          </Button>
        </div>
      )}
      {!busy && !error && !items.length && (
        <div className="empty-state card-panel devices-empty">
          <Smartphone size={44} aria-hidden="true" />
          <h2>{text('هنوز دستگاه تحویل‌شده‌ای ثبت نشده است', 'No delivered devices yet')}</h2>
          <p>
            {text(
              'پس از تحویل گرفتن کالاهای فیزیکی، اطلاعات دستگاه و گارانتی آن‌ها اینجا نمایش داده می‌شود.',
              'Once your physical orders are delivered, your devices and warranty details will appear here.',
            )}
          </p>
          <div className="shopping-links">
            <Button asChild>
              <Link href="/catalog">{text('مشاهدهٔ محصولات', 'Browse products')}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/orders">{text('پیگیری سفارش‌ها', 'Track orders')}</Link>
            </Button>
          </div>
        </div>
      )}
      {items.length > 0 && (
        <div className="devices-toolbar">
          <span className="devices-count-pill">
            {digits(items.length)} {text('دستگاه تحویل‌شده', 'delivered devices')}
          </span>
          {items.length >= 3 && (
            <div className="devices-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={text('جستجو بر اساس نام، گارانتی یا شماره سفارش…', 'Search by name, warranty or order…')}
                aria-label={text('جستجو در دستگاه‌های من', 'Search my devices')}
              />
              {query && (
                <button
                  type="button"
                  className="devices-search-clear"
                  aria-label={text('پاک کردن جستجو', 'Clear search')}
                  onClick={() => setQuery('')}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {items.length > 0 && filteredItems.length === 0 && (
        <div className="empty-state card-panel devices-empty">
          <Search size={36} aria-hidden="true" />
          <p>{text('دستگاهی با این عبارت پیدا نشد.', 'No matching devices found.')}</p>
          <Button type="button" variant="outline" onClick={() => setQuery('')}>
            {text('نمایش همهٔ دستگاه‌ها', 'Show all devices')}
          </Button>
        </div>
      )}
      {filteredItems.length > 0 && (
        <div className="shopping-device-list">
          {filteredItems.map(({ line, order }) => (
            <article className="card-panel device-card" key={order.id + ':' + line.lineId}>
              <div className="device-card-head">
                <span className="device-card-icon" aria-hidden="true">
                  <Smartphone size={20} />
                </span>
                <div className="device-card-title">
                  <h3>{line.name}</h3>
                  <p className="device-card-variant">
                    {line.label} · {digits(line.quantity)} {text('عدد', 'units')}
                  </p>
                </div>
              </div>
              <div className="device-card-meta">
                <span className="device-warranty-pill">
                  <ShieldCheck size={14} aria-hidden="true" />
                  {text('گارانتی:', 'Warranty:')}{' '}
                  <strong>{line.warranty || text('ثبت نشده', 'Unspecified')}</strong>
                </span>
                <span className="device-order-meta">
                  {text('سفارش', 'Order')} <bdi dir="ltr">{order.reference}</bdi> ·{' '}
                  <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
                </span>
              </div>
              <div className="shopping-links device-card-actions">
                <Link href={'/orders/' + order.id} className="button button-outline">
                  <Package size={15} aria-hidden="true" />
                  {text('جزئیات سفارش', 'Order details')}
                </Link>
                <Link
                  href={`/support/tickets?orderRef=${encodeURIComponent(order.reference)}`}
                  className="button button-outline"
                >
                  <Headphones size={15} aria-hidden="true" />
                  {text('پشتیبانی دستگاه', 'Device support')}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      {result?.nextCursor && (
        <div className="devices-load-more">
          <Button
            type="button"
            variant="outline"
            disabled={busy || error}
            onClick={() => setCursor(result.nextCursor)}
          >
            {busy ? text('در حال بررسی…', 'Loading…') : text('بررسی خریدهای قدیمی‌تر', 'Load older purchases')}
          </Button>
        </div>
      )}
    </>
  );
}
