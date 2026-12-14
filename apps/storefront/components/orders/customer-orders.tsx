'use client';
import { advanceRequestGeneration } from '@sayman/web-shared/lib/data/request-generation.ts';
import { CreditOrderInformation } from '../credit/credit-order-information';
import { CustomerReturns } from './customer-returns';
import { CustomerPaymentHistory } from './order-payments';
import { CustomerFulfillmentCard } from './order-parcels';
import { CustomerDigitalDeliveriesCard } from './order-digital-deliveries';
import { UsedConditionReport } from '@sayman/web-shared/components/catalog/used-condition';
import {
  hasPostpaidShipping,
  postpaidShippingAmountLabel,
  postpaidShippingNotice,
  hasUnitemizedTax,
  unitemizedTaxLabel,
  unitemizedTaxNotice,
} from '@sayman/web-shared/lib/checkout/checkout-shipping.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Headphones,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useCustomerSession } from '../auth/auth-provider';
import { useI18n, useStorefront } from '../navigation/locale-provider';
import Link, { useRouter } from '../navigation/localized-link';
import { useShop } from '../providers/shop-provider';
import { Button } from '../shared/ui';
import { printCustomerInvoice } from '@/lib/orders/customer-invoice';
import './customer-orders.css';
import {
  cancelOrderV2 as cancelOrder,
  listOrdersV2 as listOrders,
  readOrderV2 as readOrder,
} from '@/lib/orders/order-v2-client';
import {
  orderV2Expired as orderExpired,
  type OrderDetailV2 as OrderDetail,
  type OrderPageV2 as OrderPage,
} from '@sayman/web-shared/lib/orders/order-v2-contract.ts';
import { CartError } from '@/lib/checkout/cart-client';

const states = {
  AwaitingPayment: ['در انتظار پرداخت', 'Awaiting payment'],
  Paid: ['پرداخت‌شده', 'Paid'],
  Cancelled: ['لغوشده', 'Cancelled'],
  Expired: ['منقضی‌شده', 'Expired'],
  Fulfilled: ['تحویل‌شده', 'Fulfilled'],
  CreditApproved: ['تأیید مالی چکی', 'Credit financially approved'],
} as const;

const stateClass: Record<keyof typeof states, string> = {
  AwaitingPayment: 'is-awaiting',
  Paid: 'is-paid',
  CreditApproved: 'is-credit',
  Fulfilled: 'is-fulfilled',
  Cancelled: 'is-cancelled',
  Expired: 'is-expired',
};

