import type { BookingStatus, OrderStatus } from '@common/constants';
import type { PetBookingInfo } from './booking.types';

export type DeliveryMethod = 'PICKUP_AT_BRANCH' | 'HOME_DELIVERY';
export type PaymentMethod = 'VNPAY' | 'PAY_AT_STORE' | 'COD';
export type FulfillmentStatus = 'PENDING' | 'PREPARING' | 'READY' | 'SHIPPING' | 'DELIVERY_FAILED' | 'DELIVERED' | 'CANCELLED';

export interface ProductCartItem {
  kind: 'PRODUCT';
  id: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  isCrossSell?: boolean;
  comboId?: string;
}

export interface BookingCartItem {
  kind: 'BOOKING';
  id: string;
  serviceId: string;
  serviceSlug: string;
  serviceName: string;
  imageUrl: string;
  branchId: string;
  branchName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  unitPrice: number;
  petInfo: PetBookingInfo;
}

export type CartItem = ProductCartItem | BookingCartItem;

export interface VoucherValidationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  description: string;
  message: string;
}

export interface CheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryMethod: DeliveryMethod;
  pickupBranchId?: string;
  paymentMethod?: PaymentMethod;
  shippingAddress?: string;
  voucherCode?: string;
  expectedTotal?: number;
  productItems: Array<{
    expectedUnitPrice?: number;
    productId: string;
    quantity: number;
    isCrossSell?: boolean;
    comboId?: string;
  }>;
  bookingItems: Array<{
    serviceId: string;
    branchId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    petInfo: PetBookingInfo;
  }>;
  attribution: {
    sessionId: string;
    gaClientId?: string;
    gaSessionId?: string;
    utmSource: string;
    utmMedium?: string;
    utmCampaign?: string;
    refCode?: string;
  };
}

export interface CheckoutResponse {
  orderId: string;
  orderCode: string;
  totalAmount: number;
  vnpayPaymentUrl: string;
  expiresAt?: string | null;
}

export interface OrderRecord {
  orderId: string;
  orderCode: string;
  createdAt: string;
  expiresAt?: string | null;
  status: OrderStatus;
  revenueRecognized?: boolean;
  paymentStatus?: 'UNPAID' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUND_PENDING' | 'REFUNDED';
  fulfillmentStatus?: FulfillmentStatus | null;
  refundStatus?: 'PENDING' | 'REFUNDED' | null;
  cancelReason?: string | null;
  remainingHoldSeconds?: number | null;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  deliveryMethod: DeliveryMethod;
  paymentMethod?: PaymentMethod;
  shippingAddress?: string;
  voucherCode?: string;
  utmSource?: string;
  refCode?: string;
  invoicePdfUrl?: string;
  productItems: Array<{
    productId: string;
    comboId?: string | null;
    slug?: string | null;
    name: string;
    imageUrl?: string | null;
    quantity: number;
    unitPrice: number;
  }>;
  bookings: Array<{
    bookingId: string;
    serviceId?: string;
    serviceSlug?: string | null;
    serviceImageUrl?: string | null;
    branchId?: string;
    unitPrice?: number;
    serviceName: string;
    branchName: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    petName: string;
    status: BookingStatus;
    qrToken: string;
    petType?: PetBookingInfo['petType'] | null;
    petWeightKg?: number | null;
    petNotes?: string | null;
  }>;
}

export interface AffiliateSummary {
  referralCode: string;
  referralUrl: string;
  commissionRate: number;
  totalClicks: number;
  validClicks: number;
  suspiciousClicks: number;
  convertedOrders: number;
  conversionRate: number;
  estimatedCommission: number;
  recentConversions: Array<{
    orderCode: string;
    createdAt: string;
    orderAmount: number;
    commission: number;
    status: OrderStatus;
  }>;
}
