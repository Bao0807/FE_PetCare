import type { CartItem, ComboPackage, OrderRecord } from '@common/types';

// Match each unit once. Different combos share stock but are separate cart lines.
export function planReorderProducts(
  items: OrderRecord['productItems'],
  cart: CartItem[],
  combos: ComboPackage[],
  stock: (productId: string) => number
) {
  const available = new Map<string, number>();
  const existing = new Map<string, number>();
  const line = (id: string, combo?: string) => id + '/' + (combo ?? '');
  const activeCombo = (id: string, combo?: string | null) =>
    combo ? combos.find(c => c.id === combo && c.productId === id) : undefined;
  for (const item of items) available.set(item.productId, stock(item.productId));
  for (const item of cart) {
    if (item.kind !== 'PRODUCT' || !available.has(item.productId)) continue;
    const key = line(item.productId, activeCombo(item.productId, item.comboId)?.id);
    existing.set(key, (existing.get(key) ?? 0) + item.quantity);
    available.set(item.productId, Math.max(0, available.get(item.productId)! - item.quantity));
  }
  return items.map(item => {
    const combo = activeCombo(item.productId, item.comboId);
    const key = line(item.productId, combo?.id);
    const inCart = existing.get(key) ?? 0;
    const matched = Math.min(item.quantity, inCart);
    existing.set(key, inCart - matched);
    const remaining = available.get(item.productId) ?? 0;
    const addedQty = Math.min(item.quantity - matched, remaining);
    available.set(item.productId, remaining - addedQty);
    return { item, combo, matched, addedQty };
  });
}

export function hasBookingInCart(booking: OrderRecord['bookings'][number], cart: CartItem[]) {
  return cart.some(item => item.kind === 'BOOKING' && item.serviceId === booking.serviceId
    && item.branchId === booking.branchId && item.bookingDate === booking.bookingDate
    && item.startTime === booking.startTime && item.petInfo.petName === booking.petName);
}
