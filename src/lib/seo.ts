import type { Metadata } from 'next';
import { BRAND_NAME, DEFAULT_OG_IMAGE, SITE_URL } from '@common/constants';
import { resolveAbsoluteImageUrl } from '@common/utils';

interface BuildPageMetadataInput {
  title: string;
  description: string;
  canonicalPath: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article';
  keywords?: string[];
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
}

export function buildPageMetadata({
  title,
  description,
  canonicalPath,
  image = DEFAULT_OG_IMAGE,
  imageAlt,
  type = 'website',
  keywords,
  publishedTime,
  modifiedTime,
  authors,
}: BuildPageMetadataInput): Metadata {
  const ogImage = resolveAbsoluteImageUrl(image, SITE_URL);
  const fullTitle = title.includes(BRAND_NAME) ? title : `${title} | ${BRAND_NAME}`;
  const url = `${SITE_URL}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;

  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: { canonical: canonicalPath },
    openGraph: {
      type,
      locale: 'vi_VN',
      siteName: BRAND_NAME,
      url,
      title: fullTitle,
      description,
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
      ...(type === 'article' && modifiedTime ? { modifiedTime } : {}),
      ...(type === 'article' && authors?.length ? { authors } : {}),
      images: [
        {
          url: ogImage,
          alt: imageAlt || fullTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [ogImage],
    },
  };
}
