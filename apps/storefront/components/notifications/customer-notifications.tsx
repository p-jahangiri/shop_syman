'use client';
import { advanceRequestGeneration } from '@sayman/web-shared/lib/data/request-generation.ts';
import { CustomerCreditReminders } from '../credit/customer-credit-reminders';
import { useMemo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  CreditCard,
  Headphones,
  RefreshCw,
} from 'lucide-react';
import { bindRealtimeTransport } from '@sayman/web-shared/lib/notifications/private-realtime-client.ts';
import {
  PrivateRealtimeStatus,
  usePrivateRealtime,
  useRealtimeRefresh,
} from '@sayman/web-shared/components/notifications/private-realtime';
import type { PrivateRealtimeClient } from '@sayman/web-shared/lib/notifications/private-realtime-client.ts';
import { useCustomerSession } from '../auth/auth-provider';
import { useI18n, useStorefront } from '../navigation/locale-provider';
import Link from '../navigation/localized-link';
import { Button } from '../shared/ui';
import {
  readNotifications,
  readNotificationResult,
  notificationCountSchema,
  type NotificationPage,
} from '@sayman/web-shared/lib/notifications/notification-contract.ts';
import './customer-notifications.css';

type Transport = (path: string, init?: RequestInit) => Promise<unknown>;
type NotificationTab = 'all' | 'support' | 'credit';