const eventReasonLabels: Record<string, [string, string]> = {
  temporary_order_created: ['ثبت سفارش موقت و رزرو موجودی', 'Temporary order created & stock reserved'],
  temporary_order_v2_created: ['ثبت سفارش و رزرو موجودی', 'Order created & stock reserved'],
  unpaid_order_cancelled: ['لغو سفارش و آزادسازی موجودی', 'Order cancelled & stock released'],
  reservation_expired: ['پایان مهلت رزرو و انقضا', 'Reservation expired'],
  payment_verified: ['تأیید نهایی پرداخت', 'Payment verified'],
  order_fulfilled: ['تحویل و تکمیل سفارش', 'Order fulfilled'],
  credit_approved: ['تأیید مالی خرید چکی', 'Cheque credit approved'],
};
export function CustomerOrders({ id }: { id?: string }) {
  const auth = useCustomerSession();
  const { locale } = useI18n();
  const source = useStorefront().dataSource;
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  if (source !== 'api')
    return (
      <div className="container page-empty empty-state">
        <Package />
        <h1>{text('سفارش‌های من', 'My orders')}</h1>
        <p>
          {text(
            'سفارش‌ها فقط در نسخهٔ متصل به حساب و سرویس فروش در دسترس‌اند.',
            'Orders are available in the connected store with a verified account.',
          )}
        </p>
      </div>
    );
  if (auth.status !== 'member')
    return (
      <div className="container page-empty empty-state">
        <Package />
        <h1>{text('سفارش‌های من', 'My orders')}</h1>
        {auth.status === 'restoring' ? (
          <p role="status">{text('در حال بررسی نشست…', 'Checking your session…')}</p>
        ) : auth.status === 'unavailable' ? (
          <>
            <p role="alert">
              {text('ارتباط حساب بررسی نشد.', 'Your account connection could not be checked.')}
            </p>
            <Button onClick={() => void auth.store.restore().catch(() => {})}>
              {text('تلاش دوباره', 'Retry')}
            </Button>
          </>
        ) : (
          <>
            <p>{text('برای مشاهدهٔ سفارش‌های خود وارد شوید.', 'Sign in to view your orders.')}</p>
            <Button asChild>
              <Link href={`/account?returnTo=/orders${id ? `/${id}` : ''}`}>
                {text('ورود و ادامه', 'Sign in and continue')}
              </Link>
            </Button>
          </>
        )}
      </div>
    );
  return <OrdersView key={`${locale}:${auth.session!.user.id}:${id ?? 'list'}`} id={id} />;
}
function OrdersView({ id }: { id?: string }) {
  const auth = useCustomerSession();
  const { locale, toman, t, digits } = useI18n();
  const { site } = useStorefront();
  const shop = useShop();
  const router = useRouter();
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const [page, setPage] = useState<OrderPage | null>(null),
    [order, setOrder] = useState<OrderDetail | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [confirm, setConfirm] = useState(false),
    [now, setNow] = useState(0),
    [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paid' | 'done' | 'closed'>('all'),
    [queryRef, setQueryRef] = useState(''),
    [copiedRef, setCopiedRef] = useState(false),
    [reordering, setReordering] = useState(false);
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const status = (value: keyof typeof states) => states[value][locale === 'fa' ? 0 : 1];
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  const amount = (value: string | null) =>
    value === null ? text('تفکیک نشده', 'Not itemized') : toman(BigInt(value)) + ' ' + t('تومان');
  const issue = (e: unknown) =>
    e instanceof CartError && e.status === 404
      ? 'missing'
      : e instanceof CartError && e.status === 409
        ? 'conflict'
        : 'unavailable';
  useEffect(() => {
    const ticket = ++generation.current;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError('');
    setConfirm(false);
    const task = id
      ? readOrder(auth.store.fetch, id, abort.signal).then((v) => {
          if (ticket === generation.current) setOrder(v);
        })
      : listOrders(auth.store.fetch, null, abort.signal).then((v) => {
          if (ticket === generation.current) setPage(v);
        });
    void task
      .catch((e) => {
        if (ticket === generation.current && !abort.signal.aborted) setError(issue(e));
      })
      .finally(() => {
        if (ticket === generation.current && !abort.signal.aborted) setBusy(false);
      });
    return () => {
      advanceRequestGeneration(generation);
      abort.abort();
    };
  }, [id, auth.store, attempt]);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  async function more() {
    if (busy || !page?.nextCursor) return;
    const ticket = generation.current;
    setBusy(true);
    setError('');
    try {
      const next = await listOrders(auth.store.fetch, page.nextCursor, controller.current?.signal);
      if (ticket === generation.current)
        setPage((old) =>
          old
            ? {
                ...old,
                items: [
                  ...old.items,
                  ...next.items.filter((n) => !old.items.some((o) => o.id === n.id)),
                ],
                nextCursor: next.nextCursor,
              }
            : next,
        );
    } catch (e) {
      if (ticket === generation.current) setError(issue(e));
    } finally {
      if (ticket === generation.current) setBusy(false);
    }
  }
  async function cancel() {
    if (busy || !order || orderExpired(order, now || Date.now())) return;
    const ticket = generation.current;
    setBusy(true);
    setError('');
    try {
      const updated = await cancelOrder(
        auth.store.fetch,
        order.summary.id,
        order.summary.version,
        controller.current?.signal,
      );
      if (ticket === generation.current) {
        setOrder(updated);
        setConfirm(false);
      }
    } catch (e) {
      if (ticket === generation.current) {
        setConfirm(false);
        setError(issue(e));
      }
    } finally {
      if (ticket === generation.current) setBusy(false);
    }
  }
  const expired = order && orderExpired(order, now || Date.now());
  const effectiveState = (o: { state: keyof typeof states; expiresAt: string }): keyof typeof states =>
    o.state === 'AwaitingPayment' && Date.parse(o.expiresAt) <= (now || Date.now())
      ? 'Expired'
      : o.state;

  const filteredItems = useMemo(() => {
    const items = page?.items ?? [];
    const term = queryRef.trim().toLowerCase();
    return items.filter((o) => {
      const st = effectiveState(o);
      if (statusFilter === 'active' && st !== 'AwaitingPayment') return false;
      if (statusFilter === 'paid' && st !== 'Paid' && st !== 'CreditApproved') return false;
      if (statusFilter === 'done' && st !== 'Fulfilled') return false;
      if (statusFilter === 'closed' && st !== 'Cancelled' && st !== 'Expired') return false;
      if (term && !o.reference.toLowerCase().includes(term)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.items, statusFilter, queryRef, now]);

  function reorderItems() {
    if (!order || reordering) return;
    setReordering(true);
    const ordinary = order.lines.filter((l) => l.lineKind === 'ordinary');
    for (const line of ordinary) {
      shop.add(line.variantId, line.quantity);
    }
    setReordering(false);
    router.push('/cart');
  }
  return (
    <div className="container customer-orders">
      <div className="page-top">
        <div className="breadcrumbs">
          <Link href="/account">{text('حساب کاربری', 'Account')}</Link>
          <span>/</span>
          <Link href="/orders">{text('سفارش‌های من', 'My orders')}</Link>
        </div>
        <div className="page-title-row">
          <h1>
            {id
              ? (order?.summary.reference ?? text('جزئیات سفارش', 'Order details'))
              : text('سفارش‌های من', 'My orders')}
          </h1>
          <Button variant="outline" disabled={busy} onClick={() => setAttempt((n) => n + 1)}>
            <RefreshCw size={16} />
            {text('تازه‌سازی', 'Refresh')}
          </Button>
        </div>
      </div>
      {error && (
        <div className="notice" role="alert">
          <p>
            {error === 'missing'
              ? text(
                  'سفارش پیدا نشد یا متعلق به حساب شما نیست.',
                  'This order was not found in your account.',
                )
              : error === 'conflict'
                ? text(
                    'وضعیت سفارش تغییر کرده است. برای ادامه اطلاعات تازه را دریافت کنید.',
                    'The order changed. Refresh its details before continuing.',
                  )
                : text(
                    'پاسخ سرویس دریافت نشد. برای بررسی آخرین وضعیت دوباره تلاش کنید.',
                    'The service response was not received. Retry to check the latest status.',
                  )}
          </p>
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)} disabled={busy}>
            {text('دریافت اطلاعات تازه', 'Load current details')}
          </Button>
        </div>
      )}
      {busy && !page && !order && (
        <div
          className="skeleton skeleton-card"
          role="status"
          aria-label={text('دریافت سفارش‌ها', 'Loading orders')}
        />
      )}
      {!id && page && (
        <section className="card-panel">
          <p className="small-note">
            {text(
              'سفارش موقت به معنی پرداخت یا خرید قطعی نیست.',
              'A temporary order does not mean payment or a completed purchase.',
            )}
          </p>
          {page.items.length > 0 && (
            <div className="order-list-toolbar">
              <div className="order-filter-pills" role="group" aria-label={text('فیلتر وضعیت', 'Status filter')}>
                {(
                  [
                    ['all', text('همه', 'All')],
                    ['active', text('در انتظار پرداخت', 'Awaiting payment')],
                    ['paid', text('پرداخت / تأییدشده', 'Paid / Approved')],
                    ['done', text('تحویل‌شده', 'Fulfilled')],
                    ['closed', text('لغو / منقضی', 'Cancelled / Expired')],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`order-filter-pill ${statusFilter === key ? 'active' : ''}`}
                    onClick={() => setStatusFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="order-search-input"
                placeholder={text('جست‌وجو شماره سفارش (مثلاً SM-100)', 'Search reference (e.g. SM-100)')}
                value={queryRef}
                onChange={(e) => setQueryRef(e.target.value)}
              />
            </div>
          )}
          {filteredItems.length ? (
            <div className="customer-order-list">
              {filteredItems.map((o) => {
                const st = effectiveState(o);
                return (
                  <Link href={`/orders/${o.id}`} key={o.id} className="customer-order-row">
                    <strong dir="ltr">{o.reference}</strong>
                    <span className={`order-status-pill ${stateClass[st]}`}>{status(st)}</span>
                    <time dateTime={o.createdAt}>{date(o.createdAt)}</time>
                    <span>
                      {digits(o.itemCount)} {text('عدد', 'items')}
                    </span>
                    <strong>{amount(o.payableTotalRial)}</strong>
                  </Link>
                );
              })}
            </div>
          ) : page.items.length > 0 ? (
            <p className="small-note">
              {text('سفارشی با این فیلتر پیدا نشد.', 'No orders match this filter.')}
            </p>
          ) : (
            <div className="empty-state">
              <Package />
              <h2>{text('هنوز سفارشی ثبت نشده است', 'No orders yet')}</h2>
              <Link href="/catalog" className="text-link">
                {text('مشاهدهٔ کالاها', 'Browse products')}
              </Link>
            </div>
          )}
          {page.nextCursor && (
            <Button variant="outline" onClick={() => void more()} disabled={busy}>
              {busy
                ? text('در حال دریافت…', 'Loading…')
                : text('سفارش‌های بیشتر', 'Load more orders')}
            </Button>
          )}
        </section>
      )}
      {order && (
        <div className="checkout-layout">
          <div className="checkout-sections">
            <section className="card-panel">
              {(() => {
                const curState = expired ? 'Expired' : order.summary.state;
                const stepIndex =
                  curState === 'Fulfilled'
                    ? 4
                    : curState === 'Paid' || curState === 'CreditApproved'
                      ? 2
                      : curState === 'AwaitingPayment'
                        ? 1
                        : 0;
                const steps = [
                  text('ثبت سفارش', 'Placed'),
                  text('تأیید پرداخت', 'Payment'),
                  text('بسته‌بندی و ارسال', 'Fulfillment'),
                  text('تحویل به مشتری', 'Delivered'),
                ];
                return (
                  <>
                    <span className={`order-status-pill ${stateClass[curState]}`}>
                      {status(curState)}
                    </span>
                    <h2>{text('وضعیت و پیگیری سفارش', 'Order status & tracking')}</h2>
                    {stepIndex > 0 && (
                      <div className="order-progress-stepper" aria-label={text('مراحل سفارش', 'Order progress')}>
                        {steps.map((label, idx) => {
                          const pos = idx + 1;
                          const cls = pos < stepIndex ? 'done' : pos === stepIndex ? 'active' : '';
                          return (
                            <div className={`order-step-item ${cls}`} key={label}>
                              <span className="order-step-dot">
                                {pos < stepIndex ? <Check size={14} aria-hidden="true" /> : digits(pos)}
                              </span>
                              <span>{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
              <div className="order-quick-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    printCustomerInvoice(
                      order,
                      site.name || text('سایمان', 'Sayman'),
                      status(expired ? 'Expired' : order.summary.state),
                      locale,
                    )
                  }
                >
                  <Printer size={15} aria-hidden="true" />
                  {text('چاپ / دانلود فاکتور', 'Print / PDF invoice')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(order.summary.reference);
                    setCopiedRef(true);
                    setTimeout(() => setCopiedRef(false), 1800);
                  }}
                >
                  {copiedRef ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {copiedRef
                    ? text('کپی شد', 'Copied')
                    : text('کپی شماره سفارش', 'Copy reference')}
                </Button>
                {order.lines.some((l) => l.lineKind === 'ordinary') && (
                  <Button type="button" variant="outline" disabled={reordering} onClick={reorderItems}>
                    <RotateCcw size={15} aria-hidden="true" />
                    {text('سفارش مجدد', 'Buy again')}
                  </Button>
                )}
                <Button variant="outline" asChild>
                  <Link href={`/support/tickets?orderRef=${encodeURIComponent(order.summary.reference)}`}>
                    <Headphones size={15} aria-hidden="true" />
                    {text('پشتیبانی این سفارش', 'Order support')}
                  </Link>
                </Button>
              </div>
              {order.summary.state === 'AwaitingPayment' || expired ? (
                <div className="notice">
                  <p>
                    {expired
                      ? text(
                          'مهلت سفارش تمام شده است؛ این سفارش قابل پرداخت نیست. آزادسازی رزرو در سرور انجام می‌شود.',
                          'This order has expired and cannot be paid. The server releases its stock reservation.',
                        )
                      : text(
                          'تأیید نهایی پرداخت این سفارش هنوز ثبت نشده است. شروع پرداخت در این نسخه در دسترس نیست.',
                          'This order does not have a final payment confirmation yet. Starting a payment is currently unavailable.',
                        )}
                  </p>
                  <p>
                    {text('پایان رزرو', 'Reservation deadline')}:{' '}
                    <time dateTime={order.summary.expiresAt}>{date(order.summary.expiresAt)}</time>
                  </p>
                </div>
              ) : (
                <p>
                  {text(
                    'آخرین وضعیت ثبت‌شده در سرور در بالا نمایش داده می‌شود.',
                    'The latest recorded server status is shown above.',
                  )}
                </p>
              )}
              <p className="small-note">
                {text('تاریخ ثبت', 'Created')}: {date(order.summary.createdAt)} · {order.methodName}
              </p>
              {order.summary.state === 'AwaitingPayment' && !expired && (
                <p className="notice" role="status">
                  {(() => {
                    const leftSec = Math.max(
                      0,
                      Math.floor((Date.parse(order.summary.expiresAt) - (now || Date.now())) / 1000),
                    );
                    const mins = Math.floor(leftSec / 60);
                    const secs = leftSec % 60;
                    return `${text('زمان باقی‌مانده تا انقضای رزرو موجودی:', 'Time left before stock hold expires:')} ${digits(String(mins).padStart(2, '0'))}:${digits(String(secs).padStart(2, '0'))}`;
                  })()}
                </p>
              )}
              {order.canCancel &&
                !expired &&
                (!confirm ? (
                  <Button
                    variant="outline"
                    disabled={busy || !!error}
                    onClick={() => setConfirm(true)}
                  >
                    {text('لغو سفارش موقت', 'Cancel temporary order')}
                  </Button>
                ) : (
                  <div className="notice">
                    <p>
                      {text(
                        'با لغو سفارش، رزرو موجودی آزاد می‌شود. لغو را تأیید می‌کنید؟',
                        'Cancelling releases the stock reservation. Confirm cancellation?',
                      )}
                    </p>
                    {order.paymentAvailability === 'credit_settlement_pending' && (
                      <p>
                        {text(
                          'مجوز خرید این سفارش با لغو دوباره قابل استفاده نمی‌شود.',
                          'Cancelling does not make this order’s purchase scope reusable.',
                        )}
                      </p>
                    )}
                    {order.originalSnapshotVersion === 2 && (
                      <p>
                        {text(
                          'پیشنهادهای پذیرفته‌شده پس از لغو دوباره فعال نمی‌شوند؛ خرید دوباره به پیشنهاد تازه نیاز دارد.',
                          'Accepted offers are not reactivated after cancellation. A new purchase requires a new offer.',
                        )}
                      </p>
                    )}
                    <div className="order-action-row">
                      <Button disabled={busy} onClick={() => void cancel()}>
                        {busy
                          ? text('در حال لغو…', 'Cancelling…')
                          : text('بله، لغو شود', 'Yes, cancel order')}
                      </Button>
                      <Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>
                        {text('انصراف', 'Keep order')}
                      </Button>
                    </div>
                  </div>
                ))}
              {order.events.length > 0 && (
                <details className="order-timeline-details">
                  <summary>
                    {text('تاریخچهٔ رویدادهای سفارش', 'Order activity timeline')} (
                    {digits(order.events.length)})
                  </summary>
                  <ol className="order-timeline-list">
                    {order.events.map((ev, idx) => {
                      const label = eventReasonLabels[ev.reason]
                        ? eventReasonLabels[ev.reason][locale === 'fa' ? 0 : 1]
                        : status(ev.state);
                      return (
                        <li key={`${ev.at}:${idx}`}>
                          <span>{label}</span>
                          <time dateTime={ev.at}>{date(ev.at)}</time>
                        </li>
                      );
                    })}
                  </ol>
                </details>
              )}
            </section>
            <section className="card-panel">
              <h2>{text('اقلام ثبت‌شده', 'Order items')}</h2>
              {order.lines.map((l) => (
                <div className="customer-order-item" key={l.lineId}>
                  <div>
                    <h3>{l.name}</h3>
                    <p>
                      {l.label} · {text('تعداد', 'Quantity')}: {digits(l.quantity)}
                    </p>
                    <small>{l.warranty}</small>
                    <UsedConditionReport condition={l.usedCondition} locale={locale} historical />
                    <code dir="ltr">{l.sku}</code>
                    {l.accepted && (
                      <details>
                        <summary>
                          {text('شرایط توافقی پذیرفته‌شده', 'Accepted agreed terms')} ·{' '}
                          {text('ویرایش ', 'Revision ')}
                          {digits(l.accepted.revision)}
                        </summary>
                        <p className="preserve-lines">
                          {locale === 'fa' ? l.accepted.termsFa : l.accepted.termsEn}
                        </p>
                        {l.accepted.containsDemo && (
                          <small>{text('دادهٔ نمونهٔ توسعه', 'Development sample data')}</small>
                        )}
                      </details>
                    )}
                  </div>
                  <strong>{amount(l.lineTotalRial)}</strong>
                </div>
              ))}
            </section>
            {['credit_settlement_pending', 'credit_manual_authorization'].includes(
              order.paymentAvailability,
            ) && (
              <CreditOrderInformation
                key={`credit:${order.summary.id}:${order.summary.version}`}
                orderId={order.summary.id}
              />
            )}
            <CustomerReturns key={`returns:${order.summary.id}`} orderId={order.summary.id} />
            <CustomerPaymentHistory
              key={`payments:${order.summary.id}:${order.summary.version}`}
              orderId={order.summary.id}
            />{' '}
            {order.lines.some((l) => l.isDigital) && (
              <CustomerDigitalDeliveriesCard
                key={`digital:${order.summary.id}:${order.summary.version}`}
                orderId={order.summary.id}
              />
            )}
            {order.shippingRequired && (
              <CustomerFulfillmentCard
                key={`${order.summary.id}:${order.summary.version}`}
                orderId={order.summary.id}
              />
            )}
            <section className="card-panel">
              <h2>{text('اطلاعات تماس و تحویل', 'Contact and delivery')}</h2>
              <p>
                {order.contactName} · <bdi>{order.contactPhone}</bdi>
              </p>
              {order.delivery ? (
                <>
                  <p>
                    {order.delivery.province}، {order.delivery.city}
                  </p>
                  <p className="preserve-lines">{order.delivery.address}</p>
                  <p>
                    {text('کد پستی', 'Postal code')}: <bdi>{order.delivery.postalCode}</bdi>
                  </p>
                  <p>{order.shippingName}</p>
                </>
              ) : (
                <p>
                  {text(
                    'فقط کالای دیجیتال؛ ارسال فیزیکی ندارد.',
                    'Digital goods only; no physical delivery.',
                  )}
                </p>
              )}
              {order.note && <p className="preserve-lines">{order.note}</p>}
            </section>
          </div>
          <aside className="card-panel order-summary">
            <h2>{text('مبالغ ثبت‌شده', 'Recorded amounts')}</h2>
            {[
              { label: text('جمع کالاها', 'Items'), value: amount(order.itemsSubtotalRial) },
              {
                label: text('کالاها با افزوده', 'Goods total'),
                value: amount(order.goodsTotalRial),
              },
              {
                label: text('ارسال', 'Shipping'),
                value: hasPostpaidShipping(order)
                  ? postpaidShippingAmountLabel(locale)
                  : amount(order.shippingRial),
              },
              {
                label: order.taxIncluded
                  ? text('مالیات داخل قیمت', 'Included tax')
                  : text('مالیات', 'Tax'),
                value: hasUnitemizedTax(order) ? unitemizedTaxLabel(locale) : amount(order.taxRial),
              },
              ...(order.couponCode && order.couponDiscountRial && BigInt(order.couponDiscountRial) > 0n
                ? [
                    {
                      label: text(
                        `کد تخفیف (${order.couponCode})`,
                        `Discount (${order.couponCode})`,
                      ),
                      value: `− ${amount(order.couponDiscountRial)}`,
                    },
                  ]
                : []),
              {
                label: hasPostpaidShipping(order)
                  ? text('مبلغ سفارش نزد فروشگاه', 'Store order total')
                  : text('مبلغ نهایی', 'Total'),
                value: amount(order.payableTotalRial),
              },
            ].map(({ label, value }) => (
              <div className="info-row" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
            {hasPostpaidShipping(order) && (
              <p className="notice">{postpaidShippingNotice(locale)}</p>
            )}
            {hasUnitemizedTax(order) && <p className="small-note">{unitemizedTaxNotice(locale)}</p>}
            <p className="small-note">
              {text(
                'این مبالغ، snapshot ثبت سفارش‌اند؛ وضعیت پرداخت از وضعیت خود سفارش خوانده می‌شود.',
                'These amounts are the order snapshot; payment status is shown in the order status.',
              )}
            </p>
            <Link className="text-link" href="/orders">
              {text('همهٔ سفارش‌ها', 'All orders')}
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
