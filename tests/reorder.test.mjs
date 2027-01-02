import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasBookingInCart, planReorderProducts } from '../src/features/account/utils/reorder.ts';

const item = { productId: 'p1', quantity: 2 };
const line = { ...item, kind: 'PRODUCT' };
const combo = { id: 'c1', productId: 'p1', serviceId: 's1' };

test('reordering after cancelled checkout only fills missing quantities', () => {
  for (const [quantity, missing] of [[1, 1], [2, 0], [3, 0]]) {
    const [plan] = planReorderProducts([item], [{ ...line, quantity }], [], () => 10);
    assert.equal(plan.addedQty, missing);
  }
});

test('active combos keep their ID and share available stock with standard lines', () => {
  const lines = [{ ...item, comboId: combo.id }, item];
  const plans = planReorderProducts(lines, [line], [combo], () => 3);
  assert.equal(plans[0].combo.id, combo.id);
  assert.deepEqual(plans.map(p => p.addedQty), [1, 0]);
  assert.deepEqual(plans.map(p => p.matched), [0, 2]);
});

test('retired or changed combos do not duplicate the product already in the cart', () => {
  const old = { ...item, comboId: combo.id };
  const plans = planReorderProducts([old, item], [{ ...line, comboId: combo.id }],
    [{ ...combo, productId: 'other' }], () => 4);
  assert.equal(plans[0].combo, undefined);
  assert.deepEqual(plans.map(p => p.addedQty), [0, 2]);
});

test('only the same appointment for the same pet is reused', () => {
  const booking = { serviceId: 's1', branchId: 'b1', bookingDate: '2027-02-03', startTime: '10:00', petName: 'Milo' };
  const cart = [{ ...booking, kind: 'BOOKING', petInfo: { petName: 'Milo' } }];
  assert.equal(hasBookingInCart(booking, cart), true);
  assert.equal(hasBookingInCart({ ...booking, petName: 'Kem' }, cart), false);
  assert.equal(hasBookingInCart({ ...booking, startTime: '11:00' }, cart), false);
});
