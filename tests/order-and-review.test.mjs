import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canCancelOrder,
  canConfirmSimulatedRefund,
  canContinueVnpayPayment,
  deliveryLabels,
  orderActions,
  orderLabel,
  paymentLabel,
  productAction,
  matchesOrderStatus,
} from '../src/common/constants/orderStatus.ts';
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

test('delivery completes in 3 steps without failure/return, COD combines collect & handover', () => {
  const preparing = { status: 'PROCESSING', paymentMethod: 'COD', deliveryMethod: 'HOME_DELIVERY', fulfillmentStatus: 'PREPARING', bookings: [] };
  assert.equal(canCancelOrder(preparing), true);
  assert.equal(productAction(preparing).action, 'SHIPPING');

  const shipping = { ...preparing, fulfillmentStatus: 'SHIPPING' };
  assert.equal(productAction(shipping).action, 'DELIVER_AND_COLLECT');
  assert.equal(canCancelOrder(shipping), false);
  assert.deepEqual(orderActions(shipping), []);

  const vnpayShipping = { ...shipping, paymentMethod: 'VNPAY', revenueRecognized: true };
  assert.equal(productAction(vnpayShipping).action, 'DELIVERED');
  assert.equal(productAction(vnpayShipping).label, 'Giao thành công');
  assert.equal(deliveryLabels.DELIVERED, 'Giao thành công');
  assert.equal(productAction({ ...shipping, fulfillmentStatus: 'DELIVERY_FAILED' }), null);

  const counterReady = { status: 'PROCESSING', deliveryMethod: 'PICKUP_AT_BRANCH', fulfillmentStatus: 'READY', paymentMethod: 'PAY_AT_STORE', bookings: [] };
  assert.deepEqual(orderActions(counterReady), ['PAID', 'CANCELLED']);
  assert.deepEqual(orderActions({ ...counterReady, revenueRecognized: true }), []);
  assert.equal(productAction({ ...counterReady, status: 'CANCELLED' }), null);
  assert.equal(orderLabel({ ...counterReady, refundStatus: 'PENDING' }), 'Chờ xác nhận hoàn tiền');
});

test('VNPAY prepaid follows same handover/checkin limit and supports continue/refund helpers', () => {
  const prepaidPreparing = { status: 'PAID', paymentMethod: 'VNPAY', deliveryMethod: 'HOME_DELIVERY', fulfillmentStatus: 'PREPARING', revenueRecognized: true, bookings: [{ status: 'CONFIRMED' }] };
  assert.equal(canCancelOrder(prepaidPreparing), true);
  assert.equal(canCancelOrder({ ...prepaidPreparing, fulfillmentStatus: 'SHIPPING' }), false);
  assert.equal(canCancelOrder({ ...prepaidPreparing, bookings: [{ status: 'CHECKED_IN' }] }), false);

  const pickupVnpayReady = { status: 'PAID', paymentMethod: 'VNPAY', deliveryMethod: 'PICKUP_AT_BRANCH', fulfillmentStatus: 'READY', revenueRecognized: true, bookings: [] };
  assert.equal(canCancelOrder(pickupVnpayReady), true);
  assert.equal(canCancelOrder({ ...pickupVnpayReady, fulfillmentStatus: 'DELIVERED' }), false);

  const pendingHold = { status: 'PENDING_PAYMENT', paymentMethod: 'VNPAY', remainingHoldSeconds: 120 };
  assert.equal(canContinueVnpayPayment(pendingHold, 1000, 1000), true);
  assert.equal(canContinueVnpayPayment(pendingHold, 125_000, 1000), false);

  const awaitingRefund = { status: 'CANCELLED', paymentMethod: 'VNPAY', refundStatus: 'PENDING' };
  assert.equal(canConfirmSimulatedRefund(awaitingRefund), true);
  assert.equal(canConfirmSimulatedRefund({ ...awaitingRefund, refundStatus: 'REFUNDED' }), false);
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
