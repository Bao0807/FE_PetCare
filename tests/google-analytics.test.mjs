import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadEnv } from 'vite';
import { createAnalyticsSync } from '../src/lib/googleAnalytics.ts';

const site = 'https://fe-pet-care.vercel.app';
const id = 'G-22329BKNBM';

function browser(path = '/') {
  const scripts = [];
  return {
    location: new URL(path, site),
    document: {
      createElement: (tag) => ({ tag }),
      head: { appendChild: (element) => scripts.push(element) },
    },
    scripts,
  };
}

test('production installs the PetCare stream once and lets GA4 handle SPA page views', () => {
  const env = loadEnv('production', process.cwd(), 'VITE_');
  const win = browser('/?utm_source=facebook&utm_campaign=spa');
  const sync = createAnalyticsSync(win, env.VITE_GA4_MEASUREMENT_ID, env.VITE_SITE_URL);
  sync();
  win.location = new URL('/san-pham', site);
  sync();
  sync();
  assert.deepEqual(win.scripts, [{
    tag: 'script', async: true, src: 'https://www.googletagmanager.com/gtag/js?id=' + id,
  }]);
  assert.deepEqual(win.dataLayer.map(cmd => cmd[0]), ['js', 'config']);
  assert.equal(win.dataLayer[1][1], id);
});

test('unconfigured, preview, localhost and opted-out visits do not load the tag', () => {
  for (const value of [undefined, '', '16629605845', 'G-INVALID&extra=1']) {
    assert.equal(createAnalyticsSync(browser(), value, site), undefined);
  }
  for (const url of ['http://localhost:5173/', 'https://preview.example.org/']) {
    assert.equal(createAnalyticsSync(browser(url), id, site), undefined);
  }
  const win = browser();
  win['ga-disable-' + id] = true;
  assert.equal(createAnalyticsSync(win, id, site), undefined);
});

test('private and callback routes skip initial collection and pause an existing tag', () => {
  const win = browser('/payment/vnpay-return?vnp_TxnRef=example');
  win.document.referrer = win.location.href;
  const sync = createAnalyticsSync(win, id, site);
  sync();
  assert.equal(win.scripts.length, 0);
  win.location = new URL('/dich-vu', site);
  sync();
  assert.equal(win.dataLayer[1][2].page_referrer, site + '/');
  for (const path of ['/admin', '/staff/check-in', '/tai-khoan/don-hang', '/dang-nhap', '/?token=x']) {
    win.location = new URL(path, site);
    sync();
    assert.equal(win['ga-disable-' + id], true);
  }
  win.location = new URL('/', site);
  sync();
  sync();
  assert.equal(win['ga-disable-' + id], true, 'a private URL must not become the page referrer');
  win.location = new URL('/san-pham', site);
  sync();
  assert.equal(win['ga-disable-' + id], false);
  assert.equal(win.scripts.length, 1);
});
