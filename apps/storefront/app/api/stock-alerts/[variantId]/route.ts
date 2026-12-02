import { proxySkuStockAlert } from '@/lib/notifications/sku-stock-alert-proxy';

const handler = (request: Request) =>
  proxySkuStockAlert(request, {
    SHOP_API_URL: process.env.SHOP_API_URL,
    SHOP_PUBLIC_URL: process.env.SHOP_PUBLIC_URL,
    SHOP_DATA_MODE: process.env.SHOP_DATA_MODE,
  });

export const GET = handler;
export const POST = handler;
export const DELETE = handler;
