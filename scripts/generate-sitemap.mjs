import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const siteUrl = (process.env.VITE_SITE_URL || 'https://petcare-o2o.vercel.app').replace(/\/$/, '');
const today = new Date().toISOString().split('T')[0];

function extractSlugs(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, 'utf8');
  const matches = [...content.matchAll(/slug:\s*['"]([^'"]+)['"]/g)];
  return [...new Set(matches.map((m) => m[1]))];
}

const staticRoutes = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/san-pham', priority: '0.9', changefreq: 'daily' },
  { path: '/dich-vu', priority: '0.9', changefreq: 'weekly' },
  { path: '/dat-lich', priority: '0.9', changefreq: 'daily' },
  { path: '/chi-nhanh', priority: '0.9', changefreq: 'weekly' },
  { path: '/chien-dich/combo-spa-tiet-kiem', priority: '0.8', changefreq: 'weekly' },
  { path: '/affiliate', priority: '0.7', changefreq: 'monthly' },
];

const productSlugs = extractSlugs(path.join(rootDir, 'src/mocks/products.mock.ts'));
const serviceSlugs = extractSlugs(path.join(rootDir, 'src/mocks/services.mock.ts'));
const branchSlugs = extractSlugs(path.join(rootDir, 'src/mocks/branches.mock.ts'));

const dynamicRoutes = [
  ...productSlugs.map((slug) => ({ path: `/san-pham/${slug}`, priority: '0.8', changefreq: 'weekly' })),
  ...serviceSlugs.map((slug) => ({ path: `/dich-vu/${slug}`, priority: '0.8', changefreq: 'weekly' })),
  ...branchSlugs.map((slug) => ({ path: `/chi-nhanh/${slug}`, priority: '0.85', changefreq: 'weekly' })),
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
console.log(`[sitemap] Generated ${allRoutes.length} URLs at dist/sitemap.xml`);
