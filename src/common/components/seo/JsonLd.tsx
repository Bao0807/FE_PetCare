import {
  BRAND_DESCRIPTION,
  BRAND_LEGAL_NAME,
  BRAND_LOGO_IMAGE,
  BRAND_NAME,
  BRAND_PHONE,
  DEFAULT_OG_IMAGE,
  SITE_URL,
} from '@common/constants';
import type { Branch, PetService, Product } from '@common/types';
import { resolveAbsoluteImageUrl } from '@common/utils';
import { reviewSchema, serializeSchema } from './reviewSchema';

function toAbsoluteUrl(url: string): string {
  return resolveAbsoluteImageUrl(url, SITE_URL);
}

/**
 * Renders JSON-LD structured data directly into HTML (works in both Server & Client Components).
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeSchema(data) }}
    />
  );
}

export function buildOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'VeterinaryCare',
    name: BRAND_NAME,
    alternateName: ['Beokie', BRAND_LEGAL_NAME],
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: toAbsoluteUrl(BRAND_LOGO_IMAGE),
      width: 512,
      height: 512,
    },
    image: toAbsoluteUrl(DEFAULT_OG_IMAGE),
    description: BRAND_DESCRIPTION,
    telephone: BRAND_PHONE,
    priceRange: '₫₫',
    areaServed: {
      '@type': 'Country',
      name: 'Vietnam',
    },
  };
}

export function buildWebsiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: BRAND_NAME,
    alternateName: 'Beokie',
    url: SITE_URL,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/san-pham?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildProductJsonLd(product: Product) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: toAbsoluteUrl(product.imageObjectKey || product.imageUrl),
    description: product.shortDescription,
    sku: product.sku,
    brand: { '@type': 'Brand', name: product.brand || BRAND_NAME },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/san-pham/${product.slug}`,
      priceCurrency: 'VND',
      price: product.price,
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: BRAND_NAME },
    },
    ...reviewSchema(product.reviews),
  };
}

export function buildServiceJsonLd(service: PetService) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    ...reviewSchema(service.reviews),
    description: service.shortDescription,
    provider: { '@type': 'VeterinaryCare', name: BRAND_NAME, url: SITE_URL },
    areaServed: ['Ho Chi Minh City, Vietnam', 'Hanoi, Vietnam'],
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/dich-vu/${service.slug}`,
      priceCurrency: 'VND',
      price: service.price,
    },
  };
}

export function buildLocalBusinessJsonLd(branch: Branch) {
  const hours = branch.openHours.match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
  return {
    '@context': 'https://schema.org',
    '@type': 'VeterinaryCare',
    name: `${BRAND_NAME} — ${branch.name}`,
    image: toAbsoluteUrl(branch.imageUrl),
    telephone: branch.phone,
    url: `${SITE_URL}/chi-nhanh/${branch.slug}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: branch.address,
      addressLocality: branch.district,
      addressRegion: branch.city,
      addressCountry: 'VN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: branch.lat,
      longitude: branch.lng,
    },
    openingHours: hours ? 'Mo-Su ' + hours[1] + '-' + hours[2] : undefined,
  };
}

export function buildArticleJsonLd(article: {
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  publishedAt: string;
  updatedAt?: string;
  authorName: string;
  keywords?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
    image: [toAbsoluteUrl(article.coverImage)],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    author: {
      '@type': 'Organization',
      name: article.authorName || BRAND_NAME,
    },
    publisher: {
      '@type': 'Organization',
      name: BRAND_NAME,
      logo: {
        '@type': 'ImageObject',
        url: toAbsoluteUrl(DEFAULT_OG_IMAGE),
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/tap-chi/${article.slug}`,
    },
    ...(article.keywords?.length ? { keywords: article.keywords.join(', ') } : {}),
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ label: string; path?: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      ...(item.path ? { item: `${SITE_URL}${item.path}` } : {}),
    })),
  };
}
