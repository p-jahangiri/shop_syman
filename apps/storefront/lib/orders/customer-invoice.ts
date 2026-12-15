import type { OrderDetailV2 } from '@sayman/web-shared/lib/orders/order-v2-contract.ts';
import {
  hasPostpaidShipping,
  hasUnitemizedTax,
  postpaidShippingAmountLabel,
  unitemizedTaxLabel,
} from '@sayman/web-shared/lib/checkout/checkout-shipping.ts';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatToman(rialStr: string | null, locale: 'fa' | 'en'): string {
  if (rialStr === null) return locale === 'fa' ? 'تفکیک نشده' : 'Not itemized';
  try {
    const rial = BigInt(rialStr);
    const toman = rial / 10n;
    const formatted = toman.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US');
    return locale === 'fa' ? `${formatted} تومان` : `${formatted} Toman`;
  } catch {
    return rialStr;
  }
}

export function printCustomerInvoice(
  order: OrderDetailV2,
  storeName: string,
  stateLabel: string,
  locale: 'fa' | 'en',
) {
  if (typeof window === 'undefined') return;

  const isFa = locale === 'fa';
  const dir = isFa ? 'rtl' : 'ltr';
  const issuedAt = new Intl.DateTimeFormat(isFa ? 'fa-IR' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(new Date(order.summary.createdAt));

  const rowsHtml = order.lines
    .map(
      (line, idx) => `
      <tr>
        <td>${(idx + 1).toLocaleString(isFa ? 'fa-IR' : 'en-US')}</td>
        <td>
          <strong>${escapeHtml(line.name)}</strong>
          <div class="sub">${escapeHtml(line.label)}${line.warranty ? ` · ${escapeHtml(line.warranty)}` : ''}</div>
        </td>
        <td dir="ltr" class="mono">${escapeHtml(line.sku)}</td>
        <td>${line.quantity.toLocaleString(isFa ? 'fa-IR' : 'en-US')}</td>
        <td>${escapeHtml(formatToman(line.unitPriceRial, locale))}</td>
        <td><strong>${escapeHtml(formatToman(line.lineTotalRial, locale))}</strong></td>
      </tr>`,
    )
    .join('');

  const addressHtml = order.delivery
    ? `${escapeHtml(order.delivery.province)}، ${escapeHtml(order.delivery.city)}<br/>${escapeHtml(order.delivery.address)}<br/>${isFa ? 'کد پستی' : 'Postal code'}: <bdi>${escapeHtml(order.delivery.postalCode)}</bdi>`
    : isFa
      ? 'سفارش دیجیتال (تحویل الکترونیکی بدون ارسال فیزیکی)'
      : 'Digital order (no physical shipping)';

  const shippingValue = hasPostpaidShipping(order)
    ? postpaidShippingAmountLabel(locale)
    : formatToman(order.shippingRial, locale);

  const taxValue = hasUnitemizedTax(order)
    ? unitemizedTaxLabel(locale)
    : formatToman(order.taxRial, locale);

  const couponHtml =
    order.couponCode && order.couponDiscountRial && BigInt(order.couponDiscountRial) > 0n
      ? `<div class="sum-row discount"><span>${isFa ? `کد تخفیف (${escapeHtml(order.couponCode)})` : `Discount (${escapeHtml(order.couponCode)})`}</span><span>− ${escapeHtml(formatToman(order.couponDiscountRial, locale))}</span></div>`
      : '';

  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(isFa ? `فاکتور سفارش ${order.summary.reference}` : `Invoice ${order.summary.reference}`)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Vazirmatn, Tahoma, -apple-system, sans-serif; color: #1a2417; background: #fff; margin: 0; padding: 28px; line-height: 1.7; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #405833; padding-bottom: 16px; margin-bottom: 20px; gap: 16px; }
    .brand { font-size: 22px; font-weight: 800; color: #405833; margin: 0 0 4px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #eef3ea; color: #2f4324; font-weight: 700; font-size: 12px; }
    .meta { text-align: ${isFa ? 'left' : 'right'}; font-size: 12.5px; color: #4a5547; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .box { border: 1px solid #d9e0d4; border-radius: 10px; padding: 12px 14px; background: #fafbf9; }
    .box h3 { margin: 0 0 6px; font-size: 13px; color: #405833; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th, td { border: 1px solid #d9e0d4; padding: 9px 10px; text-align: ${isFa ? 'right' : 'left'}; vertical-align: top; }
    th { background: #eef3ea; font-weight: 700; font-size: 12px; color: #2b3c21; }
    .sub { font-size: 11.5px; color: #5b6658; margin-top: 2px; }
    .mono { font-family: ui-monospace, monospace; font-size: 11.5px; }
    .summary { display: flex; justify-content: flex-end; }
    .sum-box { width: 320px; border: 1px solid #d9e0d4; border-radius: 10px; padding: 12px 14px; background: #fafbf9; }
    .sum-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; }
    .sum-row.discount { color: #15803d; font-weight: 700; }
    .sum-total { border-top: 2px solid #405833; margin-top: 8px; padding-top: 8px; font-size: 15px; font-weight: 800; color: #1a2417; }
    .footer { margin-top: 24px; padding-top: 12px; border-top: 1px dashed #c8d2c2; font-size: 11.5px; color: #636e60; display: flex; justify-content: space-between; }
    .actions { margin-top: 20px; display: flex; gap: 10px; }
    .actions button { padding: 9px 18px; border-radius: 8px; border: 0; background: #405833; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    @media print { .actions { display: none; } body { padding: 10px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand">${escapeHtml(storeName)}</h1>
      <span class="badge">${escapeHtml(stateLabel)}</span>
    </div>
    <div class="meta">
      <div><strong>${isFa ? 'شماره سفارش:' : 'Order Ref:'}</strong> <bdi class="mono">${escapeHtml(order.summary.reference)}</bdi></div>
      <div><strong>${isFa ? 'تاریخ ثبت:' : 'Date:'}</strong> ${escapeHtml(issuedAt)}</div>
      <div><strong>${isFa ? 'روش خرید:' : 'Method:'}</strong> ${escapeHtml(order.methodName)}</div>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <h3>${isFa ? 'مشخصات خریدار' : 'Customer'}</h3>
      <div>${escapeHtml(order.contactName)}</div>
      <div dir="ltr" style="text-align:${isFa ? 'right' : 'left'}">${escapeHtml(order.contactPhone)}</div>
    </div>
    <div class="box">
      <h3>${isFa ? 'نشانی تحویل' : 'Delivery'}</h3>
      <div>${addressHtml}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>${isFa ? 'شرح کالا' : 'Item'}</th>
        <th>SKU</th>
        <th>${isFa ? 'تعداد' : 'Qty'}</th>
        <th>${isFa ? 'قیمت واحد' : 'Unit price'}</th>
        <th>${isFa ? 'جمع ردیف' : 'Total'}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="summary">
    <div class="sum-box">
      <div class="sum-row"><span>${isFa ? 'جمع کالاها' : 'Items subtotal'}</span><span>${escapeHtml(formatToman(order.itemsSubtotalRial, locale))}</span></div>
      ${order.goodsTotalRial !== order.itemsSubtotalRial ? `<div class="sum-row"><span>${isFa ? 'کالاها با افزوده' : 'Goods total'}</span><span>${escapeHtml(formatToman(order.goodsTotalRial, locale))}</span></div>` : ''}
      <div class="sum-row"><span>${isFa ? 'هزینهٔ ارسال' : 'Shipping'}</span><span>${escapeHtml(shippingValue)}</span></div>
      <div class="sum-row"><span>${order.taxIncluded ? (isFa ? 'مالیات داخل قیمت' : 'Included tax') : isFa ? 'مالیات' : 'Tax'}</span><span>${escapeHtml(taxValue)}</span></div>
      ${couponHtml}
      <div class="sum-row sum-total"><span>${isFa ? 'مبلغ قابل پرداخت' : 'Payable total'}</span><span>${escapeHtml(formatToman(order.payableTotalRial, locale))}</span></div>
    </div>
  </div>
  <div class="footer">
    <span>${escapeHtml(isFa ? 'این رسید بر اساس snapshot رسمی ثبت‌شده در سرور صادر شده است.' : 'Generated from the official server-recorded order snapshot.')}</span>
    <span>${escapeHtml(storeName)}</span>
  </div>
  <div class="actions">
    <button onclick="window.print()">${isFa ? 'چاپ / ذخیره PDF' : 'Print / Save PDF'}</button>
  </div>
</body>
</html>`;

  const popup = window.open('', '_blank', 'width=860,height=920');
  if (popup) {
    popup.document.write(html);
    popup.document.close();
    return;
  }
  // Popup-blocker / mobile fallback: print directly from an isolated hidden iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1500);
    }, 150);
  } else {
    iframe.remove();
  }
}
