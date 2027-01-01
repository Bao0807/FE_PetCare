import type { MetadataRoute } from 'next';
import { SITE_URL, STATIC_JOURNAL_ARTICLES } from '@common/constants';
import {
  getServerAllProductSlugs,
  getServerBranches,
  getServerServices,
} from '@lib/server-api';
import catalogSnapshot from '../../scripts/catalog-slugs.json';

export const revalidate = 600;

const STABLE_SNAPSHOT_DATE = new Date('2026-12-31T00:00:00+07:00');

function isPublicSlug(slug: string): boolean {
  return Boolean(slug) && !slug.startsWith('petcare-sv3-');
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [liveProductSlugs, services, branches] = await Promise.all([
    getServerAllProductSlugs(),
    getServerServices(),
    getServerBranches(),
  ]);

  const productSlugs = (
    liveProductSlugs && liveProductSlugs.length > 0
      ? liveProductSlugs
      : catalogSnapshot.products
  ).filter(isPublicSlug);

  const serviceSlugs = (
    services && services.length > 0
      ? [...new Set(services.map((s) => s.slug).filter(Boolean))]
      : catalogSnapshot.pet_services
  ).filter(isPublicSlug);

  const branchSlugs = (
    branches && branches.length > 0
      ? [...new Set(branches.map((b) => b.slug).filter(Boolean))]
      : catalogSnapshot.branches
  ).filter(isPublicSlug);

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: STABLE_SNAPSHOT_DATE, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/san-pham`, lastModified: STABLE_SNAPSHOT_DATE, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/dich-vu`, lastModified: STABLE_SNAPSHOT_DATE, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/dat-lich`, lastModified: STABLE_SNAPSHOT_DATE, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/chi-nhanh`, lastModified: STABLE_SNAPSHOT_DATE, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/tap-chi`, lastModified: STABLE_SNAPSHOT_DATE, changeFrequency: 'weekly', priority: 0.85 },
    {
      url: `${SITE_URL}/chien-dich/combo-spa-tiet-kiem`,
      lastModified: STABLE_SNAPSHOT_DATE,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
  ];

  const journalEntries: MetadataRoute.Sitemap = STATIC_JOURNAL_ARTICLES.map((article) => ({
    url: `${SITE_URL}/tap-chi/${encodeURIComponent(article.slug)}`,
    lastModified: new Date(article.updatedAt || article.publishedAt),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const productEntries: MetadataRoute.Sitemap = productSlugs.map((slug) => ({
    url: `${SITE_URL}/san-pham/${encodeURIComponent(slug)}`,
    lastModified: STABLE_SNAPSHOT_DATE,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const serviceEntries: MetadataRoute.Sitemap = serviceSlugs.map((slug) => ({
    url: `${SITE_URL}/dich-vu/${encodeURIComponent(slug)}`,
    lastModified: STABLE_SNAPSHOT_DATE,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const branchEntries: MetadataRoute.Sitemap = branchSlugs.map((slug) => ({
    url: `${SITE_URL}/chi-nhanh/${encodeURIComponent(slug)}`,
    lastModified: STABLE_SNAPSHOT_DATE,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  return [
    ...staticEntries,
    ...journalEntries,
    ...productEntries,
    ...serviceEntries,
    ...branchEntries,
  ];
}
