import type { MetadataRoute } from 'next';
import { SITE_URL } from '@common/constants';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/gio-hang',
          '/thanh-toan',
          '/tai-khoan',
          '/payment/',
          '/staff/',
          '/admin',
          '/api/',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL.replace(/^https?:\/\//, ''),
  };
}
