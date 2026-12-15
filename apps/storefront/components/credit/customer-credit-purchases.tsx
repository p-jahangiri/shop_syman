'use client';
import { advanceRequestGeneration } from '@sayman/web-shared/lib/data/request-generation.ts';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronLeft, CreditCard, FileText, History, RefreshCw } from 'lucide-react';
import { useCustomerSession } from '../auth/auth-provider';
import { useI18n, useStorefront } from '../navigation/locale-provider';
import Link from '../navigation/localized-link';
import { Button } from '../shared/ui';
import {
  creditQuoteHistorySchema,
  type CreditQuoteHistory,
} from '@sayman/web-shared/lib/credit/credit-order-contract.ts';
import {
  creditCheckoutQuoteSchema,
  type CreditCheckoutQuote,
} from '@sayman/web-shared/lib/credit/credit-checkout-quote-contract.ts';
import { customerCreditOrderJournal } from '@sayman/web-shared/lib/credit/credit-order-journal.ts';
import { CreditCheckoutQuoteSnapshot } from './credit-checkout-quote-panel';
import { CreditOrderForm } from './credit-order-form';
import { formatToman } from '@sayman/web-shared/lib/shared/money.ts';
import { useShop } from '../providers/shop-context';
export function CustomerCreditPurchases() {
  const auth = useCustomerSession(),
    { locale } = useI18n(),
    { dataSource } = useStorefront(),
    text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  return (
    <div className="container support-tickets-page credit-hub-page">
      <header className="credit-hub-header">
        <nav className="breadcrumbs" aria-label={text('مسیر صفحه', 'Breadcrumb')}>
          <Link href="/account">{text('حساب کاربری', 'My account')}</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <Link href="/credit">{text('پرونده‌های خرید چکی', 'Cheque applications')}</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{text('محاسبات و سفارش‌های چکی', 'Calculations & orders')}</span>
        </nav>
        <div className="credit-hub-header-card">
          <span className="credit-hub-header-icon" aria-hidden="true">
            <History size={23} />
          </span>
          <div>
            <h1>{text('محاسبات و سفارش‌های چکی من', 'My cheque calculations and orders')}</h1>
            <p>
              {text(
                'محاسبات ثبت‌شده از حساب شما خوانده می‌شوند. شرایط موجودی و اعتبار هنگام ثبت سفارش دوباره بررسی می‌شود.',
                'Recorded calculations are loaded from your account. Stock and eligibility are re-checked when placing an order.',
              )}
            </p>
          </div>
          <Link href="/credit" className="button button-outline">
            <CreditCard size={16} aria-hidden="true" />
            {text('پرونده‌های خرید چکی', 'Cheque applications')}
          </Link>
        </div>
      </header>
      {dataSource !== 'api' ? (
        <div className="card-panel credit-hub-guest">
          <p>
            {text(
              'تاریخچهٔ خصوصی در پیش‌نمایش در دسترس نیست.',
              'Private history is unavailable in preview.',
            )}
          </p>
        </div>
      ) : auth.status === 'member' && auth.session ? (
        <CreditPurchaseHistory key={auth.session.user.id} owner={auth.session.user.id} />
      ) : auth.status === 'restoring' ? (
        <p role="status">{text('در حال بررسی حساب…', 'Checking your account…')}</p>
      ) : (
        <section className="card-panel credit-hub-guest">
          <p>
            {text('برای مشاهدهٔ تاریخچهٔ خصوصی وارد شوید.', 'Sign in to view private history.')}
          </p>
          <div className="credit-hub-guest-actions">
            {auth.status === 'unavailable' && (
              <Button type="button" variant="outline" onClick={() => void auth.store.restore()}>
                {text('بررسی دوبارهٔ حساب', 'Recheck account')}
              </Button>
            )}
            <Button asChild>
              <Link href="/account?returnTo=/credit/purchases">{text('ورود به حساب', 'Sign in')}</Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
function CreditPurchaseHistory({ owner }: { owner: string }) {
  const auth = useCustomerSession(),
    shop = useShop(),
    { purchaseMethods } = useStorefront(),
    { locale } = useI18n(),
    text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const entry = useSyncExternalStore(
      customerCreditOrderJournal.subscribe,
      () => customerCreditOrderJournal.snapshot(owner),
      () => null,
    ),
    unresolved = entry?.state === 'pending' || entry?.state === 'unknown';
  const [page, setPage] = useState<CreditQuoteHistory | null>(null),
    [selected, setSelected] = useState<CreditQuoteHistory['items'][number] | null>(null),
    [quote, setQuote] = useState<CreditCheckoutQuote | null>(null),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [quoteBusy, setQuoteBusy] = useState(false),
    [quoteFailed, setQuoteFailed] = useState(false),
    [refresh, setRefresh] = useState(0),
    [now, setNow] = useState(0),
    [filter, setFilter] = useState<'all' | 'ordered' | 'historical'>('all');
  const generation = useRef(0),
    detailGeneration = useRef(0),
    abort = useRef<AbortController | null>(null);
  const recovery = useRef(false);
  if (!entry) recovery.current = false;
  if (
    entry &&
    (entry.state === 'unknown' ||
      entry.state === 'done' ||
      entry.command.body.creditQuoteId !== selected?.id)
  )
    recovery.current = true;
  const transport = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const response = await auth.store.fetch(path, init),
        raw = await response.json().catch(() => null),
        current = auth.store.snapshot();
      if (current.status !== 'member' || current.session?.user.id !== owner)
        throw Error('Account changed');
      if (!response.ok) throw Error('Private history unavailable');
      return raw;
    },
    [auth.store, owner],
  );
  const load = useCallback(
    async (
      cursor: string | null,
      replace: boolean,
      ticket: number,
      previous: CreditQuoteHistory['items'] = [],
    ) => {
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setBusy(true);
      setFailed(false);
      try {
        const value = creditQuoteHistorySchema.parse(
          await transport('/api/credit-orders/quotes' + (cursor ? '?cursor=' + cursor : ''), {
            signal: controller.signal,
          }),
        );
        if (ticket !== generation.current || controller.signal.aborted) return;
        const items = replace ? value.items : [...previous, ...value.items];
        if (new Set(items.map((x) => x.id)).size !== items.length)
          throw Error('Duplicate calculation');
        setPage({ ...value, items });
      } catch {
        if (ticket === generation.current && !controller.signal.aborted) setFailed(true);
      } finally {
        if (ticket === generation.current && !controller.signal.aborted) setBusy(false);
      }
    },
    [transport],
  );
  useEffect(() => {
    const ticket = ++generation.current;
    setPage(null);
    void load(null, true, ticket);
    return () => {
      advanceRequestGeneration(generation);
      abort.current?.abort();
    };
  }, [owner, refresh, load]);
  useEffect(() => {
    const ticket = ++detailGeneration.current,
      controller = new AbortController();
    setQuote(null);
    setQuoteFailed(false);
    setQuoteBusy(!!selected);
    if (selected)
      void transport('/api/cart/' + selected.locale + '/v2/credit-quotes/' + selected.id, {
        signal: controller.signal,
      })
        .then((raw) => {
          const value = creditCheckoutQuoteSchema.parse(raw);
          if (
            value.id !== selected.id ||
            value.locale !== selected.locale ||
            value.fingerprint !== selected.fingerprint
          )
            throw Error('Wrong calculation');
          if (ticket === detailGeneration.current && !controller.signal.aborted) setQuote(value);
        })
        .catch(() => {
          if (ticket === detailGeneration.current && !controller.signal.aborted)
            setQuoteFailed(true);
        })
        .finally(() => {
          if (ticket === detailGeneration.current && !controller.signal.aborted)
            setQuoteBusy(false);
        });
    return () => {
      advanceRequestGeneration(detailGeneration);
      controller.abort();
    };
  }, [owner, selected, transport]);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Tehran',
    }).format(new Date(value));
  const methodId = (quote?.ordinaryQuote ?? quote?.acceptedQuote)?.selectedMethod?.id;
  const methodEnabled = purchaseMethods.some(
    (method) => method.kind === 'cheque' && method.id === methodId && method.enabled,
  );
  const visibleItems = (page?.items ?? []).filter((item) =>
    filter === 'all' ? true : filter === 'ordered' ? Boolean(item.orderId) : !item.orderId,
  );
  return (
    <>
      {entry && recovery.current && (
        <section className="card-panel">
          <CreditOrderForm quote={null} recoveryOnly onCreated={shop.retry} />
        </section>
      )}
      <div className="credit-quote-history-grid">
        <section className="card-panel credit-history-panel">
          <div className="credit-quote-actions">
            <h2>{text('تاریخچهٔ محاسبات', 'Calculation history')}</h2>
            <button
              type="button"
              className="credit-history-btn"
              disabled={busy || unresolved}
              onClick={() => setRefresh((n) => n + 1)}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {text('تازه‌سازی', 'Refresh')}
            </button>
          </div>
          {page && page.items.length > 0 && (
            <div className="credit-history-filters" role="group" aria-label={text('فیلتر تاریخچه', 'Filter history')}>
              {(
                [
                  ['all', text('همه', 'All')],
                  ['ordered', text('متصل به سفارش', 'Linked to order')],
                  ['historical', text('محاسبات تاریخی', 'Historical')],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="credit-history-chip"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {busy && !page && <p role="status">{text('در حال دریافت…', 'Loading…')}</p>}
          {failed && (
            <p role="alert" className="field-error">
              {text(
                'تاریخچه خوانده نشد؛ دوباره دریافت کنید.',
                'History could not be loaded. Refresh and retry.',
              )}
            </p>
          )}
          {page?.items.length === 0 && (
            <div className="credit-history-empty">
              <FileText size={28} aria-hidden="true" />
              <p>
                {text('محاسبهٔ چکی ثبت‌شده‌ای ندارید.', 'You have no recorded cheque calculations.')}
              </p>
              <Link href="/credit" className="text-link">
                {text('مشاهدهٔ پرونده‌های خرید چکی', 'View cheque applications')}
              </Link>
            </div>
          )}
          {page && page.items.length > 0 && visibleItems.length === 0 && (
            <p className="small-note">
              {text('موردی با این فیلتر پیدا نشد.', 'No calculations match this filter.')}
            </p>
          )}
          <ul className="credit-quote-history-list">
            {visibleItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={unresolved}
                  aria-current={selected?.id === item.id ? 'page' : undefined}
                  onClick={() => setSelected({ ...item })}
                >
                  <div className="credit-quote-item-head">
                    <strong lang={item.locale} dir={item.locale === 'fa' ? 'rtl' : 'ltr'}>
                      {item.planName}
                    </strong>
                    <span className="credit-quote-status-pill" data-linked={Boolean(item.orderId) || undefined}>
                      {item.orderId
                        ? text('متصل به سفارش', 'Ordered')
                        : text('محاسبهٔ تاریخی', 'Historical')}
                    </span>
                  </div>
                  <span>
                    {date(item.createdAt)} ·{' '}
                    {item.payableTotalRial === null
                      ? text('مبلغ نهایی تعیین نشده', 'Final total unavailable')
                      : formatToman(item.payableTotalRial, locale) + ' ' + text('تومان', 'toman')}
                  </span>
                </button>
                {item.orderId && (
                  <Link href={'/orders/' + item.orderId} className="text-link credit-quote-order-link">
                    {text('مشاهدهٔ سفارش مربوط', 'Open related order')}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {page?.nextCursor && (
            <button
              type="button"
              className="credit-history-btn"
              disabled={busy || unresolved}
              onClick={() => void load(page.nextCursor, false, generation.current, page.items)}
            >
              {text('۲۰ محاسبهٔ بعدی', 'Next 20 calculations')}
            </button>
          )}
        </section>
        <section className="card-panel credit-history-detail">
          {quoteBusy ? (
            <p role="status">
              {text('در حال دریافت نسخهٔ ثبت‌شده…', 'Loading retained calculation…')}
            </p>
          ) : quoteFailed ? (
            <p role="alert" className="field-error">
              {text(
                'نسخه خوانده نشد؛ دوباره از فهرست انتخاب کنید.',
                'Calculation unavailable. Select it again.',
              )}
            </p>
          ) : quote ? (
            <>
              <CreditCheckoutQuoteSnapshot quote={quote} now={now || Date.now()} />
              {selected?.orderId ? (
                <Link href={'/orders/' + selected.orderId} className="button button-outline">
                  {text('مشاهدهٔ وضعیت سفارش مرتبط', 'View the related order status')}
                </Link>
              ) : (
                methodEnabled &&
                (!entry || !recovery.current) && (
                  <CreditOrderForm quote={quote} disabled={false} onCreated={shop.retry} />
                )
              )}
            </>
          ) : (
            <div className="credit-history-empty">
              <History size={28} aria-hidden="true" />
              <p>
                {text(
                  'یک محاسبه را از فهرست انتخاب کنید تا جزئیات کامل آن نمایش داده شود.',
                  'Choose a calculation from the list to view its retained details.',
                )}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
