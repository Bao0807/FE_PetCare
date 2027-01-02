import type { BookingStatus, OrderStatus } from '@common/constants';
import type { UserRole } from './auth.types';
import type { PetType, ProductCategory, ServiceCategory } from './catalog.types';
import type { OrderRecord } from './order.types';

export interface VoucherRule {
  code: string;
  description: string;
  minSubtotal: number;
  discountPercent?: number;
  maxDiscount?: number;
  flatDiscount?: number;
  active: boolean;
  usageCount: number;
  usageLimit?: number | null;
  perCustomer?: number | null;
  newCustomerOnly?: boolean;
  stackable?: boolean;
  expiresAt?: string;
}

export interface AdminOrderRecord extends OrderRecord {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerId?: string;
  branchId?: string;
  branchName?: string;
  revenueRecognized?: boolean;
  trackingSessionId?: string;
}

export interface ProductUpsertPayload {
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  petType: PetType;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl: string;
  imageObjectKey?: string | null;
  shortDescription: string;
  description: string;
  isFlashSale: boolean;
  flashSaleLimit?: number;
}

export interface ServiceUpsertPayload {
  name: string;
  category: ServiceCategory;
  petType: PetType;
  durationMinutes: number;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  imageObjectKey?: string | null;
  shortDescription: string;
  description: string;
  reminderCycleDays?: number | null;
  branchIds: string[];
}

export interface VoucherUpsertPayload {
  code: string;
  description: string;
  minSubtotal: number;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  maxDiscount?: number;
  active: boolean;
  usageLimit?: number | null;
  perCustomer?: number | null;
  newCustomerOnly?: boolean;
  stackable?: boolean;
  expiresAt?: string;
}

export type PeriodType = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'CUSTOM';

export type Granularity =
  | 'HOUR'
  | 'THREE_HOURS'
  | 'DAY'
  | 'WEEK'
  | 'MONTH'
  | 'QUARTER'
  | 'YEAR';

export interface TimeFilter {
  periodType: PeriodType;
  anchorDate: string; // YYYY-MM-DD (Asia/Ho_Chi_Minh)
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  granularity: Granularity;
}

export type AnalyticsOrderSegment = 'ALL' | 'CROSS_SELL' | 'BOOKING_ONLY' | 'PRODUCT_ONLY';

export interface AnalyticsFilter extends TimeFilter {
  branchId: string; // 'ALL' or branch id
  utmSource: string; // 'ALL' or utm_source
  category?: string; // 'ALL' or ProductCategory / ServiceCategory
  segment?: AnalyticsOrderSegment; // 'ALL' or cross-filter from CrossSellChart
}

export interface RevenuePoint {
  periodKey: string;
  label: string;
  fullLabel: string;
  periodStart: string;
  periodEnd: string;
  revenue: number | null;
  orders: number | null;
  productRevenue: number | null;
  serviceRevenue: number | null;
  // Older API versions omit the payment breakdown.
  vnpayRevenue?: number | null;
  storeRevenue?: number | null;
  codRevenue?: number | null;
  avgOrderValue: number | null;
  crossSellOrders: number | null;
  growthPct: number | null;
}

export interface MonthlyRevenuePoint {
  monthKey: string; // YYYY-MM
  label: string; // Thg 07/26
  revenue: number;
  orders: number;
  crossSellOrders: number;
  avgOrderValue: number;
}

export interface TimeSlotHeatmapCell {
  branchId: string;
  branchShortName: string;
  startTime: string;
  bookings: number;
  capacity: number;
  held?: number;
  utilizationPct: number;
  revenue: number;
}

export interface CrossSellBreakdownItem {
  segment: 'BOOKING_ONLY' | 'PRODUCT_ONLY' | 'CROSS_SELL';
  label: string;
  orders: number;
  revenue: number;
  avgOrderValue: number;
  sharePct: number;
}

export interface ClvSegmentItem {
  tier: string;
  customers: number;
  avgClv: number;
  totalRevenue: number;
  revenueSharePct: number;
}

export interface UtmAttributionItem {
  utmSource: string;
  label: string;
  visits: number;
  convertedSessions: number;
  orders: number;
  revenue: number;
  conversionRate: number;
}

export interface SafetyMonthlyPoint {
  monthKey: string;
  label: string;
  failedPayments: number;
  cancelledOrders: number;
  suspiciousClicks: number;
  authAlerts: number;
}

export interface SafetyAlertItem {
  id: string;
  timestamp: string;
  severity: 'danger' | 'warning' | 'neutral';
  category: 'PAYMENT' | 'CANCEL' | 'CLICK_FRAUD' | 'AUTH';
  branchId?: string;
  title: string;
  detail: string;
}

export interface TopPerformerItem {
  id: string;
  name: string;
  units: number;
  revenue: number;
  sharePct: number;
  stock?: number;
}

export interface CategoryMixItem {
  categoryKey: string;
  label: string;
  kind: 'PRODUCT' | 'SERVICE';
  units: number;
  revenue: number;
  sharePct: number;
}

