// Run against a local Next production build. No payment, login or external API is needed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = 'http://127.0.0.1:' + (process.env.PORT || '3000');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const method of ['COD', 'VNPAY']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const order = {
      orderId: 'old', orderCode: 'TEST01', paymentMethod: method,
      totalAmount: 390000, productItems: [], bookings: [],
    };
    let verifications = 0;
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname === '/api/payments/vnpay/return' && request.method() === 'GET') {
        verifications++;
        return route.fulfill({ json: { success: true, order, message: 'OK' },
          headers: { 'access-control-allow-origin': origin } });
      }
      if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue();
      return route.abort();
    });
    await page.addInitScript(() => {
      if (sessionStorage.getItem('initialized')) return;
      sessionStorage.setItem('initialized', '1');
      const item = { id: 'a', productId: 'a', kind: 'PRODUCT', quantity: 1, unitPrice: 365000 };
      localStorage.setItem('petcare_cart_v1', JSON.stringify({ version: 0, state: { items: [item] } }));
      sessionStorage.setItem('petcare_pending_cart', JSON.stringify([
        'old', JSON.stringify([null, [['a', 1, 365000]]]),
      ]));
    });
    const check = async (requests, count) => {
      const title = method === 'COD' ? 'Đặt đơn thành công!' : 'Thanh toán thành công!';
      await page.getByRole('heading', { name: title, exact: true }).waitFor({ timeout: 10000 });
      assert.equal(verifications, requests);
      assert.equal(await page.evaluate(() =>
        JSON.parse(localStorage.getItem('petcare_cart_v1')).state.items.length), count);
      assert.deepEqual(errors, []);
    };
    await page.goto(origin + '/payment/vnpay-return?' +
      (method === 'COD' ? 'orderId=old' : 'vnp_TxnRef=TEST01&vnp_ResponseCode=00'));
    await check(1, 0);
    await page.evaluate(() => {
      const cart = JSON.parse(localStorage.getItem('petcare_cart_v1'));
      cart.state.items = [{ id: 'b', productId: 'b', kind: 'PRODUCT', quantity: 1, unitPrice: 100000 }];
      localStorage.setItem('petcare_cart_v1', JSON.stringify(cart));
    });
    await page.reload();
    await check(2, 1);
    await page.close();
    console.log(method, 'direct load and reload passed');
  }
} finally {
  await browser.close();
}
