import type { NextRequest } from 'next/server';
import { publicOrigin } from '@/lib/seo/seo';

const baseHeaders = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Authorization',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const path = (await params).path;
  if (path.length !== 1 || path[0] !== 'validate') {
    return Response.json({ title: 'not_found' }, { status: 404, headers: baseHeaders });
  }
  const apiUrl = process.env.SHOP_API_URL?.replace(/\/$/, '');
  if (!apiUrl) {
    return Response.json({ title: 'coupon_unavailable' }, { status: 503, headers: baseHeaders });
  }
  const body = await request.text();
  if (body.length > 32768) {
    return Response.json({ title: 'payload_too_large' }, { status: 413, headers: baseHeaders });
  }

  const upstreamHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Origin: publicOrigin() ?? request.headers.get('origin') ?? 'http://127.0.0.1:3000',
  };
  const auth = request.headers.get('authorization');
  if (auth) upstreamHeaders.Authorization = auth;
  const cookie = request.headers.get('cookie');
  if (cookie) upstreamHeaders.Cookie = cookie;

  try {
    const upstream = await fetch(`${apiUrl}/api/coupons/validate`, {
      method: 'POST',
      headers: upstreamHeaders,
      body,
      cache: 'no-store',
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        ...baseHeaders,
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      },
    });
  } catch {
    return Response.json({ title: 'coupon_unavailable' }, { status: 502, headers: baseHeaders });
  }
}
