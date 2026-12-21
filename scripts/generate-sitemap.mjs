import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

function loadEnvFiles() {
  for (const filename of ['.env', '.env.local', '.env.production', '.env.production.local']) {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFiles();

const siteUrl = (process.env.VITE_SITE_URL || 'https://fe-pet-care.vercel.app').replace(/\/$/, '');
const apiBaseUrl = (process.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const useMock = process.env.VITE_USE_MOCK === 'true';
const today = new Date().toISOString().split('T')[0];

function extractSlugs(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, 'utf8');
  const matches = [...content.matchAll(/slug:\s*['"]([^'"]+)['"]/g)];
  return [...new Set(matches.map((m) => m[1]))];
}

async function fetchSlugsFromApi(endpoint, extractList) {
  if (useMock || !apiBaseUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${apiBaseUrl}${endpoint}`, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const list = extractList(data);
    if (!Array.isArray(list) || list.length === 0) return null;
    return [...new Set(list.map((item) => item?.slug).filter(Boolean))];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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
  fetchSlugsFromApi('/products?page=1&pageSize=200', (d) => d?.items),
  fetchSlugsFromApi('/services', (d) => d),
  fetchSlugsFromApi('/branches', (d) => d),
]);

const productSlugs = apiProducts ?? extractSlugs(path.join(rootDir, 'src/mocks/products.mock.ts'));
const serviceSlugs = apiServices ?? extractSlugs(path.join(rootDir, 'src/mocks/services.mock.ts'));
const branchSlugs = apiBranches ?? extractSlugs(path.join(rootDir, 'src/mocks/branches.mock.ts'));
const slugSource = apiProducts && apiServices && apiBranches ? 'live API' : 'local catalog fallback';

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

const robotsPath = path.join(distDir, 'robots.txt');
if (fs.existsSync(robotsPath)) {
  const robots = fs
    .readFileSync(robotsPath, 'utf8')
    .replace(/^Sitemap:.*$/m, `Sitemap: ${siteUrl}/sitemap.xml`);
  fs.writeFileSync(robotsPath, robots, 'utf8');
}

console.log(`[sitemap] Generated ${allRoutes.length} URLs at dist/sitemap.xml (${slugSource}, site=${siteUrl})`);
