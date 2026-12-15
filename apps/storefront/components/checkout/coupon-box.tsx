'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, TicketPercent, X } from 'lucide-react';
import { useI18n } from '../navigation/locale-provider';
import { useCustomerSession } from '../auth/auth-provider';
import {
  readStoredCouponCode,
  validateCoupon,
  writeStoredCouponCode,
  type CouponAppliedSummary,
} from '@/lib/checkout/coupon-client';
import './coupon-box.css';

export function CouponBox({
  lines,
  purchaseMethodKind,
  shippingRial,
  applied,
  onApplied,
}: {
  lines: { variantId: string; quantity: number }[];
  purchaseMethodKind?: string | null;
  shippingRial?: string | null;
  applied: CouponAppliedSummary | null;
  onApplied: (coupon: CouponAppliedSummary | null, code: string) => void;
}) {
  const { locale, t, toman } = useI18n();
  const auth = useCustomerSession();
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const linesKey = lines
    .map((l) => `${l.variantId}:${l.quantity}`)
    .sort()
    .join(',');

  // Auto-restore & live re-validate whenever cart quantities or purchase method change
  useEffect(() => {
    const activeCode = applied?.code || readStoredCouponCode();
    if (!activeCode || lines.length === 0) return;
    if (!codeInput) setCodeInput(activeCode);
    let active = true;
    const timer = setTimeout(() => {
      setBusy(true);
      void validateCoupon(auth.store.fetch, {
        code: activeCode,
        locale,
        purchaseMethodKind,
        shippingRial,
        lines,
      })
        .then((res) => {
          if (!active) return;
          if (res.valid && res.applied) {
            setError('');
            if (
              !applied ||
              applied.code !== res.applied.code ||
              applied.discountRial !== res.applied.discountRial ||
              applied.shippingDiscountRial !== res.applied.shippingDiscountRial
            ) {
              onApplied(res.applied, res.applied.code);
            }
          } else {
            writeStoredCouponCode(null);
            if (applied || readStoredCouponCode()) {
              onApplied(null, '');
            }
            if (applied) {
              setError(locale === 'fa' ? res.messageFa : res.messageEn);
            }
          }
        })
        .finally(() => {
          if (active) setBusy(false);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey, purchaseMethodKind, shippingRial]);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) {
      setError(text('لطفاً کد تخفیف را وارد کنید.', 'Please enter a discount code.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await validateCoupon(auth.store.fetch, {
        code: clean,
        locale,
        purchaseMethodKind,
        shippingRial,
        lines,
      });
      if (res.valid && res.applied) {
        writeStoredCouponCode(res.applied.code);
        setCodeInput(res.applied.code);
        onApplied(res.applied, res.applied.code);
      } else {
        setError(locale === 'fa' ? res.messageFa : res.messageEn);
      }
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    writeStoredCouponCode(null);
    setCodeInput('');
    setError('');
    onApplied(null, '');
  }

  return (
    <div className="coupon-box">
      <div className="coupon-box-header">
        <TicketPercent size={17} aria-hidden="true" />
        <span>{text('کد تخفیف دارید؟', 'Have a discount code?')}</span>
      </div>
      {applied ? (
        <div className="coupon-box-applied" role="status">
          <div className="coupon-box-applied-info">
            <span className="coupon-box-applied-code">
              <CheckCircle2 size={15} aria-hidden="true" />
              <code>{applied.code}</code>
              <span>{applied.title}</span>
            </span>
            <span className="coupon-box-applied-meta">
              {applied.freeShipping
                ? text('ارسال رایگان اعمال شد', 'Free shipping applied')
                : `${text('مبلغ تخفیف:', 'Discount:')} ${toman(applied.discountRial)} ${t('تومان')}`}
            </span>
          </div>
          <button
            type="button"
            className="coupon-box-remove"
            onClick={remove}
            aria-label={text('حذف کد تخفیف', 'Remove discount code')}
            title={text('حذف کد تخفیف', 'Remove discount code')}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <form className="coupon-box-form" onSubmit={apply}>
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (error) setError('');
            }}
            placeholder={text('مثلاً SAYMAN-20', 'e.g. SAYMAN-20')}
            aria-label={text('کد تخفیف', 'Discount code')}
            disabled={busy || lines.length === 0}
            autoComplete="off"
          />
          <button type="submit" disabled={busy || !codeInput.trim() || lines.length === 0}>
            {busy ? text('بررسی...', 'Checking...') : text('اعمال کد', 'Apply')}
          </button>
        </form>
      )}
      {error && (
        <p className="coupon-box-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
