import { reviewSchema, serializeSchema } from './reviewSchema';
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
      <script type="application/ld+json">{serializeSchema(data)}</script>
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
  const hours = branch.openHours.match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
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
    openingHours: hours ? 'Mo-Su ' + hours[1] + '-' + hours[2] : undefined,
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
