import type { NextConfig } from 'next';
import path from 'node:path';
const config: NextConfig = {
  experimental: {
    agentUpgrade: false,
  },
  output: 'standalone',
  transpilePackages: ['@sayman/web-shared'],
  // A separate artifact lets QA run without replacing the current local server.
  distDir:
    process.env.SHOP_ISOLATED_BUILD === '1'
      ? /^\.next-qa-[a-z0-9-]{1,64}$/.test(process.env.SHOP_QA_DIRECTORY ?? '')
        ? process.env.SHOP_QA_DIRECTORY!
        : '.next-qa'
      : '.next',
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    // Public sitemap files live at the domain root so they cover /fa and /en.
    return {
      beforeFiles: [
        {
          source: '/sitemap-:locale([a-z]{2})-:file([a-z0-9.-]+)',
          destination: '/sitemaps/:locale/:file',
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/((?!fa/visual-preview|en/visual-preview).*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      {
        source: '/:locale(fa|en)/visual-preview',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self' http://127.0.0.1:3173 http://localhost:3173",
          },
        ],
      },
      {
        source: '/api/orders/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/api/wishlist/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/api/credit/orders/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
      {
        source: '/pwa/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
          },
        ],
      },
    ];
  },
};
export default config;
