import { ArrowUpLeft } from 'lucide-react';
import { AdminPageHelp } from './admin-page-help';
import { navigation, resolveAdminPageMeta, type Page } from './admin-navigation';
import type { DynamicMenuConfigData } from '../api/contracts/dynamic-workspace';
import { canAccessAdminPage } from '../auth/admin-page-access';
import '../styles/admin-module-header.css';

const shortcuts: Partial<Record<Page, readonly Page[]>> = {
  products: ['inventory', 'categories', 'attributes'],
  'used-items': ['products', 'inventory'],
  inventory: ['products', 'receiving'],
  receiving: ['accounting', 'inventory'],
  categories: ['attributes', 'products'],
  brands: ['products', 'categories'],
  attributes: ['categories', 'products'],
  orders: ['coupons', 'returns', 'payments', 'customers'],
  coupons: ['orders', 'products', 'customers'],
  returns: ['orders', 'tickets'],
  customers: ['orders', 'tickets', 'reviews'],
  tickets: ['customers', 'orders'],
  reviews: ['products', 'customers'],
  'credit-applications': ['credit-requirements', 'credit-schedules'],
  'credit-schedules': ['credit-applications', 'finance'],
  finance: ['credit-requirements', 'charges', 'payments'],
  'credit-requirements': ['credit-applications', 'finance'],
  payments: ['orders', 'charges'],
  charges: ['orders', 'finance'],
  accounting: ['receiving', 'inventory'],
  content: ['products', 'reviews'],
  staff: ['audit', 'security'],
  audit: ['staff', 'security'],
  sms: ['tickets', 'security'],
  security: ['staff', 'audit'],
};

const groupCopy = {
  overview: '',
  sales: 'پیگیری سفارش، خدمات و تجربهٔ مشتری',
  catalog: 'مدیریت اطلاعات کالا و ماندهٔ قابل فروش',
  finance: 'بررسی وضعیت مالی و پیگیری اقدام‌ها',
  management: 'تنظیم فروشگاه و کنترل دسترسی',
};

export function AdminModuleHeader({
  page,
  permissions,
  menuConfig,
  onNavigate,
}: {
  page: Page;
  permissions: readonly string[];
  menuConfig?: DynamicMenuConfigData | null;
  onNavigate: (page: Page) => void;
}) {
  const current = resolveAdminPageMeta(page, menuConfig);
  if (!current) return null;
  const Icon = current.icon;
  const related = (shortcuts[page] ?? []).flatMap((id) => {
    const entry = navigation.find((item) => item.id === id);
    if (!entry || !canAccessAdminPage(entry, permissions)) return [];
    const meta = resolveAdminPageMeta(id, menuConfig);
    return [{ ...entry, label: meta?.label ?? entry.label }];
  });
  const contextText =
    groupCopy[current.groupId as keyof typeof groupCopy] ?? 'مدیریت بخش‌های فروشگاه';
  return (
    <header className="admin-module-header" data-module={current.groupId}>
      <div className="admin-module-main">
        <div className="admin-module-icon">
          <Icon size={24} aria-hidden="true" />
        </div>
        <div className="admin-module-copy">
          <p className="admin-module-kicker">{current.groupLabel}</p>
          <h1 id="admin-workspace-title">{current.label}</h1>
          <p className="admin-module-context">{contextText}</p>
        </div>
        <AdminPageHelp page={page} title={current.label} />
      </div>
      {related.length > 0 && (
        <nav className="admin-module-related" aria-label="مسیرهای مرتبط">
          <span aria-hidden="true">دسترسی مرتبط</span>
          {related.map((item) => (
            <button key={item.id} type="button" onClick={() => onNavigate(item.id)}>
              {item.label}
              <ArrowUpLeft size={15} aria-hidden="true" />
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
