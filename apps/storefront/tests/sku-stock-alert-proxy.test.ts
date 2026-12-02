import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSkuStockAlertPath,
  proxySkuStockAlert,
} from '../lib/notifications/sku-stock-alert-proxy.ts';

const env = {
  SHOP_API_URL: 'http://127.0.0.1:5080',
  SHOP_PUBLIC_URL: 'http://127.0.0.1:3000',
  SHOP_DATA_MODE: 'api',
};

test('isSkuStockAlertPath restricts routes and methods strictly', () => {
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/my', 'GET'), true);
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/my', 'POST'), false);
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/var-123_abc', 'GET'), true);
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/var-123_abc', 'POST'), true);
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/var-123_abc', 'DELETE'), true);
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/var-123_abc', 'PUT'), false);
  assert.equal(isSkuStockAlertPath('/api/stock-alerts/../admin', 'GET'), false);
});

test('proxySkuStockAlert enforces origin, bearer, and private no-store headers', async () => {
  const wrongOrigin = await proxySkuStockAlert(
    new Request('http://127.0.0.1:3000/api/stock-alerts/var-1', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', Authorization: 'Bearer ' + 'a'.repeat(32) },
    }),
    env,
  );
  assert.equal(wrongOrigin.status, 403);

  const noBearer = await proxySkuStockAlert(
    new Request('http://127.0.0.1:3000/api/stock-alerts/var-1', { method: 'GET' }),
    env,
  );
  assert.equal(noBearer.status, 401);

  const ok = await proxySkuStockAlert(
    new Request('http://127.0.0.1:3000/api/stock-alerts/var-1', {
      method: 'POST',
      headers: { Origin: 'http://127.0.0.1:3000', Authorization: 'Bearer ' + 'a'.repeat(32) },
    }),
    env,
    async () =>
      new Response(JSON.stringify({ variantId: 'var-1', subscribed: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(ok.headers.get('X-Robots-Tag'), 'noindex, nofollow');
});
