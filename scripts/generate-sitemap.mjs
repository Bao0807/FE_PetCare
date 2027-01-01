import fs from 'node:fs';
import { loadEnv } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveSiteOrigin } from './site-origin.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const env = loadEnv('production', rootDir, 'VITE_');

const siteUrl = resolveSiteOrigin(env.VITE_SITE_URL, env.VITE_API_BASE_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL);
const apiBaseUrl = (env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const useMock = env.VITE_USE_MOCK === 'true';
const today = new Date().toISOString().split('T')[0];

const snapshot = JSON.parse(fs.readFileSync(path.join(__dirname, 'catalog-slugs.json'), 'utf8'));

async function fetchFromApi(endpoint) {
  if (useMock || !apiBaseUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${apiBaseUrl}${endpoint}`, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractSlugs(items) {
  if (!Array.isArray(items)) return null;
  return [...new Set(items.map((item) => item?.slug).filter(Boolean))];
}

async function fetchProductSlugs() {
  const pageSize = 200;
  const fetchPage = (page) => fetchFromApi(`/products?page=${page}&pageSize=${pageSize}&sortBy=newest`);
  const first = await fetchPage(1);
  if (!Array.isArray(first?.items) || !Number.isInteger(first.total) || first.total < 0) return null;
  const pages = Math.max(1, first.totalPages ?? Math.ceil(first.total / pageSize));
  const items = [...first.items];
  for (let page = 2; page <= pages; page++) {
    const next = await fetchPage(page);
    if (!Array.isArray(next?.items) || !next.items.length || next.total !== first.total) return null;
    items.push(...next.items);
  }
  const slugs = extractSlugs(items);
  return slugs.length === first.total ? slugs : null;
}
const staticRoutes = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/san-pham', priority: '0.9', changefreq: 'daily' },
  { path: '/dich-vu', priority: '0.9', changefreq: 'weekly' },
  { path: '/tap-chi', priority: '0.85', changefreq: 'weekly' },
  { path: '/dat-lich', priority: '0.9', changefreq: 'daily' },
  { path: '/chi-nhanh', priority: '0.9', changefreq: 'weekly' },
  { path: '/chien-dich/combo-spa-tiet-kiem', priority: '0.8', changefreq: 'weekly' },
];

const [apiProducts, apiServices, apiBranches] = await Promise.all([
  fetchProductSlugs(),
  fetchFromApi('/services').then(extractSlugs),
  fetchFromApi('/branches').then(extractSlugs),
]);

const productSlugs = apiProducts ?? snapshot.products;
const serviceSlugs = apiServices ?? snapshot.pet_services;
const branchSlugs = apiBranches ?? snapshot.branches;
const fallbackEndpoints = [
  apiProducts === null && 'products',
  apiServices === null && 'services',
  apiBranches === null && 'branches',
].filter(Boolean);
const slugSource = fallbackEndpoints.length ? `snapshot for ${fallbackEndpoints.join(', ')}` : 'live API';
if (fallbackEndpoints.length) console.warn('[sitemap] ' + slugSource);

const dynamicRoutes = [
  ...productSlugs.map((slug) => ({ path: `/san-pham/${encodeURIComponent(slug)}`, priority: '0.8', changefreq: 'weekly' })),
  ...serviceSlugs.map((slug) => ({ path: `/dich-vu/${encodeURIComponent(slug)}`, priority: '0.8', changefreq: 'weekly' })),
  ...branchSlugs.map((slug) => ({ path: `/chi-nhanh/${encodeURIComponent(slug)}`, priority: '0.85', changefreq: 'weekly' })),
];

const allRoutes = [...staticRoutes, ...dynamicRoutes];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...allRoutes.map(
    (route) => `  <url>
    <loc>${siteUrl}${route.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
  ),
  '</urlset>',
  '',
].join('\n');

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');

const robotsPath = path.join(distDir, 'robots.txt');
if (fs.existsSync(robotsPath)) {
  const robots = fs
    .readFileSync(robotsPath, 'utf8')
    .replace(/^Sitemap:.*$/m, `Sitemap: ${siteUrl}/sitemap.xml`);
  fs.writeFileSync(robotsPath, robots, 'utf8');
}

console.log(`[sitemap] Generated ${allRoutes.length} URLs at dist/sitemap.xml (${slugSource}, site=${siteUrl})`);
