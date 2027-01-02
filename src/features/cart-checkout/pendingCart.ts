import type { CartItem } from '@common/types';
import { useCartStore } from '@stores/cart.store';

function snapshot(items: CartItem[]) {
  return JSON.stringify([useCartStore.getState().activeUserId, items.map(i =>
    [i.id, i.kind === 'PRODUCT' ? i.quantity : i.startTime, i.unitPrice])]);
}

const key = 'petcare_pending_cart';

export function rememberCheckout(orderId: string, items: CartItem[]) {
  try { sessionStorage.setItem(key, JSON.stringify([orderId, snapshot(items)])); }
  catch { /* Preserve the cart if storage is blocked. */ }
}

export function clearPurchasedCart(orderId: string) {
  try {
    const stored = sessionStorage.getItem(key);
    if (!stored) return;
    const [id, previous] = JSON.parse(stored);
    if (id !== orderId) return;
    sessionStorage.removeItem(key);
    const cart = useCartStore.getState();
    if (previous === snapshot(cart.items)) cart.clearCart();
  } catch { /* A stale callback must never wipe a newer cart. */ }
}
