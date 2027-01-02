import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStorePage, publicPageUrl } from '../src/lib/analyticsPrivacy.ts';

test('only storefront paths can be tracked, including after client navigation', () => {
  for (const path of ['/', '/san-pham/cat', '/chi-nhanh/quan-1', '/thanh-toan', '/gio-hang']) {
    assert.equal(isStorePage(path), true);
  }
  for (const path of ['/payment/vnpay-return', '/staff', '/admin/orders', '/dang-nhap', '/tai-khoan', '/tai-khoan/tin-nhan', '/san-pham-private']) {
    assert.equal(isStorePage(path), false);
  }
});

test('campaign fields survive URL filtering, payment data and fragments do not', () => {
  const url = new URL('https://example.test/san-pham?utm_source=facebook&sig=private&vnp_TxnRef=12&orderId=1&utm_content=user%40mail.test#private');
  assert.equal(publicPageUrl(url), 'https://example.test/san-pham?utm_source=facebook');
});
