import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderActions, orderLabel, paymentLabel, productAction, matchesOrderStatus } from '../src/common/constants/orderStatus.ts';
import { reviewSchema, serializeSchema } from '../src/common/components/seo/reviewSchema.ts';

test('cash collection becomes available at check-in, independently of service progress', () => {
  const order = { status: 'PROCESSING', paymentMethod: 'PAY_AT_STORE', bookings: [{ status: 'CONFIRMED' }] };
  assert.equal(orderLabel(order), 'Chờ khách đến');
  assert.deepEqual(orderActions(order), ['CANCELLED']);
  const arrived = { ...order, bookings: [{ status: 'CHECKED_IN' }] };
  assert.deepEqual(orderActions(arrived), ['PAID']);
  const paid = { ...arrived, revenueRecognized: true };
  assert.equal(paymentLabel(paid), 'Đã thanh toán');
  assert.equal(orderLabel(paid), 'Đã tiếp nhận thú cưng');
  assert.deepEqual(orderActions(paid), []);
  assert.equal(matchesOrderStatus(paid, 'PAID'), true);
  assert.equal(orderLabel({ ...paid, bookings: [{ status: 'READY_FOR_PICKUP' }] }), 'Chờ khách đến đón');
});

test('delivery combines COD confirmation, pickup needs its own cash collection', () => {
  const shipping = { status: 'PROCESSING', paymentMethod: 'COD', fulfillmentStatus: 'SHIPPING', bookings: [] };
  assert.equal(productAction(shipping).action, 'DELIVER_AND_COLLECT');
  assert.deepEqual(orderActions(shipping), []);
  assert.equal(productAction({ ...shipping, paymentMethod: 'VNPAY', revenueRecognized: true }).action, 'DELIVERED');
  const counter = { ...shipping, fulfillmentStatus: 'READY', paymentMethod: 'PAY_AT_STORE' };
  assert.deepEqual(orderActions(counter), ['PAID', 'CANCELLED']);
  assert.deepEqual(orderActions({ ...counter, revenueRecognized: true }), []);
  assert.equal(productAction({ ...counter, status: 'CANCELLED' }), null);
  assert.equal(orderLabel({ ...counter, refundStatus: 'PENDING' }), 'Chờ hoàn tiền');
});

test('an outstanding service or product remains visible after the other half of a combo is delivered', () => {
  const combo = { status: 'PROCESSING', paymentMethod: 'VNPAY', revenueRecognized: true,
    fulfillmentStatus: 'READY', bookings: [{ status: 'COMPLETED' }] };
  assert.equal(orderLabel(combo), 'Sẵn sàng nhận hàng');
  assert.equal(orderLabel({ ...combo, fulfillmentStatus: 'DELIVERED', bookings: [{ status: 'CONFIRMED' }] }), 'Chờ khách đến');
  assert.deepEqual(orderActions(combo), []);
});

test('review markup includes verified reviews and omits demonstration and unverified entries', () => {
  const verified = {
    authorName: 'Người mua', rating: 5, comment: 'Đóng gói kỹ.',
    verifiedPurchase: true, createdAt: '2026-12-28T09:00:00',
  };
  const result = reviewSchema([
    verified,
    { ...verified, comment: '[Mô phỏng] Khách mẫu' },
    { ...verified, verifiedPurchase: false },
  ]);
  assert.equal(result.aggregateRating.reviewCount, 1);
  assert.equal(result.review[0].datePublished, '2026-12-28');
  assert.equal(result.review[0].reviewBody, verified.comment);
  assert.deepEqual(reviewSchema([]), {});
});

test('structured-data serialization escapes HTML delimiters without altering review text', () => {
  const review = { comment: 'Chó & mèo <3' };
  const serialized = serializeSchema(review);
  assert.doesNotMatch(serialized, /[<>&]/);
  assert.deepEqual(JSON.parse(serialized), review);
});
