import { publicOrigin } from '../seo/seo.ts';
import type { OrderProxyEnvironment } from '../orders/order-proxy.ts';

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Authorization',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};

const VALID_ALERT_PATH =
  /^\/api\/stock-alerts\/(?:my|[A-Za-z0-9_-]{1,64}|notifications\/[a-f0-9]{32}\/read)$/i;

export function isSkuStockAlertPath(path: string, method: string): boolean {
  if (!VALID_ALERT_PATH.test(path)) return false;
  if (path === '/api/stock-alerts/my') return method === 'GET';
  if (path.startsWith('/api/stock-alerts/notifications/')) return method === 'POST';
  return method === 'GET' || method === 'POST' || method === 'DELETE';
}

export async function proxySkuStockAlert(
  request: Request,
  environment: OrderProxyEnvironment,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const url = new URL(request.url);
  const origin = publicOrigin(environment);
  if (!isSkuStockAlertPath(url.pathname, request.method) || url.search || url.hash) {
    return new Response(null, { status: 404, headers });
  }

  let api: URL;
  try {
    api = new URL(environment.SHOP_API_URL ?? '');
    if (
      environment.SHOP_DATA_MODE !== 'api' ||
      !origin ||
      !['http:', 'https:'].includes(api.protocol) ||
      api.username ||
      api.password ||
      api.search ||
      api.hash ||
      !['', '/'].includes(api.pathname)
    ) {
      throw Error();
    }
  } catch {
    return Response.json({ title: 'stock_alerts_unavailable' }, { status: 503, headers });
  }

  if (
    (request.method !== 'GET' || request.headers.has('Origin')) &&
    request.headers.get('Origin') !== origin
  ) {
    return new Response(null, { status: 403, headers });
  }

  const bearer = request.headers.get('Authorization');
  if (!bearer || !/^Bearer [A-Za-z0-9._-]{20,8185}$/.test(bearer)) {
    return new Response(null, { status: 401, headers });
  }

  try {
    const upstream = await fetcher(api.origin + url.pathname, {
      method: request.method,
      headers: {
        Authorization: bearer,
        Origin: origin,
        'X-Sayman-Client': 'storefront',
      },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
    });

    if (upstream.status === 204) {
      return new Response(null, { status: 204, headers });
    }

    const bodyText = await upstream.text();
    if (bodyText.length > 65536) {
      return Response.json({ title: 'stock_alerts_unavailable' }, { status: 503, headers });
    }

    return new Response(bodyText, {
      status: upstream.status,
      headers: {
        ...headers,
        'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json; charset=utf-8',
      },
    });
  } catch {
    return Response.json({ title: 'stock_alerts_unavailable' }, { status: 503, headers });
  }
}
