import { Helmet } from 'react-helmet-async';
import type { Branch, PetService, Product } from '@common/types';
import { resolveAbsoluteImageUrl } from '@common/utils';

const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://fe-pet-care.vercel.app').replace(/\/$/, '');

function toAbsoluteUrl(url: string): string {
  return resolveAbsoluteImageUrl(url, SITE_URL);
}

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <Helmet>
      <script type="application/ld+json">{JSON.stringify(data)}</script>
    </Helmet>
  );
}

export function buildProductJsonLd(product: Product) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: toAbsoluteUrl(product.imageObjectKey || product.imageUrl),
    description: product.shortDescription,
    sku: product.sku,
    brand: { '@type': 'Brand', name: product.brand },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/san-pham/${product.slug}`,
      priceCurrency: 'VND',
      price: product.price,
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: product.ratingAvg,
      reviewCount: product.reviewCount,
    },
  };
}

export function buildServiceJsonLd(service: PetService) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.shortDescription,
    provider: { '@type': 'VeterinaryCare', name: 'PetCare O2O' },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/dich-vu/${service.slug}`,
      priceCurrency: 'VND',
      price: service.price,
    },
  };
}

export function buildLocalBusinessJsonLd(branch: Branch) {
  return {
    '@context': 'https://schema.org',
    '@type': 'VeterinaryCare',
    name: branch.name,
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
    openingHours: 'Mo-Su 08:00-21:00',
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: branch.ratingAvg,
      reviewCount: branch.reviewCount,
    },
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
