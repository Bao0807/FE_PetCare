import { Helmet } from 'react-helmet-async';
import { resolveAbsoluteImageUrl } from '@common/utils';

const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://fe-pet-care.vercel.app').replace(/\/$/, '');
const SITE_NAME = 'PetCare O2O';

export interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogImage?: string;
  ogType?: 'website' | 'product' | 'article';
  noIndex?: boolean;
}

export function SeoHead({
  title,
  description,
  canonicalPath,
  ogImage = `${SITE_URL}/og-default.jpg`,
  ogType = 'website',
  noIndex = false,
}: SeoHeadProps) {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const canonicalUrl = canonicalPath ? `${SITE_URL}${canonicalPath}` : undefined;
  const resolvedOgImage = resolveAbsoluteImageUrl(ogImage, SITE_URL);

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noIndex && <meta name="robots" content="noindex, nofollow" />}
      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={resolvedOgImage} />
      {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={resolvedOgImage} />
    </Helmet>
  );
}
