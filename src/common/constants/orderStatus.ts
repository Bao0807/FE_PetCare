import type { OrderRecord, FulfillmentStatus } from '../types/order.types';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export type BookingStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_SERVICE'
  | 'READY_FOR_PICKUP'
  | 'NO_SHOW'
  | 'COMPLETED'
  | 'CANCELLED';

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  PENDING_PAYMENT: { label: 'Chờ thanh toán', variant: 'warning' },
  PAID: { label: 'Đã thanh toán', variant: 'success' },
  PROCESSING: { label: 'Đang xử lý', variant: 'primary' },
  COMPLETED: { label: 'Hoàn tất', variant: 'success' },
  CANCELLED: { label: 'Đã hủy', variant: 'neutral' },
  FAILED: { label: 'Thanh toán thất bại', variant: 'danger' },
};

export function orderActions(order: OrderRecord): OrderStatus[] {
  const actions: OrderStatus[] = [];
  if (canCollectAtCounter(order)) actions.push('PAID');
  if (canCancelOrder(order)) actions.push('CANCELLED');
  if (productAction(order)?.action === 'PROCESSING') actions.push('PROCESSING');
  return actions;
}

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING_PAYMENT: [],
  CONFIRMED: [],
  CHECKED_IN: ['IN_SERVICE'],
  IN_SERVICE: ['READY_FOR_PICKUP'],
  READY_FOR_PICKUP: ['COMPLETED'],
  NO_SHOW: [],
  COMPLETED: [],
  CANCELLED: [],
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  PENDING_PAYMENT: { label: 'Chờ thanh toán', variant: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận lịch', variant: 'neutral' },
  CHECKED_IN: { label: 'Đã tiếp nhận thú cưng', variant: 'primary' },
  IN_SERVICE: { label: 'Đang thực hiện dịch vụ', variant: 'primary' },
  READY_FOR_PICKUP: { label: 'Chờ khách đến đón', variant: 'warning' },
  NO_SHOW: { label: 'Khách vắng hẹn', variant: 'danger' },
  COMPLETED: { label: 'Đã bàn giao thú cưng', variant: 'success' },
  CANCELLED: { label: 'Đã hủy lịch', variant: 'neutral' },
};

export const paymentNames = {
  PAY_AT_STORE: 'Tiền mặt tại quầy',
  COD: 'COD',
  VNPAY: 'VNPay',
};

export const deliveryLabels: Record<FulfillmentStatus, string> = {
  PENDING: 'Chờ xác nhận',
  PREPARING: 'Đang chuẩn bị hàng',
  SHIPPING: 'Đang giao',
  READY: 'Sẵn sàng nhận hàng',
  DELIVERED: 'Giao thành công',
  DELIVERY_FAILED: 'Giao thất bại',
  CANCELLED: 'Đã hủy',
};

export function paid(order: OrderRecord) {
  if (order.paymentStatus) return order.paymentStatus === 'PAID';
  return order.revenueRecognized ?? ['PAID', 'COMPLETED'].includes(order.status);
}

export function paymentLabel(order: OrderRecord) {
  if (order.refundStatus) return order.refundStatus === 'PENDING' ? 'Chờ xác nhận hoàn tiền' : 'Đã hoàn tiền';
  if (order.paymentStatus === 'REFUND_PENDING') return 'Chờ xác nhận hoàn tiền';
  if (order.paymentStatus === 'REFUNDED') return 'Đã hoàn tiền';
  if (paid(order)) return 'Đã thanh toán';
  if (order.status === 'CANCELLED') return 'Đã hủy thanh toán';
  return order.status === 'FAILED' ? 'Thanh toán thất bại' : 'Chưa thanh toán';
}

export function orderLabel(order: OrderRecord) {
  if (order.refundStatus) return paymentLabel(order);
  if (!['PROCESSING', 'PAID'].includes(order.status)) return ORDER_STATUS_META[order.status].label;
  const delivery = order.fulfillmentStatus;
  const active = order.bookings.filter(b => !['CANCELLED', 'COMPLETED'].includes(b.status));
  if (delivery === 'DELIVERY_FAILED' || active.some(b => b.status === 'NO_SHOW')) {
    return delivery === 'DELIVERY_FAILED' ? deliveryLabels[delivery] : 'Khách vắng hẹn';
  }
  if (delivery && delivery !== 'DELIVERED') {
    return active.length ? 'Đang xử lý' : deliveryLabels[delivery];
  }
  if (!active.length) return paid(order) ? 'Đang xử lý' : 'Chờ thu tiền';
  const current = active.find(b => b.status === 'IN_SERVICE') ??
    active.find(b => b.status === 'READY_FOR_PICKUP') ??
    active.find(b => b.status === 'CHECKED_IN') ?? active[0];
  return current.status === 'CONFIRMED' ? 'Chờ khách đến' : BOOKING_STATUS_META[current.status].label;
}

