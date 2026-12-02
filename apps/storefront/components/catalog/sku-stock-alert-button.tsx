'use client';
import { Bell, BellOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCustomerSession } from '../auth/auth-provider';
import { useStorefront } from '../navigation/locale-provider';
import Link from '../navigation/localized-link';
import { Button } from '../shared/ui';

type AlertStatus = {
  subscribed: boolean;
  state: string | null;
};

export function SkuStockAlertButton({ variantId }: { variantId: string }) {
  const { locale, dataSource } = useStorefront();
  const { store, status } = useCustomerSession();
  const fa = locale === 'fa';

  const [alertStatus, setAlertStatus] = useState<AlertStatus>({ subscribed: false, state: null });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (dataSource !== 'api' || status !== 'member') return;
    let active = true;
    setMessage('');
    setError('');
    void store
      .fetch(`/api/stock-alerts/${encodeURIComponent(variantId)}`)
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) return;
        const data = (await res.json()) as Partial<AlertStatus>;
        setAlertStatus({
          subscribed: Boolean(data.subscribed),
          state: typeof data.state === 'string' ? data.state : null,
        });
      })
      .catch(() => {
        // Non-blocking: button remains interactive.
      });
    return () => {
      active = false;
    };
  }, [dataSource, status, store, variantId]);

  if (dataSource !== 'api') return null;

  if (status !== 'member') {
    return (
      <div className="sku-stock-alert-box" style={{ marginTop: '0.75rem' }}>
        <Link href="/account" className="button outline full">
          <Bell size={16} aria-hidden="true" />
          <span>
            {fa ? 'ورود برای فعال‌سازی اعلان موجودی این تنوع' : 'Sign in for back-in-stock alert'}
          </span>
        </Link>
        <p style={{ fontSize: '0.8rem', opacity: 0.78, marginTop: '0.4rem' }}>
          {fa
            ? 'پس از بازگشت موجودی آزاد، یک اعلان برایتان ثبت می‌شود. اعلان به معنی رزرو کالا نیست.'
            : 'You will receive a one-time alert when free stock returns. Alerts do not reserve stock.'}
        </p>
      </div>
    );
  }

  async function toggle() {
    setBusy(true);
    setError('');
    setMessage('');
    const method = alertStatus.subscribed ? 'DELETE' : 'POST';
    try {
      const res = await store.fetch(`/api/stock-alerts/${encodeURIComponent(variantId)}`, {
        method,
      });
      if (!res.ok) {
        setError(
          fa
            ? 'ثبت درخواست اعلان موجودی ناموفق بود. دوباره تلاش کنید.'
            : 'Could not update stock alert. Please try again.',
        );
        return;
      }
      const data = (await res.json()) as Partial<AlertStatus>;
      const nextSubscribed = Boolean(data.subscribed);
      setAlertStatus({
        subscribed: nextSubscribed,
        state: typeof data.state === 'string' ? data.state : null,
      });
      setMessage(
        nextSubscribed
          ? fa
            ? 'اعلان موجودی برای همین تنوع فعال شد (بدون رزرو کالا).'
            : 'Back-in-stock alert enabled for this variant (does not reserve stock).'
          : fa
            ? 'اعلان موجودی برای این تنوع لغو شد.'
            : 'Back-in-stock alert cancelled.',
      );
    } catch {
      setError(
        fa ? 'خطای ارتباط با سرور در ثبت اعلان موجودی.' : 'Connection error updating stock alert.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sku-stock-alert-box" style={{ marginTop: '0.75rem' }}>
      <Button
        type="button"
        variant={alertStatus.subscribed ? 'outline' : 'primary'}
        className="full"
        disabled={busy}
        onClick={() => void toggle()}
      >
        {alertStatus.subscribed ? <BellOff size={16} /> : <Bell size={16} />}
        <span>
          {busy
            ? fa
              ? 'در حال ثبت...'
              : 'Updating...'
            : alertStatus.subscribed
              ? fa
                ? 'لغو اعلان موجودی این تنوع'
                : 'Cancel back-in-stock alert'
              : fa
                ? 'خبرم کن وقتی این تنوع موجود شد'
                : 'Notify me when back in stock'}
        </span>
      </Button>
      {message ? (
        <p role="status" style={{ fontSize: '0.82rem', marginTop: '0.4rem' }}>
          {message}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          style={{ fontSize: '0.82rem', color: 'var(--danger, #c62828)', marginTop: '0.4rem' }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
