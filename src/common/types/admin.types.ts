import type { BookingStatus, OrderStatus } from '@common/constants';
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
  expiresAt?: string;
}

export interface AdminOrderRecord extends OrderRecord {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerId?: string;
  branchId?: string;
  branchName?: string;
  isHistoricalSeed?: boolean;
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
  expiresAt?: string;
}

export type AnalyticsRange = '30d' | '90d' | '180d' | 'all';

export interface AnalyticsFilter {
  range: AnalyticsRange;
  branchId: string; // 'ALL' or branch id
  utmSource: string; // 'ALL' or utm_source
  category?: string; // 'ALL' or ProductCategory / ServiceCategory
  selectedMonth?: string; // 'YYYY-MM' from cross-filtering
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
  lat: number;
  lng: number;
  orders: number;
  bookings: number;
  revenue: number;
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
}

export interface AdminAnalyticsOverview {
  funnel?: ConversionFunnel;
  kpis: {
    totalRevenue: number;
    revenueGrowthPct: number;
    revenueGrowthLabel: string;
    totalOrders: number;
    completedOrders: number;
    crossSellRatePct: number;
    crossSellAovLiftPct: number;
    avgUtilizationPct: number;
    avgClv: number;
  };
  actionItems: AdminActionItems;
  topProducts: TopPerformerItem[];
  topServices: TopPerformerItem[];
  monthlyTrend: MonthlyRevenuePoint[];
  heatmapSlots: string[];
  heatmapBranches: Array<{ branchId: string; branchShortName: string }>;
  heatmapCells: TimeSlotHeatmapCell[];
  crossSell: CrossSellBreakdownItem[];
  clvSegments: ClvSegmentItem[];
  utmAttribution: UtmAttributionItem[];
  safety: {
    paymentFailRatePct: number;
    abnormalCancelRatePct: number;
    blockedClicks: number;
    authAnomalies: number;
    monthlyTrend: SafetyMonthlyPoint[];
    recentAlerts: SafetyAlertItem[];
  };
}

export interface AdminOrderFilter {
  search?: string;
  status?: OrderStatus | 'ALL';
  paymentMethod?: 'ALL' | 'VNPAY' | 'PAY_AT_STORE';
  branchId?: string;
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

export interface WeekdayRevenuePoint {
  dayIndex: number;
  dayLabel: string;
  productRevenue: number;
  serviceRevenue: number;
  vnpayRevenue: number;
  storeRevenue: number;
  orders: number;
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

export interface RevenuePeriodComparePoint {
  stepLabel: string;
  currentWindowLabel: string;
  previousWindowLabel: string;
  currentRevenue: number;
  previousRevenue: number;
  currentOrders: number;
  previousOrders: number;
}

export interface RevenueComparisonSummary {
  points: RevenuePeriodComparePoint[];
  periodTabLabel: string;
  currentSeriesLabel: string;
  previousSeriesLabel: string;
  baselineAvgMonthlyRevenue?: number;
  baselineMonthsCount?: number;
}

export interface MonthlyChannelPoint {
  monthKey: string;
  label: string;
  productRevenue: number;
  serviceRevenue: number;
  orders: number;
}
