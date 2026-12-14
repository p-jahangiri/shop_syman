export interface CouponAppliedSummary {
  id: string;
  code: string;
  title: string;
  discountType: 'percentage' | 'fixed_cart' | 'fixed_item' | 'free_shipping';
  discountPercent?: number | null;
  discountRial: string;
  shippingDiscountRial: string;
  eligibleSubtotalRial: string;
  eligibleQuantity: number;
  freeShipping: boolean;
}

export interface CouponValidateResponse {
  valid: boolean;
  reasonCode?: string | null;
  messageFa: string;
  messageEn: string;
  applied?: CouponAppliedSummary | null;
  subtotalRial?: string | null;
  estimatedTotalRial?: string | null;
}

const STORAGE_KEY = 'sayman:applied-coupon-code';

export function readStoredCouponCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.sessionStorage.getItem(STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function writeStoredCouponCode(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const clean = (code ?? '').trim().toUpperCase();
    if (clean) window.sessionStorage.setItem(STORAGE_KEY, clean);
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function validateCoupon(
  fetcher: (input: string, init?: RequestInit) => Promise<Response>,
  payload: {
    code: string;
    locale: 'fa' | 'en';
    purchaseMethodKind?: string | null;
    shippingRial?: string | null;
    lines?: { variantId: string; quantity: number }[];
  },
): Promise<CouponValidateResponse> {
  const res = await fetcher('/api/coupons/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    return {
      valid: false,
      reasonCode: 'coupon_unavailable',
      messageFa: 'بررسی کد تخفیف در حال حاضر ممکن نیست. دوباره تلاش کنید.',
      messageEn: 'Unable to validate discount code right now. Please try again.',
    };
  }
  return (await res.json()) as CouponValidateResponse;
}