export interface BranchDistributionItem {
  branchId: string;
  name: string;
  shortName: string;
  city: string;
  district: string;
  lat: number | null;
  lng: number | null;
  orders: number;
  bookings: number;
  revenue: number;
  productRevenue?: number;
  serviceRevenue?: number;
  avgUtilizationPct: number;
  sharePct: number;
}

export interface AdminActionItems {
  pendingOrders: number;
  processingOrders: number;
  lowStockProducts: number;
  outOfStockProducts: number;
}

export type FunnelStageKey = 'visit' | 'view' | 'intent' | 'checkout' | 'purchase';

export interface ConversionFunnel {
  stages: Array<{
    key: FunnelStageKey;
    sessions: number;
    conversionPct: number;
    dropOffPct: number;
  }>;
  overallConversionPct: number;
  convertedSessions?: number;
  purchaseRatePct?: number;
}

export interface AdminAnalyticsOverview {
  funnel?: ConversionFunnel;
  kpis: {
    totalRevenue: number;
    processingOrderValue: number | null;
    previousRevenue: number;
    revenueGrowthPct: number | null;
    revenueGrowthLabel: string;
    totalOrders: number;
    completedOrders: number;
    bookingCustomers?: number;
    mixedCustomers?: number;
    accessoryCustomers?: number;
    mixedOrderSharePct?: number;
    avgPeriodSpend?: number;
    bookedSlots?: number;
    slotCapacity?: number;
    crossSellRatePct: number;
    crossSellAovLiftPct: number;
    avgUtilizationPct: number;
    avgClv: number;
  };
  actionItems: AdminActionItems;
  topProducts: TopPerformerItem[];
  slowProducts?: TopPerformerItem[];
  topServices: TopPerformerItem[];
  slowServices?: TopPerformerItem[];
  monthlyTrend: MonthlyRevenuePoint[];
  revenueSeries: RevenuePoint[];
  resolvedPeriodType?: PeriodType;
  resolvedAnchorDate?: string;
  resolvedStartDate?: string;
  resolvedEndDate?: string;
  resolvedGranularity?: Granularity;
  legacyBackendDetected?: boolean;
  categoryMix?: CategoryMixItem[];
  branchDistribution?: BranchDistributionItem[];
  fulfillmentSla?: FulfillmentMonthPoint[];
  customerRetention?: CustomerRetentionPoint[];
  heatmapSlots: string[];
  heatmapBranches: Array<{ branchId: string; branchShortName: string }>;
  heatmapCells: TimeSlotHeatmapCell[];
  crossSell: CrossSellBreakdownItem[];
  clvSegments: ClvSegmentItem[];
  utmAttribution: UtmAttributionItem[];
  safety: {
    paymentFailRatePct: number;
    abnormalCancelRatePct: number;
    previousCancelRatePct: number | null;
    cancellationSpike: boolean;
    totalOrders: number;
    failedOrders: number;
    cancelledOrders: number;
    blockedClicks: number;
    authAnomalies: number;
    monthlyTrend: SafetyMonthlyPoint[];
    recentAlerts: SafetyAlertItem[];
  };
}

export interface AdminOrderFilter {
  search?: string;
  status?: OrderStatus | 'ALL';
  paymentMethod?: 'ALL' | 'VNPAY' | 'PAY_AT_STORE' | 'COD';
  branchId?: string;
  utmSource?: string;
  category?: string;
  from?: string;
  to?: string;
  segment?: AnalyticsOrderSegment;
}

export interface UpdateBookingStatusPayload {
  orderId: string;
  bookingId: string;
  status: BookingStatus;
}

export interface SecurityAuditLogItem {
  id: string;
  userId?: string | null;
  action: string;
  ipAddress: string;
  status: string;
  isAnomalous: boolean;
  details?: string | null;
  createdAt: string;
}

export interface FulfillmentMonthPoint {
  monthKey: string;
  label: string;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  total: number;
  slaPct: number;
}

export interface CustomerRetentionPoint {
  monthKey: string;
  label: string;
  newCustomers: number;
  returningCustomers: number;
  uniqueCustomers: number;
  repeatRatePct: number;
}

export interface MonthlyChannelPoint {
  monthKey: string;
  label: string;
  productRevenue: number;
  serviceRevenue: number;
  orders: number;
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  branchId?: string | null;
  branchName?: string | null;
  referralCode: string;
  active: boolean;
  createdAt: string;
  checkinCount: number;
  orderCount: number;
}

export interface AdminUserFilter {
  search?: string;
  role?: UserRole | 'ALL';
  branchId?: string;
}

export interface AdminUserCreatePayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  branchId?: string | null;
  active?: boolean;
}

export interface AdminUserUpdatePayload {
  fullName: string;
  phone: string;
  role: UserRole;
  branchId?: string | null;
  newPassword?: string;
  active: boolean;
}
