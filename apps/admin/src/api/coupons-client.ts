import { api } from './api';

export type CouponDiscountType = 'percentage' | 'fixed_cart' | 'fixed_item' | 'free_shipping';
export type CouponProductScope = 'all' | 'products' | 'categories' | 'brands' | 'variants';
export type CouponUserScope = 'all' | 'specific_users' | 'new_customers' | 'returning_customers';
export type CouponStatus = 'active' | 'scheduled' | 'expired' | 'exhausted' | 'disabled';

export interface CouponAdminItem {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  isActive: boolean;
  status: CouponStatus;
  discountType: CouponDiscountType;
  discountPercent?: number | null;
  discountAmountRial?: string | null;
  maxDiscountRial?: string | null;
  minOrderRial?: string | null;
  maxOrderRial?: string | null;
  minQuantity?: number | null;
  firstOrderOnly: boolean;
  excludeDiscountedItems: boolean;
  allowedPurchaseKinds: string[];
  productScope: CouponProductScope;
  includedProductIds: string[];
  excludedProductIds: string[];
  includedCategoryIds: string[];
  excludedCategoryIds: string[];
  includedBrands: string[];
  includedVariantIds: string[];
  userScope: CouponUserScope;
  allowedUserIds: string[];
  allowedPhones: string[];
  startsAt?: string | null;
  endsAt?: string | null;
  allowedDaysOfWeek: number[];
  dailyStartMinute?: number | null;
  dailyEndMinute?: number | null;
  maxTotalUses?: number | null;
  maxUsesPerUser?: number | null;
  currentUses: number;
  totalDiscountGivenRial: string;
  createdAt: string;
  updatedAt: string;
  version: string;
}

export interface CouponAdminListResponse {
  items: CouponAdminItem[];
  totalCount: number;
  activeCount: number;
  totalRedemptions: number;
  totalDiscountGivenRial: string;
}

export interface CouponUpsertInput {
  code: string;
  title: string;
  description?: string | null;
  isActive: boolean;
  discountType: CouponDiscountType;
  discountPercent?: number | null;
  discountAmountRial?: string | null;
  maxDiscountRial?: string | null;
  minOrderRial?: string | null;
  maxOrderRial?: string | null;
  minQuantity?: number | null;
  firstOrderOnly: boolean;
  excludeDiscountedItems: boolean;
  allowedPurchaseKinds: string[];
  productScope: CouponProductScope;
  includedProductIds: string[];
  excludedProductIds: string[];
  includedCategoryIds: string[];
  excludedCategoryIds: string[];
  includedBrands: string[];
  includedVariantIds: string[];
  userScope: CouponUserScope;
  allowedUserIds: string[];
  allowedPhones: string[];
  startsAt?: string | null;
  endsAt?: string | null;
  allowedDaysOfWeek: number[];
  dailyStartMinute?: number | null;
  dailyEndMinute?: number | null;
  maxTotalUses?: number | null;
  maxUsesPerUser?: number | null;
}

export interface CouponRedemptionItem {
  id: string;
  couponId: string;
  couponCode: string;
  orderId: string;
  orderNumber?: string | null;
  userId: string;
  discountRial: string;
  shippingDiscountRial: string;
  orderSubtotalRial: string;
  status: 'Reserved' | 'Redeemed' | 'Released';
  createdAt: string;
  releasedAt?: string | null;
}

export function listAdminCoupons(q?: string, status?: string): Promise<CouponAdminListResponse> {
  const params = new URLSearchParams();
  if (q && q.trim()) params.set('q', q.trim());
  if (status && status !== 'all') params.set('status', status);
  const qs = params.toString();
  return api<CouponAdminListResponse>(`/api/admin/coupons${qs ? `?${qs}` : ''}`);
}

export function createAdminCoupon(input: CouponUpsertInput): Promise<CouponAdminItem> {
  return api<CouponAdminItem>('/api/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateAdminCoupon(id: string, input: CouponUpsertInput): Promise<CouponAdminItem> {
  return api<CouponAdminItem>(`/api/admin/coupons/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function toggleAdminCoupon(id: string, isActive: boolean): Promise<CouponAdminItem> {
  return api<CouponAdminItem>(`/api/admin/coupons/${encodeURIComponent(id)}/toggle`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export function deleteAdminCoupon(
  id: string,
): Promise<{ deleted: boolean; hardDeleted: boolean }> {
  return api<{ deleted: boolean; hardDeleted: boolean }>(
    `/api/admin/coupons/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export function listCouponRedemptions(id: string): Promise<CouponRedemptionItem[]> {
  return api<CouponRedemptionItem[]>(`/api/admin/coupons/${encodeURIComponent(id)}/redemptions`);
}
