export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'IN_SERVICE' | 'COMPLETED' | 'CANCELLED';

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

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  CONFIRMED: { label: 'Đã xác nhận lịch', variant: 'primary' },
  CHECKED_IN: { label: 'Đã check-in QR', variant: 'success' },
  IN_SERVICE: { label: 'Đang thực hiện', variant: 'primary' },
  COMPLETED: { label: 'Hoàn thành dịch vụ', variant: 'success' },
  CANCELLED: { label: 'Đã hủy lịch', variant: 'neutral' },
};
