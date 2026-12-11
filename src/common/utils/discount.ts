import type { CartItem, DeliveryMethod } from '@common/types';

export const STANDARD_SHIPPING_FEE = 25000;
export const FREE_SHIPPING_THRESHOLD = 499000;
export const CROSS_SELL_DISCOUNT_RATE = 0.1;

export interface CartTotals {
  productSubtotal: number;
  bookingSubtotal: number;
  subtotal: number;
  crossSellSavings: number;
  shippingFee: number;
  voucherDiscount: number;
  finalTotal: number;
  hasBooking: boolean;
  hasProduct: boolean;
  isCrossSellOrder: boolean;
}

export function calculateCartTotals(
  items: CartItem[],
  deliveryMethod: DeliveryMethod,
  voucherDiscount = 0
): CartTotals {
  let productSubtotal = 0;
  let bookingSubtotal = 0;

  for (const item of items) {
    if (item.kind === 'PRODUCT') {
      productSubtotal += item.unitPrice * item.quantity;
    } else {
      bookingSubtotal += item.unitPrice;
    }
  }

  const hasBooking = bookingSubtotal > 0;
  const hasProduct = productSubtotal > 0;
  const isCrossSellOrder = hasBooking && hasProduct;

  const crossSellSavings = isCrossSellOrder
    ? Math.round(productSubtotal * CROSS_SELL_DISCOUNT_RATE)
    : 0;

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
    crossSellSavings,
    shippingFee,
    voucherDiscount: safeVoucher,
    finalTotal,
    hasBooking,
    hasProduct,
    isCrossSellOrder,
  };
}
