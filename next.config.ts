import type { NextConfig } from 'next';

function extractOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl.trim()).origin;
  } catch {
    return null;
  }
}

function buildContentSecurityPolicy(): string {
  const isProd = process.env.NODE_ENV === 'production';
  const apiOrigin = extractOrigin(process.env.NEXT_PUBLIC_API_BASE_URL);
  const r2Origin = extractOrigin(process.env.NEXT_PUBLIC_R2_PUBLIC_URL);

  const connectSources = new Set<string>([
    "'self'",
    'https://petcarebackend-x5hh.onrender.com',
    'https://*.r2.cloudflarestorage.com',
    'https://*.r2.dev',
    'https://www.google-analytics.com',
    'https://region1.google-analytics.com',
    'https://maps.googleapis.com',
  ]);
  const imgSources = new Set<string>([
    "'self'",
    'data:',
    'blob:',
    'https://*.r2.dev',
    'https://*.r2.cloudflarestorage.com',
    'https://petcarebackend-x5hh.onrender.com',
    'https://maps.gstatic.com',
    'https://maps.googleapis.com',
    'https://*.ggpht.com',
    'https://*.googleusercontent.com',
  ]);
  const mediaSources = new Set<string>([
    "'self'",
    'blob:',
    'https://*.r2.dev',
    'https://*.r2.cloudflarestorage.com',
  ]);

  if (apiOrigin) {
    connectSources.add(apiOrigin);
    imgSources.add(apiOrigin);
  }
  if (r2Origin) {
    connectSources.add(r2Origin);
    imgSources.add(r2Origin);
    mediaSources.add(r2Origin);
  }
  if (!isProd) {
    connectSources.add('http://localhost:8080');
    connectSources.add('http://127.0.0.1:8080');
    connectSources.add('ws://localhost:3000');
    imgSources.add('http://localhost:8080');
    imgSources.add('http://127.0.0.1:8080');
  }

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isProd ? [] : ["'unsafe-eval'"]),
    'https://www.googletagmanager.com',
    'https://www.google-analytics.com',
    'https://maps.googleapis.com',
  ].join(' ');

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `img-src ${Array.from(imgSources).join(' ')}`,
    `media-src ${Array.from(mediaSources).join(' ')}`,
    `connect-src ${Array.from(connectSources).join(' ')}`,
    "frame-src 'self' https://www.google.com https://maps.google.com",
    "worker-src 'self' blob:",
    "form-action 'self' https://sandbox.vnpayment.vn https://pay.vnpay.vn",
  ].join('; ');
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep canonical and description in <head> even for clients that do not parse streamed metadata.
  htmlLimitedBots: /.*/,
  poweredByHeader: false,
  compress: true,
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      'echarts',
      '@tanstack/react-table',
      '@radix-ui/react-alert-dialog',
      '@radix-ui/react-checkbox',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-popover',
      '@radix-ui/react-select',
      '@radix-ui/react-switch',
      '@radix-ui/react-tabs',
      '@radix-ui/react-tooltip',
    ],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.r2.dev',
      },
      {
        protocol: 'https',
        hostname: '**.vercel.app',
      },
      {
        protocol: 'https',
        hostname: 'petcarebackend-x5hh.onrender.com',
      },
    ],
  },
  async headers() {
    const isProd = process.env.NODE_ENV === 'production';
    const securityHeaders = [
      {
        key: 'Content-Security-Policy',
        value: buildContentSecurityPolicy(),
      },
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        key: 'X-Frame-Options',
        value: 'SAMEORIGIN',
      },
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(self), geolocation=(self), microphone=(), payment=()',
      },
      ...(isProd
        ? [
            {
              key: 'Strict-Transport-Security',
              value: 'max-age=31536000; includeSubDomains',
            },
          ]
        : []),
    ];

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
