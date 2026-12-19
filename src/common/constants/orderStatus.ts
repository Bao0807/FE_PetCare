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
  | 'COMPLETED'
  | 'CANCELLED';

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  PENDING_PAYMENT: { label: 'Chờ thanh toán', variant: 'warning' },
  PAID: { label: 'Đã thanh toán', variant: 'success' },
  PROCESSING: { label: 'Đang chuẩn bị hàng', variant: 'primary' },
  COMPLETED: { label: 'Hoàn tất', variant: 'success' },
  CANCELLED: { label: 'Đã hủy', variant: 'neutral' },
  FAILED: { label: 'Thanh toán thất bại', variant: 'danger' },
};

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'PROCESSING', 'CANCELLED', 'FAILED'],
  PAID: ['PROCESSING', 'COMPLETED', 'CANCELLED'],
  PROCESSING: ['PAID', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: [],
};

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['IN_SERVICE', 'CANCELLED'],
  IN_SERVICE: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  PENDING_PAYMENT: { label: 'Chờ thanh toán', variant: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận lịch', variant: 'neutral' },
  CHECKED_IN: { label: 'Đã check-in QR', variant: 'primary' },
  IN_SERVICE: { label: 'Đang thực hiện', variant: 'primary' },
  COMPLETED: { label: 'Hoàn thành dịch vụ', variant: 'success' },
  CANCELLED: { label: 'Đã hủy lịch', variant: 'neutral' },
};
