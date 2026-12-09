import test from 'node:test';
import assert from 'node:assert/strict';
import { orderDashboardSummary } from '../src/features/dashboard/admin-dashboard-model.ts';
import { resolveAdminPageMeta } from '../src/layout/admin-navigation.ts';
import { translatedBlocks } from '../src/features/content/site-translation-model.ts';
import type { AdminOrderSummaryV2 } from '../src/api/contracts/orders/orders-contract.ts';
import type { HomeBlock } from '@sayman/web-shared/lib/shared/types.ts';

test('orderDashboardSummary computes exact BigInt confirmed revenue and AOV', () => {
  const today = '2026-06-15';
  const baseOrder = (
    id: string,
    state: AdminOrderSummaryV2['state'],
    payableTotalRial: string,
  ): AdminOrderSummaryV2 => ({
    id,
    ownerId: 'u1',
    reference: `SM-${id}`,
    locale: 'fa',
    state,
    createdAt: '2026-06-15T08:00:00Z',
    expiresAt: '2026-06-15T09:00:00Z',
    itemCount: 1,
    payableTotalRial,
    version: '1',
    originalSnapshotVersion: 1,
  });

  const orders: AdminOrderSummaryV2[] = [
    baseOrder('1', 'Paid', '250000000'),
    baseOrder('2', 'Fulfilled', '350000000'),
    baseOrder('3', 'CreditApproved', '600000000'),
    baseOrder('4', 'AwaitingPayment', '999000000'),
    baseOrder('5', 'Cancelled', '500000000'),
  ];

  const summary = orderDashboardSummary(orders, today, 7);
  assert.equal(summary.confirmedCount, 3);
  assert.equal(summary.confirmedRevenueRial, '1200000000');
  assert.equal(summary.averageOrderRial, '400000000');
});

test('resolveAdminPageMeta reflects custom labels and groups from dynamic menu config', () => {
  const meta = resolveAdminPageMeta('orders', {
    groups: [
      {
        id: 'ops',
        label: 'عملیات روزانه',
        pages: [{ id: 'orders', label: 'صف ارسال فوری', hidden: false }],
      },
    ],
  });
  assert.ok(meta);
  assert.equal(meta.label, 'صف ارسال فوری');
  assert.equal(meta.groupLabel, 'عملیات روزانه');
});

test('translatedBlocks preserves English translations for rich HomeBlock slides, badges, and faqs', () => {
  const shared: HomeBlock[] = [
    {
      id: 'hero-1',
      kind: 'hero_slider',
      enabled: true,
      slides: [{ title: 'عنوان فارسی', eyebrow: 'جدید', action: 'خرید', href: '/catalog' }],
    },
    {
      id: 'trust-1',
      kind: 'trust_badges',
      enabled: true,
      badges: [{ icon: 'shield', title: 'ضمانت اصالت', description: 'تضمین کامل' }],
    },
    {
      id: 'faq-1',
      kind: 'faq_block',
      enabled: true,
      faqs: [{ question: 'ارسال چقدر طول می‌کشد؟', answer: '۱ تا ۳ روز کاری' }],
    },
  ];
  const existing: HomeBlock[] = [
    {
      id: 'hero-1',
      kind: 'hero_slider',
      enabled: true,
      slides: [{ title: 'English Slide', eyebrow: 'New', action: 'Shop now', href: '/catalog' }],
    },
    {
      id: 'trust-1',
      kind: 'trust_badges',
      enabled: true,
      badges: [{ icon: 'shield', title: 'Authenticity Guarantee', description: '100% genuine' }],
    },
    {
      id: 'faq-1',
      kind: 'faq_block',
      enabled: true,
      faqs: [{ question: 'How fast is shipping?', answer: '1 to 3 business days' }],
    },
  ];

  const merged = translatedBlocks(shared, existing);
  assert.equal(merged[0].slides?.[0].title, 'English Slide');
  assert.equal(merged[0].slides?.[0].action, 'Shop now');
  assert.equal(merged[1].badges?.[0].title, 'Authenticity Guarantee');
  assert.equal(merged[1].badges?.[0].description, '100% genuine');
  assert.equal(merged[2].faqs?.[0].question, 'How fast is shipping?');
  assert.equal(merged[2].faqs?.[0].answer, '1 to 3 business days');
});