export function getRemainingHoldSeconds(
  order: Pick<OrderRecord, 'status' | 'expiresAt' | 'remainingHoldSeconds'>,
  nowMs = Date.now(),
  syncedAtMs?: number
): number {
  if (order.status !== 'PENDING_PAYMENT') return 0;
  if (typeof order.remainingHoldSeconds === 'number') {
    const elapsed = syncedAtMs ? Math.max(0, Math.floor((nowMs - syncedAtMs) / 1000)) : 0;
    return Math.max(0, order.remainingHoldSeconds - elapsed);
  }
  if (!order.expiresAt) return 0;
  const endMs = Date.parse(order.expiresAt);
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.ceil((endMs - nowMs) / 1000));
}

export function canContinueVnpayPayment(
  order: Pick<OrderRecord, 'status' | 'paymentMethod' | 'expiresAt' | 'remainingHoldSeconds'>,
  nowMs = Date.now(),
  syncedAtMs?: number
): boolean {
  return (
    order.status === 'PENDING_PAYMENT' &&
    (order.paymentMethod ?? 'VNPAY') === 'VNPAY' &&
    getRemainingHoldSeconds(order, nowMs, syncedAtMs) > 0
  );
}

export function isExpiredPendingOrder(
  order: Pick<OrderRecord, 'status' | 'cancelReason' | 'expiresAt' | 'remainingHoldSeconds'>,
  nowMs = Date.now(),
  syncedAtMs?: number
): boolean {
  if (order.status === 'CANCELLED' && order.cancelReason === 'EXPIRED_5M_UNPAID') return true;
  if (order.status !== 'PENDING_PAYMENT') return false;
  if (typeof order.remainingHoldSeconds !== 'number' && !order.expiresAt) return false;
  return getRemainingHoldSeconds(order, nowMs, syncedAtMs) <= 0;
}

export function canConfirmSimulatedRefund(
  order: Pick<OrderRecord, 'status' | 'paymentMethod' | 'refundStatus' | 'paymentStatus'>
): boolean {
  return (
    ['CANCELLED', 'FAILED'].includes(order.status) &&
    (order.paymentMethod ?? 'VNPAY') === 'VNPAY' &&
    (order.refundStatus === 'PENDING' || order.paymentStatus === 'REFUND_PENDING')
  );
}

export function canCancelOrder(order: OrderRecord) {
  if (!['PENDING_PAYMENT', 'PAID', 'PROCESSING'].includes(order.status)) return false;
  if (['SHIPPING', 'DELIVERED', 'DELIVERY_FAILED'].includes(order.fulfillmentStatus ?? '')) return false;
  if (!order.bookings.every(b => ['CONFIRMED', 'PENDING_PAYMENT', 'NO_SHOW', 'CANCELLED'].includes(b.status))) {
    return false;
  }
  const method = order.paymentMethod ?? 'VNPAY';
  return method === 'VNPAY' || !paid(order);
}

export function productAction(order: OrderRecord) {
  if (!['PAID', 'PROCESSING'].includes(order.status)) return null;
  switch (order.fulfillmentStatus) {
    case 'PENDING': return { action: 'PROCESSING', label: 'Xác nhận đơn' };
    case 'PREPARING': return order.deliveryMethod === 'HOME_DELIVERY'
      ? { action: 'SHIPPING', label: 'Bắt đầu giao hàng' }
      : { action: 'READY', label: 'Báo sẵn sàng nhận' };
    case 'SHIPPING': return order.paymentMethod === 'COD' && !paid(order)
      ? { action: 'DELIVER_AND_COLLECT', label: 'Xác nhận đã giao và thu tiền' }
      : { action: 'DELIVERED', label: 'Giao thành công' };
    case 'READY': return { action: 'DELIVERED', label: 'Xác nhận khách đã lấy' };
    default: return null;
  }
}

export function canCollectAtCounter(order: OrderRecord) {
  return order.paymentMethod === 'PAY_AT_STORE' && order.status === 'PROCESSING' && !paid(order)
    && (order.fulfillmentStatus === 'READY'
      || order.bookings.some(b => ['CHECKED_IN', 'IN_SERVICE', 'READY_FOR_PICKUP', 'COMPLETED'].includes(b.status)));
}

export function matchesOrderStatus(order: OrderRecord, status: OrderStatus | 'ALL') {
  if (status === 'ALL') return true;
  if (status === 'PAID') return paid(order);
  if (status === 'PROCESSING') return order.status === 'PROCESSING' || order.status === 'PAID';
  return order.status === status;
}
