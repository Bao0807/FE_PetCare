import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaignStatus, shopTime } from '../src/features/dashboard/promotions/promotion.ts';
import { calculateCartTotals, getPurchasableStock, saleRefresh } from '../src/common/utils/discount.ts';

const offer = {
  startsAt: '2027-01-02T00:00:00+07:00', endsAt: '2027-01-02T03:00:00+07:00',
  enabled: true, quota: 20, sold: 1,
};

test('Vietnam time, inclusive start, exclusive end, pause and sold-out', () => {
  const start = Date.parse(offer.startsAt);
  assert.equal(shopTime(start), '2027-01-02T00:00');
  assert.equal(campaignStatus(offer, start - 1), 'Sắp diễn ra');
  assert.equal(campaignStatus(offer, start), 'Đang diễn ra');
  assert.equal(campaignStatus({ ...offer, enabled: false }, start), 'Tạm dừng');
  assert.equal(campaignStatus({ ...offer, sold: 20 }, start), 'Hết suất');
  assert.equal(campaignStatus(offer, start, 0), 'Hết hàng');
  assert.equal(campaignStatus(offer, Date.parse(offer.endsAt)), 'Đã kết thúc');
});

test('sale quantity and automatic refresh respect the nearest deadline', () => {
  const product = { stock: 12, isFlashSale: true, flashSaleLimit: 15, flashSaleSold: 4 };
  assert.equal(getPurchasableStock(product), 11);
  assert.equal(getPurchasableStock({ ...product, stock: 7 }), 7);
  assert.equal(getPurchasableStock({ ...product, flashSaleSold: 15 }), 0);
  assert.equal(getPurchasableStock({ ...product, flashSaleSold: 14 }), 1);
  assert.equal(getPurchasableStock({ ...product, flashSaleEndsAt: '2000-01-01' }), 0);
  assert.equal(getPurchasableStock({ ...product, isFlashSale: false }), 12);
  assert.equal(saleRefresh([{ flashSaleEndsAt: offer.endsAt }], Date.parse(offer.endsAt) - 5000), 5100);
});

test('combo and 10% are alternatives for each matched unit, voucher cannot reduce shipping', () => {
  const cart = [{ kind:'PRODUCT', productId:'p', quantity:2, comboId:'c', unitPrice:365000 },
    { kind:'BOOKING', serviceId:'s', unitPrice:220000 }];
  const combos = [{ id:'c', serviceId:'s', productId:'p', comboPrice:499000 }];
  const totals = calculateCartTotals(cart, 'PICKUP_AT_BRANCH', 50000, combos);
  assert.equal(totals.crossSellSavings, 122500);
  assert.equal(totals.finalTotal, 777500);
  assert.equal(calculateCartTotals([{ ...cart[0], quantity:1 }], 'HOME_DELIVERY', 999999).finalTotal, 25000);
});