export function CustomerNotifications() {
  const auth = useCustomerSession(),
    { locale } = useI18n(),
    { dataSource } = useStorefront(),
    text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const [tab, setTab] = useState<NotificationTab>('all');
  const transport = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const owner = auth.store.snapshot().session?.user.id;
      const response = await auth.store.fetch(path, init);
      const raw = await response.json().catch(() => null);
      if (
        auth.store.snapshot().status !== 'member' ||
        auth.store.snapshot().session?.user.id !== owner
      )
        throw Error('session_changed');
      if (!response.ok) throw Error('notification_unavailable');
      return raw;
    },
    [auth.store],
  );
  const realtimeOwner =
    dataSource === 'api' && auth.status === 'member' ? auth.session!.user.id : null;
  const realtimeTransport = useMemo(
    () =>
      bindRealtimeTransport(
        (path, init) => auth.store.fetch(path, init),
        () => {
          const current = auth.store.snapshot();
          return (
            !!realtimeOwner &&
            current.status === 'member' &&
            current.session?.user.id === realtimeOwner
          );
        },
      ),
    [auth.store, realtimeOwner],
  );
  const live = usePrivateRealtime(realtimeOwner, '/api/realtime', realtimeTransport);
  const tabs: { key: NotificationTab; icon: typeof Bell; label: string }[] = [
    { key: 'all', icon: Bell, label: text('همه اعلان‌ها', 'All notifications') },
    { key: 'support', icon: Headphones, label: text('پشتیبانی', 'Support') },
    { key: 'credit', icon: CreditCard, label: text('یادآوری چک', 'Cheque reminders') },
  ];
  return (
    <div className="container notifications-page">
      <header className="notif-header">
        <nav className="notif-breadcrumb" aria-label={text('مسیر صفحه', 'Breadcrumb')}>
          <Link href="/account">{text('حساب کاربری', 'My account')}</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{text('اعلان‌ها و پیام‌ها', 'Notifications')}</span>
        </nav>
        <div className="notif-header-card">
          <span className="notif-header-icon" aria-hidden="true">
            <Bell size={23} />
          </span>
          <div>
            <h1>{text('اعلان‌ها و پیام‌های من', 'My notifications')}</h1>
            <p>
              {text(
                'پاسخ‌های پشتیبانی و یادآوری سررسید چک‌های شما در یک جا.',
                'Support replies and cheque reminders for your account in one place.',
              )}
            </p>
          </div>
          {realtimeOwner && <PrivateRealtimeStatus client={live} locale={locale} />}
        </div>
      </header>
      {dataSource !== 'api' ? (
        <div className="card-panel notif-guest-card">
          <p>
            {text(
              'اعلان‌های خصوصی با اتصال API در دسترس‌اند.',
              'Private notifications require an API connection.',
            )}
          </p>
        </div>
      ) : auth.status === 'member' && auth.session ? (
        <>
          <div className="notif-tabs" role="group" aria-label={text('دسته‌بندی اعلان‌ها', 'Notification categories')}>
            {tabs.map(({ key, icon: Icon, label }) => (
              <button
                key={key}
                type="button"
                className="notif-tab"
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <div className="notif-panels">
            {(tab === 'all' || tab === 'support') && (
              <Inbox
                key={auth.session.user.id}
                owner={auth.session.user.id}
                locale={locale}
                transport={transport}
                live={live}
              />
            )}
            {(tab === 'all' || tab === 'credit') && (
              <CustomerCreditReminders
                key={auth.session.user.id + ':credit'}
                owner={auth.session.user.id}
                locale={locale}
                transport={transport}
                live={live}
              />
            )}
          </div>
        </>
      ) : auth.status === 'restoring' ? (
        <p role="status">{text('در حال بررسی حساب…', 'Checking your account…')}</p>
      ) : (
        <div className="card-panel notif-guest-card">
          <p>
            {text(
              'برای دیدن اعلان‌های خصوصی، وارد حساب خود شوید.',
              'Sign in to view your private notifications.',
            )}
          </p>
          <div className="notif-panel-actions">
            {auth.status === 'unavailable' && (
              <Button type="button" variant="outline" onClick={() => void auth.store.restore()}>
                {text('بررسی دوبارهٔ حساب', 'Recheck account')}
              </Button>
            )}
            <Button asChild>
              <Link href="/account?returnTo=/notifications">{text('ورود به حساب', 'Sign in')}</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
function Inbox({
  owner,
  locale,
  transport,
  live,
}: {
  live: PrivateRealtimeClient | null;
  owner: string;
  locale: 'fa' | 'en';
  transport: Transport;
}) {
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const [page, setPage] = useState<NotificationPage | null>(null),
    [count, setCount] = useState<string | null>(null),
    [unread, setUnread] = useState(false),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(true),
    [failed, setFailed] = useState(false),
    [reading, setReading] = useState<string | null>(null),
    [readFailed, setReadFailed] = useState(false);
  const generation = useRef(0),
    controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const token = ++generation.current;
    const abort = new AbortController();
    controller.current = abort;
    setPage(null);
    setCount(null);
    setBusy(true);
    setFailed(false);
    void Promise.all([
      transport('/api/notifications?unreadOnly=' + String(unread), { signal: abort.signal }),
      transport('/api/notifications/unread-count', { signal: abort.signal }),
    ])
      .then(([raw, rawCount]) => {
        const result = readNotifications(raw, unread),
          total = notificationCountSchema.parse(rawCount);
        if (generation.current === token && !abort.signal.aborted) {
          setPage(result);
          setCount(total.unreadCount);
          setReadFailed(false);
        }
      })
      .catch(() => {
        if (generation.current === token && !abort.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (generation.current === token && !abort.signal.aborted) setBusy(false);
      });
    return () => {
      advanceRequestGeneration(generation);
      abort.abort();
      controller.current = null;
    };
  }, [owner, unread, refresh, transport]);
  async function more() {
    if (!page?.nextCursor || busy || reading) return;
    const cursor = page.nextCursor,
      token = generation.current;
    setBusy(true);
    setFailed(false);
    try {
      const next = readNotifications(
        await transport(
          '/api/notifications?unreadOnly=' +
            String(unread) +
            '&cursor=' +
            encodeURIComponent(cursor),
          { signal: controller.current?.signal },
        ),
        unread,
        cursor,
      );
      if (token === generation.current)
        setPage((previous) =>
          previous ? { ...next, items: [...previous.items, ...next.items] } : next,
        );
    } catch {
      if (token === generation.current) setFailed(true);
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  async function mark(id: string) {
    if (busy || reading) return;
    const token = generation.current;
    setReading(id);
    setReadFailed(false);
    try {
      readNotificationResult(
        await transport('/api/notifications/' + id + '/read', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
          signal: controller.current?.signal,
        }),
        id,
      );
      if (token === generation.current) setRefresh((n) => n + 1);
    } catch {
      if (token === generation.current) setReadFailed(true);
    } finally {
      if (token === generation.current) setReading(null);
    }
  }
  const unreadVisible = useMemo(
    () => (page?.items ?? []).filter((item) => !item.readAt),
    [page],
  );
  async function markAllVisible() {
    if (busy || reading || unreadVisible.length === 0) return;
    const token = generation.current;
    setReading('all');
    setReadFailed(false);
    try {
      for (const item of unreadVisible) {
        if (token !== generation.current) return;
        readNotificationResult(
          await transport('/api/notifications/' + item.id + '/read', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
            signal: controller.current?.signal,
          }),
          item.id,
        );
      }
      if (token === generation.current) setRefresh((n) => n + 1);
    } catch {
      if (token === generation.current) setReadFailed(true);
    } finally {
      if (token === generation.current) setReading(null);
    }
  }
  useRealtimeRefresh(live, 'notifications', () => setRefresh((n) => n + 1), !!reading || busy);
  const format = (value: string) =>
    new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Tehran',
    }).format(new Date(value));
  const names = {
    support_reply: text('پاسخ تازهٔ پشتیبانی', 'New support reply'),
    support_closed: text('درخواست شما بسته شد', 'Your support request was closed'),
    support_reopened: text('درخواست شما بازگشایی شد', 'Your support request was reopened'),
  };
  const unreadCountBig = count !== null ? BigInt(count) : null;
  return (
    <section className="notif-panel">
      <div className="notif-panel-head">
        <div className="notif-panel-title">
          <span className="notif-panel-icon" aria-hidden="true">
            <Headphones size={19} />
          </span>
          <div>
            <h2>{text('اعلان‌های پشتیبانی', 'Support notifications')}</h2>
            <p className="notif-panel-sub">
              {text(
                'پاسخ‌ها و تغییرات وضعیت تیکت‌های شما با پشتیبانی سایمان.',
                'Replies and status updates for your Sayman support tickets.',
              )}
            </p>
          </div>
        </div>
        <div className="notif-panel-actions">
          {unreadCountBig !== null && (
            <span
              role="status"
              className="notif-unread-pill"
              data-has-unread={unreadCountBig > BigInt(0) || undefined}
            >
              {text('خوانده‌نشده:', 'Unread:')}{' '}
              {unreadCountBig.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-GB')}
            </span>
          )}
          {unreadVisible.length >= 2 && (
            <button
              type="button"
              className="notif-btn notif-btn-primary"
              disabled={busy || !!reading}
              onClick={() => void markAllVisible()}
            >
              <CheckCheck size={15} aria-hidden="true" />
              {reading === 'all'
                ? text('در حال ثبت…', 'Saving…')
                : text('همه خوانده شد', 'Mark all read')}
            </button>
          )}
          <button
            type="button"
            className="notif-btn"
            disabled={busy || !!reading}
            onClick={() => setRefresh((n) => n + 1)}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {text('تازه‌سازی', 'Refresh')}
          </button>
        </div>
      </div>
      <div className="notif-toolbar">
        <label className="notif-filter-chip">
          <input
            type="checkbox"
            checked={unread}
            disabled={busy || !!reading}
            onChange={(e) => setUnread(e.target.checked)}
          />
          {text('فقط خوانده‌نشده‌ها', 'Unread only')}
        </label>
        <p className="notif-tz-note">
          {text('زمان‌ها به وقت تهران', 'Times in Tehran time')}
        </p>
      </div>
      {busy && !page && (
        <p role="status" className="notif-item-meta">
          {text('در حال دریافت اعلان‌ها…', 'Loading notifications…')}
        </p>
      )}
      {failed && (
        <p role="alert" className="notif-alert">
          {text(
            'اعلان‌ها خوانده نشدند؛ دوباره تازه‌سازی کنید.',
            'Notifications could not be loaded. Please refresh.',
          )}
        </p>
      )}
      {readFailed && (
        <p role="alert" className="notif-alert">
          {text(
            'نتیجهٔ خوانده‌شدن مشخص نشد؛ تازه‌سازی کنید یا همان اعلان را دوباره خوانده‌شده علامت بزنید.',
            'The read acknowledgement could not be confirmed. Refresh or mark the same notification as read again.',
          )}
        </p>
      )}
      {page?.items.length === 0 && (
        <div className="notif-empty">
          <Headphones size={28} aria-hidden="true" />
          <p>{text('اعلانی در بخش پشتیبانی نیست.', 'There are no support notifications here.')}</p>
          <Link href="/support/tickets" className="text-link">
            {text('رفتن به تیکت‌های پشتیبانی', 'Go to support tickets')}
          </Link>
        </div>
      )}
      {page && page.items.length > 0 && (
        <ul className="notif-items">
          {page.items.map((item) => (
            <li key={item.id} className={`notif-item ${item.readAt ? 'read' : 'unread'}`}>
              <div className="notif-item-body">
                <div className="notif-item-top">
                  <h3>{names[item.kind]}</h3>
                  <span className="notif-status-tag">
                    {item.readAt ? text('خوانده‌شده', 'Read') : text('جدید', 'Unread')}
                  </span>
                </div>
                <time dateTime={item.at}>{format(item.at)}</time>
              </div>
              <div className="notif-item-actions">
                <Link href={'/support/tickets/' + item.ticketId} className="notif-btn notif-btn-primary">
                  {text('دیدن گفت‌وگو', 'View conversation')}
                </Link>
                {!item.readAt && (
                  <button
                    type="button"
                    className="notif-btn"
                    disabled={busy || !!reading}
                    onClick={() => void mark(item.id)}
                  >
                    {reading === item.id
                      ? text('در حال ثبت…', 'Saving…')
                      : text('خوانده شد', 'Mark as read')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {page?.nextCursor && (
        <button
          type="button"
          className="notif-btn"
          disabled={busy || !!reading}
          onClick={() => void more()}
        >
          {text('۵۰ اعلان بعدی', 'Next 50 notifications')}
        </button>
      )}
    </section>
  );
}
