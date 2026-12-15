'use client';
import { advanceRequestGeneration } from '@sayman/web-shared/lib/data/request-generation.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, RefreshCw, Smartphone } from 'lucide-react';
import Link from '../navigation/localized-link';
import { useRealtimeRefresh } from '@sayman/web-shared/components/notifications/private-realtime';
import type { PrivateRealtimeClient } from '@sayman/web-shared/lib/notifications/private-realtime-client.ts';
import {
  readPhoneInbox,
  readPhoneInboxAcknowledgement,
  type PhoneInboxPage,
} from '@/lib/notifications/phone-inbox-contract';
export function CustomerPhoneInbox({
  owner,
  locale,
  transport,
  live,
}: {
  owner: string;
  locale: 'fa' | 'en';
  transport: (path: string, init?: RequestInit) => Promise<unknown>;
  live: PrivateRealtimeClient | null;
}) {
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en),
    [page, setPage] = useState<PhoneInboxPage | null>(null),
    [unread, setUnread] = useState(false),
    [busy, setBusy] = useState(false),
    [reading, setReading] = useState(false),
    [failed, setFailed] = useState(false),
    [refresh, setRefresh] = useState(0),
    generation = useRef(0),
    controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const ticket = ++generation.current,
      abort = new AbortController();
    controller.current = abort;
    setPage(null);
    setBusy(true);
    setFailed(false);
    void transport('/api/notifications/phones?unreadOnly=' + unread, { signal: abort.signal })
      .then((v) => {
        const p = readPhoneInbox(v, unread);
        if (ticket === generation.current && !abort.signal.aborted) setPage(p);
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => {
      advanceRequestGeneration(generation);
      abort.abort();
    };
  }, [owner, unread, refresh, transport]);
  useRealtimeRefresh(live, 'notifications', () => setRefresh((n) => n + 1), busy || reading);
  async function more() {
    if (!page?.nextCursor || busy || reading) return;
    const cursor = page.nextCursor,
      ticket = generation.current;
    setBusy(true);
    try {
      const next = readPhoneInbox(
        await transport(
          '/api/notifications/phones?unreadOnly=' +
            unread +
            '&cursor=' +
            encodeURIComponent(cursor),
          { signal: controller.current?.signal },
        ),
        unread,
        cursor,
      );
      if (ticket === generation.current)
        setPage((p) => (p ? { ...next, items: [...p.items, ...next.items] } : next));
    } catch {
      if (ticket === generation.current) setFailed(true);
    } finally {
      if (ticket === generation.current) setBusy(false);
    }
  }
  async function mark(id: string) {
    if (busy || reading) return;
    const ticket = generation.current;
    setReading(true);
    try {
      readPhoneInboxAcknowledgement(
        await transport('/api/notifications/phones/' + id + '/read', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
          signal: controller.current?.signal,
        }),
        id,
      );
      if (ticket === generation.current) setRefresh((n) => n + 1);
    } catch {
      if (ticket === generation.current) setFailed(true);
    } finally {
      if (ticket === generation.current) setReading(false);
    }
  }
  const unreadVisible = useMemo(
    () => (page?.items ?? []).filter((item) => !item.readAt),
    [page],
  );
  async function markAllVisible() {
    if (busy || reading || unreadVisible.length === 0) return;
    const ticket = generation.current;
    setReading(true);
    try {
      for (const item of unreadVisible) {
        if (ticket !== generation.current) return;
        readPhoneInboxAcknowledgement(
          await transport('/api/notifications/phones/' + item.id + '/read', {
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
      if (ticket === generation.current) setFailed(true);
    } finally {
      if (ticket === generation.current) setReading(false);
    }
  }
  return (
    <section className="notif-panel">
      <div className="notif-panel-head">
        <div className="notif-panel-title">
          <span className="notif-panel-icon" aria-hidden="true">
            <Smartphone size={19} />
          </span>
          <div>
            <h2>{text('موجودی گوشی و پیشنهادهای تأمین', 'Phone availability & sourcing quotes')}</h2>
            <p className="notif-panel-sub">
              {text(
                'قیمت نهایی و شرایط هر پیشنهاد را در صفحهٔ درخواست بررسی و تأیید کنید.',
                'Review and accept the final price and terms on your request page.',
              )}
            </p>
          </div>
        </div>
        <div className="notif-panel-actions">
          {unreadVisible.length >= 2 && (
            <button
              type="button"
              className="notif-btn notif-btn-primary"
              disabled={busy || reading}
              onClick={() => void markAllVisible()}
            >
              <CheckCheck size={15} aria-hidden="true" />
              {text('همه خوانده شد', 'Mark all read')}
            </button>
          )}
          <button
            type="button"
            className="notif-btn"
            disabled={busy || reading}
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
            disabled={busy || reading}
            onChange={(e) => setUnread(e.target.checked)}
          />
          {text('فقط خوانده‌نشده‌ها', 'Unread only')}
        </label>
        <p className="notif-tz-note">
          {text('زمان‌ها به وقت تهران', 'Times in Tehran time')}
        </p>
      </div>
      {failed && (
        <p role="alert" className="notif-alert">
          {text(
            'وضعیت اعلان‌ها مشخص نشد؛ تازه‌سازی کنید.',
            'Could not confirm notification state. Refresh to retry.',
          )}
        </p>
      )}
      {busy && !page && (
        <p role="status" className="notif-item-meta">
          {text('در حال دریافت…', 'Loading…')}
        </p>
      )}
      {page?.items.length === 0 && (
        <div className="notif-empty">
          <Smartphone size={28} aria-hidden="true" />
          <p>
            {text(
              'اعلان موجودی یا پیشنهاد تأمینی در این بخش نیست.',
              'There are no availability or sourcing notifications here.',
            )}
          </p>
          <Link href="/market" className="text-link">
            {text('مرور بازار گوشی و درخواست تأمین', 'Browse phone market & sourcing')}
          </Link>
        </div>
      )}
      {page && page.items.length > 0 && (
        <ul className="notif-items">
          {page.items.map((i) => (
            <li key={i.id} className={`notif-item ${i.readAt ? 'read' : 'unread'}`}>
              <div className="notif-item-body">
                <div className="notif-item-top">
                  <h3>
                    {i.kind === 'phone_available'
                      ? text('ترکیب انتخابی شما موجود شد', 'Your selected configuration is available')
                      : text('پیشنهاد قیمت فروشگاه آماده است', 'Your store quote is ready')}
                  </h3>
                  <span className="notif-status-tag">
                    {i.readAt ? text('خوانده‌شده', 'Read') : text('جدید', 'Unread')}
                  </span>
                </div>
                <time dateTime={i.at}>
                  {new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Asia/Tehran',
                  }).format(new Date(i.at))}
                </time>
              </div>
              <div className="notif-item-actions">
                <Link
                  className="notif-btn notif-btn-primary"
                  href={
                    i.requestId
                      ? '/sourcing/' + i.requestId
                      : i.storeSlug
                        ? '/product/' + i.storeSlug
                        : '/market/' + i.listingId + '?configuration=' + i.configurationId
                  }
                >
                  {i.requestId
                    ? text('بررسی قیمت و شرایط', 'Review quote and terms')
                    : text('بررسی موجودی فروشگاه', 'Review store offer')}
                </Link>
                {!i.readAt && (
                  <button
                    type="button"
                    className="notif-btn"
                    disabled={busy || reading}
                    onClick={() => void mark(i.id)}
                  >
                    {text('خوانده شد', 'Mark as read')}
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
          disabled={busy || reading}
          onClick={() => void more()}
        >
          {text('نمایش بیشتر', 'Load more')}
        </button>
      )}
    </section>
  );
}
