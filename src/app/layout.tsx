import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Source_Serif_4 } from 'next/font/google';
import { GoogleAnalytics } from '@next/third-parties/google';
import type { ReactNode } from 'react';
import {
  JsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
} from '@common/components/seo/JsonLd';
import {
  BRAND_DESCRIPTION,
  BRAND_NAME,
  BRAND_SHORT_NAME,
  BRAND_TAGLINE,
  DEFAULT_OG_IMAGE,
  SITE_URL,
} from '@common/constants';
import { GA4_MEASUREMENT_ID } from '@lib/ga4';
import { Providers } from './providers';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-be-vietnam-pro',
});

const sourceSerif4 = Source_Serif_4({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-source-serif-4',
});

const googleVerification = (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '').trim();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: BRAND_NAME,
  title: {
    default: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
    template: `%s | ${BRAND_NAME}`,
  },
  description: BRAND_DESCRIPTION,
  keywords: [
    BRAND_SHORT_NAME,
    BRAND_NAME,
    'Beokie spa thú cưng',
    'đặt lịch spa chó mèo',
    'khám thú y Thủ Đức',
    'khám thú y TP.HCM',
    'check-in QR thú cưng',
    'thức ăn chó mèo chính hãng',
    'phụ kiện thú cưng O2O',
  ],
  authors: [{ name: BRAND_NAME, url: SITE_URL }],
  creator: BRAND_NAME,
  publisher: BRAND_NAME,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    url: SITE_URL,
    siteName: BRAND_NAME,
    title: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
    description: BRAND_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
    description: BRAND_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  icons: {
    icon: '/favicon.svg',
  },
  ...(googleVerification
    ? {
        verification: {
          google: googleVerification,
        },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: '#111111',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const enableGa4 = process.env.NODE_ENV === 'production' && Boolean(GA4_MEASUREMENT_ID);

  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${sourceSerif4.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-white text-ink-body antialiased selection:bg-primary selection:text-white">
        <JsonLd data={buildOrganizationJsonLd()} />
        <JsonLd data={buildWebsiteJsonLd()} />
        <Providers>{children}</Providers>
        {enableGa4 && <GoogleAnalytics gaId={GA4_MEASUREMENT_ID} />}
      </body>
    </html>
  );
}
