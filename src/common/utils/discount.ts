import type { CartItem, ComboPackage, DeliveryMethod, Product } from '@common/types';

export const STANDARD_SHIPPING_FEE = 25000;
export const FREE_SHIPPING_THRESHOLD = 499000;
export const CROSS_SELL_DISCOUNT_RATE = 0.1;

export function getPurchasableStock(
  product: Pick<Product, 'stock' | 'isFlashSale' | 'flashSaleSold' | 'flashSaleLimit' | 'flashSaleEndsAt'>
): number {
  const baseStock = Math.max(0, product.stock);
  if (product.isFlashSale && typeof product.flashSaleLimit === 'number' && product.flashSaleLimit > 0) {
    const sold = Math.max(0, product.flashSaleSold ?? 0);
    if (product.flashSaleEndsAt && Date.parse(product.flashSaleEndsAt) <= Date.now()) return 0;
    return Math.min(baseStock, Math.max(0, product.flashSaleLimit - sold));
  }
  return baseStock;
}

export interface CartTotals {
  productSubtotal: number;
  bookingSubtotal: number;
  subtotal: number;
  comboSavings: number;
  crossSellSavings: number;
  hasActiveCombo: boolean;
  shippingFee: number;
  voucherDiscount: number;
  finalTotal: number;
  hasBooking: boolean;
  hasProduct: boolean;
  isCrossSellOrder: boolean;
}

export function computeComboProductSavings(
  combo: ComboPackage,
  servicePrice: number,
  productPrice: number
): number {
  const grossSavings = servicePrice + productPrice - combo.comboPrice;
  const standardCrossSellSavings = Math.round(productPrice * CROSS_SELL_DISCOUNT_RATE);
  return grossSavings > standardCrossSellSavings ? grossSavings : 0;
}

export function calculateCartTotals(
  items: CartItem[],
  deliveryMethod: DeliveryMethod,
  voucherDiscount = 0,
  combos: ComboPackage[] = []
): CartTotals {
  let productSubtotal = 0;
  let bookingSubtotal = 0;
  const bookingsByServiceId = new Map<string, number[]>();

  for (const item of items) {
    if (item.kind === 'PRODUCT') {
      productSubtotal += item.unitPrice * item.quantity;
    } else {
      bookingSubtotal += item.unitPrice;
      const queue = bookingsByServiceId.get(item.serviceId) ?? [];
      queue.push(item.unitPrice);
      bookingsByServiceId.set(item.serviceId, queue);
    }
  }

  const hasBooking = items.some((i) => i.kind === 'BOOKING');
  const hasProduct = items.some((i) => i.kind === 'PRODUCT');
  const isCrossSellOrder = hasBooking && hasProduct;

  let comboSavings = 0;
  let regularCrossSellProductSubtotal = 0;

  for (const item of items) {
    if (item.kind !== 'PRODUCT') continue;

    const matchedCombo = item.comboId
      ? combos.find((c) => c.id === item.comboId && c.productId === item.productId)
      : undefined;
    const serviceQueue = matchedCombo ? bookingsByServiceId.get(matchedCombo.serviceId) : undefined;

    if (matchedCombo && serviceQueue && serviceQueue.length > 0) {
      let remainingItemQty = item.quantity;
      while (remainingItemQty > 0 && serviceQueue.length > 0) {
        const srvPrice = serviceQueue.shift()!;
        const pairComboSavings = computeComboProductSavings(matchedCombo, srvPrice, item.unitPrice);
        if (pairComboSavings > 0) {
          comboSavings += pairComboSavings;
        } else {
          regularCrossSellProductSubtotal += item.unitPrice;
        }
        remainingItemQty -= 1;
      }
      if (remainingItemQty > 0) {
        regularCrossSellProductSubtotal += remainingItemQty * item.unitPrice;
      }
    } else {
      regularCrossSellProductSubtotal += item.unitPrice * item.quantity;
    }
  }

  const regularCrossSellSavings = isCrossSellOrder
    ? Math.round(regularCrossSellProductSubtotal * CROSS_SELL_DISCOUNT_RATE)
    : 0;

  const crossSellSavings = comboSavings + regularCrossSellSavings;
  const hasActiveCombo = comboSavings > 0;

  const subtotal = productSubtotal + bookingSubtotal;
  const shippingFee =
    !hasProduct || deliveryMethod === 'PICKUP_AT_BRANCH' || productSubtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;

  const safeVoucher = Math.min(Math.max(0, voucherDiscount), Math.max(0, subtotal - crossSellSavings));
  const finalTotal = Math.max(0, subtotal - crossSellSavings - safeVoucher + shippingFee);

  return {
    productSubtotal,
    bookingSubtotal,
    subtotal,
    comboSavings,
    crossSellSavings,
    hasActiveCombo,
    shippingFee,
    voucherDiscount: safeVoucher,
    finalTotal,
    hasBooking,
    hasProduct,
    isCrossSellOrder,
  };
}

// Poll for changes and refresh at the earliest active deadline without spinning on expired sales.
export function saleRefresh(products: Product[] = [], now = Date.now()) {
  return products.reduce((wait, product) => {
    if (product.isFlashSale === false) return wait;
    const end = product.flashSaleEndsAt ? Date.parse(product.flashSaleEndsAt) : NaN;
    if (!Number.isFinite(end) || end <= now) return wait;
    return Math.min(wait, Math.max(1000, end - now + 100));
  }, 30_000);
}
