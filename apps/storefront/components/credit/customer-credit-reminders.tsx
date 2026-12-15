'use client';
import { advanceRequestGeneration } from '@sayman/web-shared/lib/data/request-generation.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, CreditCard, RefreshCw } from 'lucide-react';
import Link from '../navigation/localized-link';
import { useRealtimeRefresh } from '@sayman/web-shared/components/notifications/private-realtime';
import type { PrivateRealtimeClient } from '@sayman/web-shared/lib/notifications/private-realtime-client.ts';
import {
  readCreditInbox,
  readCreditInboxAcknowledgement,
  type CreditInboxPage,
} from '../../lib/notifications/credit-inbox-contract';
import { notificationCountSchema } from '@sayman/web-shared/lib/notifications/notification-contract.ts';
type Transport = (path: string, init?: RequestInit) => Promise<unknown>;
export function CustomerCreditReminders({
  owner,
  locale,
  transport,
  live,
}: {
  owner: string;
  locale: 'fa' | 'en';
  transport: Transport;
  live: PrivateRealtimeClient | null;
}) {
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en),
    [page, setPage] = useState<CreditInboxPage | null>(null),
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
    const ticket = ++generation.current,
      c = new AbortController();
    controller.current = c;
    setPage(null);
    setCount(null);
    setBusy(true);
    setFailed(false);
    void Promise.all([
      transport('/api/notifications/credit-reminders?unreadOnly=' + String(unread), {
        signal: c.signal,
      }),
      transport('/api/notifications/credit-reminders/unread-count', { signal: c.signal }),
    ])
      .then(([raw, total]) => {
        const p = readCreditInbox(raw, unread),
          n = notificationCountSchema.parse(total);
        if (generation.current === ticket && !c.signal.aborted) {
          setPage(p);
          setCount(n.unreadCount);
          setReadFailed(false);
        }
      })
      .catch(() => {
        if (generation.current === ticket && !c.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (generation.current === ticket && !c.signal.aborted) setBusy(false);
      });
    return () => {
      advanceRequestGeneration(generation);
      c.abort();
      controller.current = null;
    };
  }, [owner, unread, refresh, transport]);
  async function more() {
    if (!page?.nextCursor || busy || reading) return;
    const cursor = page.nextCursor,
      ticket = generation.current;
    setBusy(true);
    setFailed(false);
    try {
      const p = readCreditInbox(
        await transport(
          '/api/notifications/credit-reminders?unreadOnly=' +
            String(unread) +
            '&cursor=' +
            encodeURIComponent(cursor),
          { signal: controller.current?.signal },
        ),
        unread,
        cursor,
      );
      if (ticket === generation.current)
        setPage((old) => (old ? { ...p, items: [...old.items, ...p.items] } : p));
    } catch {
      if (ticket === generation.current) setFailed(true);
    } finally {
      if (ticket === generation.current) setBusy(false);
    }
  }
  async function mark(id: string) {
    if (busy || reading) return;
    const ticket = generation.current;
    setReading(id);
    setReadFailed(false);
    try {
      readCreditInboxAcknowledgement(
        await transport('/api/notifications/credit-reminders/' + id + '/read', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
          signal: controller.current?.signal,
        }),
        id,
      );
      if (ticket === generation.current) setRefresh((n) => n + 1);
    } catch {
      if (ticket === generation.current) setReadFailed(true);
    } finally {
      if (ticket === generation.current) setReading(null);
    }
  }
  const unreadVisible = useMemo(
    () => (page?.items ?? []).filter((item) => !item.readAt),
    [page],
  );
  async function markAllVisible() {
    if (busy || reading || unreadVisible.length === 0) return;
    const ticket = generation.current;
    setReading('all');
    setReadFailed(false);
    try {
      for (const item of unreadVisible) {
        if (ticket !== generation.current) return;
        readCreditInboxAcknowledgement(
          await transport('/api/notifications/credit-reminders/' + item.id + '/read', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
            signal: controller.current?.signal,
          }),
          item.id,
        );
      }
      if (ticket === generation.current) setRefresh((n) => n + 1);
    } catch {
      if (ticket === generation.current) setReadFailed(true);
    } finally {
      if (ticket === generation.current) setReading(null);
    }
  }
  useRealtimeRefresh(live, 'notifications', () => setRefresh((n) => n + 1), busy || !!reading);
  const format = (v: string, civil = false) =>
      new Intl.DateTimeFormat(
        locale === 'fa' ? 'fa-IR' : 'en-GB',
        civil
          ? { dateStyle: 'medium', timeZone: 'Asia/Tehran' }
          : { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' },
      ).format(new Date(v + (civil ? 'T12:00:00Z' : ''))),
    moneyToman = (v: string) => {
      const rial = BigInt(v);
      const toman = rial / BigInt(10);
      const rem = rial % BigInt(10);
      const fmt = locale === 'fa' ? 'fa-IR' : 'en-GB';
      if (rem === BigInt(0)) return `${toman.toLocaleString(fmt)} ${text('تومان', 'Toman')}`;
      return `${rial.toLocaleString(fmt)} ${text('ریال', 'rial')}`;
    };
  const unreadCountBig = count !== null ? BigInt(count) : null;
  return (
    <section className="notif-panel credit-reminder-inbox">
      <div className="notif-panel-head">
        <div className="notif-panel-title">
          <span className="notif-panel-icon" aria-hidden="true">
            <CreditCard size={19} />
          </span>
          <div>
            <h2>{text('یادآوری چک‌های من', 'My cheque reminders')}</h2>
            <p className="notif-panel-sub">
              {text(
                'اطلاعات ثبت‌شدهٔ چک سفارش شما (این اعلان تأیید وصول بانکی نیست).',
                'Retained cheque details for your order (not a bank collection confirmation).',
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
          {text('فقط یادآوری‌های خوانده‌نشده', 'Unread reminders only')}
        </label>
        <p className="notif-tz-note">
          {text('تاریخ‌ها و زمان‌ها به وقت تهران', 'Dates & times in Tehran time')}
        </p>
      </div>
      {busy && !page && (
        <p role="status" className="notif-item-meta">
          {text('در حال دریافت یادآوری‌ها…', 'Loading reminders…')}
        </p>
      )}
      {failed && (
        <p role="alert" className="notif-alert">
          {text(
            'یادآوری‌ها خوانده نشدند؛ دوباره تازه‌سازی کنید.',
            'Reminders could not be loaded. Please refresh.',
          )}
        </p>
      )}
      {readFailed && (
        <p role="alert" className="notif-alert">
          {text(
            'خوانده‌شدن تأیید نشد؛ وضعیت را تازه یا همان اعلان را دوباره علامت بزنید.',
            'The read acknowledgement could not be confirmed. Refresh or mark the same reminder again.',
          )}
        </p>
      )}
      {page?.items.length === 0 && (
        <div className="notif-empty">
          <CreditCard size={28} aria-hidden="true" />
          <p>{text('یادآوری چکی در این فهرست نیست.', 'There are no cheque reminders in this list.')}</p>
          <Link href="/credit" className="text-link">
            {text('مشاهدهٔ سوابق خرید چکی', 'View cheque history')}
          </Link>
        </div>
      )}
      {page && page.items.length > 0 && (
        <ul className="notif-items">
          {page.items.map((n) => (
            <li key={n.id} className={`notif-item ${n.readAt ? 'read' : 'unread'}`}>
              <div className="notif-item-body">
                <div className="notif-item-top">
                  <h3>{text('یادآوری سررسید چک', 'Cheque due-date reminder')}</h3>
                  <span className="notif-status-tag">
                    {n.readAt ? text('خوانده‌شده', 'Read') : text('جدید', 'Unread')}
                  </span>
                </div>
                <p className="notif-item-meta">
                  {text('سررسید ثبت‌شده:', 'Due date:')} <strong>{format(n.dueDate, true)}</strong>
                  {' · '}
                  {text('مبلغ:', 'Amount:')} <strong>{moneyToman(n.amountRial)}</strong>
                </p>
                <time dateTime={n.at}>{format(n.at)}</time>
              </div>
              <div className="notif-item-actions">
                <Link href={'/orders/' + n.orderId} className="notif-btn notif-btn-primary">
                  {text('دیدن سفارش', 'View order')}
                </Link>
                {!n.readAt && (
                  <button
                    type="button"
                    className="notif-btn"
                    disabled={busy || !!reading}
                    onClick={() => void mark(n.id)}
                  >
                    {reading === n.id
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
          {text('۵۰ یادآوری بعدی', 'Next 50 reminders')}
        </button>
      )}
    </section>
  );
}
