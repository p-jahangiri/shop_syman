import { api } from '../../api';

export type AdminSkuDemandCount = {
  variantId: string;
  activeSubscribers: number;
};

export type AdminSkuDispatchResult = {
  variantId: string;
  dispatchedCount: number;
};

export async function fetchAdminSkuAlertCounts(
  variantIds: readonly string[],
): Promise<Record<string, number>> {
  const unique = [...new Set(variantIds.map((id) => id.trim()).filter(Boolean))].slice(0, 200);
  if (unique.length === 0) return {};
  const qs = encodeURIComponent(unique.join(','));
  const res = await api<{ items?: AdminSkuDemandCount[] }>(
    `/admin/stock-alerts/counts?variantIds=${qs}`,
  );
  const map: Record<string, number> = {};
  for (const item of res.items ?? []) {
    if (item.variantId && item.activeSubscribers > 0) {
      map[item.variantId] = item.activeSubscribers;
    }
  }
  return map;
}

export async function dispatchAdminSkuAlerts(variantId: string): Promise<AdminSkuDispatchResult> {
  return api<AdminSkuDispatchResult>(
    `/admin/stock-alerts/dispatch/${encodeURIComponent(variantId)}`,
    { method: 'POST' },
  );
}
