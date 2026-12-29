import {
  ALLOWED_BOOKING_TRANSITIONS,
  ALLOWED_ORDER_TRANSITIONS,
  API_ENDPOINTS,
  ROUTES,
  STORAGE_KEYS,
  type BookingStatus,
  type OrderStatus,
} from '@common/constants';
import type {
  AdminAnalyticsOverview,
  AdminOrderFilter,
  AdminOrderRecord,
  AnalyticsFilter,
  ClvSegmentItem,
  CrossSellBreakdownItem,
  MonthlyRevenuePoint,
  PaginatedResult,
  PetService,
  Product,
  ProductUpsertPayload,
  SafetyMonthlyPoint,
  SecurityAuditLogItem,
  ServiceUpsertPayload,
  TimeSlotHeatmapCell,
  TopPerformerItem,
  TrackingEventPayload,
  UtmAttributionItem,
  VoucherRule,
  VoucherUpsertPayload,
} from '@common/types';
import { slugify } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';
import { ANALYTICS_TIME_SLOTS, MOCK_SAFETY_ALERTS } from '@mocks/analyticsSeed.mock';
import { notificationService } from './notification.service';
import { restoreProductStock } from './order.service';
import { mockConversionFunnel } from '@features/dashboard/utils/mockConversionFunnel';

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

const UTM_LABELS: Record<string, string> = {
  facebook: 'Facebook Ads',
  google_seo: 'Google SEO',
  tiktok: 'TikTok Video',
  affiliate: 'Affiliate CTV',
  email: 'Email Nhắc lịch',
  direct: 'Truy cập trực tiếp',
};

const UTM_CONVERSION_BASE: Record<string, number> = {
  facebook: 3.4,
  google_seo: 4.8,
  tiktok: 2.6,
  affiliate: 7.9,
  email: 6.2,
  direct: 4.1,
};

function shortBranchLabel(name: string): string {
  if (name.includes('Quận 1')) return 'Q.1 · TP.HCM';
  if (name.includes('Phú Nhuận')) return 'Phú Nhuận';
  if (name.includes('Thủ Đức')) return 'Thủ Đức';
  if (name.includes('Cầu Giấy')) return 'Cầu Giấy · HN';
  return name.slice(0, 14);
}

function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

function monthLabelOf(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `Thg ${m}/${y.slice(-2)}`;
}

function filterByRange(orders: AdminOrderRecord[], range: AnalyticsFilter['range']): AdminOrderRecord[] {
  if (range === 'all' || orders.length === 0) return orders;
  const maxOrderTime = orders.reduce((m, o) => Math.max(m, new Date(o.createdAt).getTime()), 0);
  const anchor = new Date(Math.max(Date.now(), maxOrderTime));
  const days = range === '30d' ? 30 : range === '90d' ? 90 : 180;
  anchor.setHours(0, 0, 0, 0);
  anchor.setDate(anchor.getDate() - days);
  const cutoff = anchor.getTime();
  return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
}

function orderMatchesBranch(ord: AdminOrderRecord, branchId: string): boolean {
  if (branchId === 'ALL') return true;
  if (ord.branchId === branchId) return true;
  return ord.bookings.some((bk) => bk.branchId === branchId);
}

function isValidRevenueOrder(ord: AdminOrderRecord): boolean {
  return ord.status !== 'CANCELLED' && ord.status !== 'FAILED' && ord.status !== 'PENDING_PAYMENT';
}

function computeAnalytics(filter: AnalyticsFilter): AdminAnalyticsOverview {
  const allOrders = mockAdminStore.getAllOrders();
  const branches = mockAdminStore.getBranches();
  const products = mockAdminStore.getProducts();
  const services = mockAdminStore.getServices();

  const rangeOrders = filterByRange(allOrders, filter.range);
  const baseOrders = rangeOrders.filter((o) => {
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (filter.utmSource !== 'ALL' && (o.utmSource ?? 'direct') !== filter.utmSource) return false;
    return true;
  });

  // Monthly trend computed BEFORE selectedMonth cross-filter so bars stay visible
  const monthMap = new Map<string, MonthlyRevenuePoint>();
  const safetyMonthMap = new Map<string, SafetyMonthlyPoint>();

  for (const ord of baseOrders) {
    const mk = monthKeyOf(ord.createdAt);
    if (!monthMap.has(mk)) {
      monthMap.set(mk, {
        monthKey: mk,
        label: monthLabelOf(mk),
        revenue: 0,
        orders: 0,
        crossSellOrders: 0,
        avgOrderValue: 0,
      });
    }
    if (!safetyMonthMap.has(mk)) {
      safetyMonthMap.set(mk, {
        monthKey: mk,
        label: monthLabelOf(mk),
        failedPayments: 0,
        cancelledOrders: 0,
        suspiciousClicks: 0,
        authAlerts: 0,
      });
    }

    const pt = monthMap.get(mk)!;
    const sPt = safetyMonthMap.get(mk)!;

    if (ord.status === 'FAILED') {
      sPt.failedPayments += 1;
    } else if (ord.status === 'CANCELLED') {
      sPt.cancelledOrders += 1;
    } else if (isValidRevenueOrder(ord)) {
      pt.revenue += ord.totalAmount;
      pt.orders += 1;
      if (ord.bookings.length > 0 && ord.productItems.length > 0) {
        pt.crossSellOrders += 1;
      }
    }
  }

  const monthlyTrend = [...monthMap.values()]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      avgOrderValue: m.orders > 0 ? Math.round(m.revenue / m.orders) : 0,
    }));

  const safetyMonthlyTrend = [...safetyMonthMap.values()]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((s, idx) => ({
      ...s,
      suspiciousClicks: 6 + ((idx * 5 + 3) % 14),
      authAlerts: 1 + (idx % 4),
    }));

  // Apply optional selectedMonth cross-filter to KPIs & secondary charts
  const scopedOrders = filter.selectedMonth
    ? baseOrders.filter((o) => monthKeyOf(o.createdAt) === filter.selectedMonth)
    : baseOrders;

  const validOrders = scopedOrders.filter(isValidRevenueOrder);
  const completedOrders = validOrders.filter((o) => o.status === 'COMPLETED' || o.status === 'PAID').length;
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  let revenueGrowthPct = 0;
  let revenueGrowthLabel = 'So với tháng trước';
  if (filter.selectedMonth) {
    const selIdx = monthlyTrend.findIndex((m) => m.monthKey === filter.selectedMonth);
    if (selIdx > 0) {
      const cur = monthlyTrend[selIdx];
      const prev = monthlyTrend[selIdx - 1];
      revenueGrowthLabel = `${cur.label} so với ${prev.label}`;
      if (prev.revenue > 0) {
        revenueGrowthPct = Number((((cur.revenue - prev.revenue) / prev.revenue) * 100).toFixed(1));
      }
    } else if (selIdx === 0) {
      revenueGrowthLabel = `Tháng đầu kỳ (${monthlyTrend[0].label})`;
    }
  } else if (monthlyTrend.length >= 2) {
    // When latest month is partial December and we have >= 3 months, compare last two full months
    const isLatestPartial =
      monthlyTrend.length >= 3 && monthlyTrend[monthlyTrend.length - 1].monthKey.endsWith('-12');
    const cur = isLatestPartial ? monthlyTrend[monthlyTrend.length - 2] : monthlyTrend[monthlyTrend.length - 1];
    const prev = isLatestPartial ? monthlyTrend[monthlyTrend.length - 3] : monthlyTrend[monthlyTrend.length - 2];
    revenueGrowthLabel = `${cur.label} so với ${prev.label}`;
    if (prev.revenue > 0) {
      revenueGrowthPct = Number((((cur.revenue - prev.revenue) / prev.revenue) * 100).toFixed(1));
    }
  }

  // Cross-sell breakdown
  const segTotals = {
    BOOKING_ONLY: { orders: 0, revenue: 0 },
    PRODUCT_ONLY: { orders: 0, revenue: 0 },
    CROSS_SELL: { orders: 0, revenue: 0 },
  };
  for (const ord of validOrders) {
    const hasB = ord.bookings.length > 0;
    const hasP = ord.productItems.length > 0;
    const key = hasB && hasP ? 'CROSS_SELL' : hasB ? 'BOOKING_ONLY' : 'PRODUCT_ONLY';
    segTotals[key].orders += 1;
    segTotals[key].revenue += ord.totalAmount;
  }

  const validCount = Math.max(1, validOrders.length);
  const crossSell: CrossSellBreakdownItem[] = (
    [
      ['CROSS_SELL', 'Cross-sell (Spa + Phụ kiện)'],
      ['BOOKING_ONLY', 'Chỉ đặt lịch dịch vụ'],
      ['PRODUCT_ONLY', 'Chỉ mua phụ kiện/thức ăn'],
    ] as const
  ).map(([segment, label]) => {
    const item = segTotals[segment];
    return {
      segment,
      label,
      orders: item.orders,
      revenue: item.revenue,
      avgOrderValue: item.orders > 0 ? Math.round(item.revenue / item.orders) : 0,
      sharePct: Number(((item.orders / validCount) * 100).toFixed(1)),
    };
  });

  const crossSellItem = crossSell[0];
  const bookingOnlyItem = crossSell[1];
  const crossSellRatePct = crossSellItem.sharePct;
  const crossSellAovLiftPct =
    bookingOnlyItem.avgOrderValue > 0
      ? Number(
          (((crossSellItem.avgOrderValue - bookingOnlyItem.avgOrderValue) / bookingOnlyItem.avgOrderValue) * 100).toFixed(1)
        )
      : 0;

  // Time-slot utilization heatmap (4 branches x 9 slots — computed BEFORE filter.branchId so non-selected rows stay populated while dimmed)
  const heatmapBranches = branches.map((b) => ({
    branchId: b.id,
    branchShortName: shortBranchLabel(b.name),
  }));

  const heatmapValidOrders = rangeOrders.filter((o) => {
    if (filter.utmSource !== 'ALL' && (o.utmSource ?? 'direct') !== filter.utmSource) return false;
    if (filter.selectedMonth && monthKeyOf(o.createdAt) !== filter.selectedMonth) return false;
    return isValidRevenueOrder(o);
  });

  // Compute capacity scaled proportionally to active months so peak slots clearly reach 85-96%
  const activeMonthsCount = Math.max(
    1,
    filter.selectedMonth
      ? 1
      : new Set(heatmapValidOrders.map((o) => monthKeyOf(o.createdAt))).size
  );
  const slotWindowCapacity = Math.max(2, Math.round(activeMonthsCount * 1.9));

  const heatmapCells: TimeSlotHeatmapCell[] = [];
  for (const br of heatmapBranches) {
    for (const startTime of ANALYTICS_TIME_SLOTS) {
      let bookings = 0;
      let revenue = 0;
      for (const ord of heatmapValidOrders) {
        const perBookingRevenue = Math.round(ord.totalAmount / Math.max(1, ord.bookings.length));
        for (const bk of ord.bookings) {
          const bkBranchId = bk.branchId ?? ord.branchId;
          if (bkBranchId !== br.branchId) continue;
          if (bk.startTime === startTime) {
            bookings += 1;
            revenue += bk.unitPrice ?? perBookingRevenue;
          }
        }
      }
      const utilizationPct = Math.min(96, Math.round((bookings / slotWindowCapacity) * 100));
      heatmapCells.push({
        branchId: br.branchId,
        branchShortName: br.branchShortName,
        startTime,
        bookings,
        capacity: slotWindowCapacity,
        utilizationPct,
        revenue,
      });
    }
  }

  const relevantCells =
    filter.branchId === 'ALL'
      ? heatmapCells
      : heatmapCells.filter((c) => c.branchId === filter.branchId);
  const avgUtilizationPct =
    relevantCells.length > 0
      ? Math.round(relevantCells.reduce((s, c) => s + c.utilizationPct, 0) / relevantCells.length)
      : 0;

  // CLV Segments
  const customerSpend = new Map<string, { orders: number; total: number }>();
  for (const ord of validOrders) {
    const cid = ord.customerId ?? ord.customerEmail;
    const prev = customerSpend.get(cid) ?? { orders: 0, total: 0 };
    prev.orders += 1;
    prev.total += ord.totalAmount;
    customerSpend.set(cid, prev);
  }

  const clvBuckets: Array<{ tier: string; min: number; max: number; customers: number; totalRevenue: number }> = [
    { tier: 'Mới (1 đơn)', min: 1, max: 1, customers: 0, totalRevenue: 0 },
    { tier: 'Quay lại (2–3 đơn)', min: 2, max: 3, customers: 0, totalRevenue: 0 },
    { tier: 'Thân thiết (4–6 đơn)', min: 4, max: 6, customers: 0, totalRevenue: 0 },
    { tier: 'VIP (7+ đơn)', min: 7, max: 999, customers: 0, totalRevenue: 0 },
  ];

  for (const info of customerSpend.values()) {
    const bucket = clvBuckets.find((b) => info.orders >= b.min && info.orders <= b.max) ?? clvBuckets[0];
    bucket.customers += 1;
    bucket.totalRevenue += info.total;
  }

  const clvSegments: ClvSegmentItem[] = clvBuckets.map((b) => ({
    tier: b.tier,
    customers: b.customers,
    avgClv: b.customers > 0 ? Math.round(b.totalRevenue / b.customers) : 0,
    totalRevenue: b.totalRevenue,
    revenueSharePct: totalRevenue > 0 ? Number(((b.totalRevenue / totalRevenue) * 100).toFixed(1)) : 0,
  }));

  const uniqueCustomers = Math.max(1, customerSpend.size);
  const avgClv = Math.round(totalRevenue / uniqueCustomers);

  // UTM Attribution (computed BEFORE filter.utmSource so user can click to switch channels!)
  const utmBaseOrders = rangeOrders.filter((o) => {
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (filter.selectedMonth && monthKeyOf(o.createdAt) !== filter.selectedMonth) return false;
    return isValidRevenueOrder(o);
  });

  const utmCounts = new Map<string, { orders: number; revenue: number }>();
  for (const key of Object.keys(UTM_LABELS)) {
    utmCounts.set(key, { orders: 0, revenue: 0 });
  }
  for (const ord of utmBaseOrders) {
    const src = ord.utmSource && UTM_LABELS[ord.utmSource] ? ord.utmSource : 'direct';
    const cur = utmCounts.get(src)!;
    cur.orders += 1;
    cur.revenue += ord.totalAmount;
  }

  const totalUtmOrders = Math.max(1, utmBaseOrders.length);
  const utmAttribution: UtmAttributionItem[] = [...utmCounts.entries()]
    .map(([utmSource, stats]) => {
      const baseRate = UTM_CONVERSION_BASE[utmSource] ?? 3.5;
      const shareBoost = (stats.orders / totalUtmOrders) * 1.4 - 0.25;
      const rate = Number(Math.max(1.2, Math.min(12.5, baseRate + shareBoost)).toFixed(1));
      const visits = stats.orders > 0 ? Math.round((stats.orders / rate) * 100) : 0;
      return {
        utmSource,
        label: UTM_LABELS[utmSource],
        visits,
        orders: stats.orders,
        revenue: stats.revenue,
        conversionRate: rate,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Top 5 Products & Top 5 Services from scoped valid orders
  const productPerf = new Map<string, { id: string; name: string; units: number; revenue: number }>();
  const servicePerf = new Map<string, { id: string; name: string; units: number; revenue: number }>();
  const servicePriceByName = new Map(services.map((s) => [s.name, s.price]));

  for (const ord of validOrders) {
    for (const item of ord.productItems) {
      const cur = productPerf.get(item.productId) ?? {
        id: item.productId,
        name: item.name,
        units: 0,
        revenue: 0,
      };
      cur.units += item.quantity;
      cur.revenue += item.unitPrice * item.quantity;
      productPerf.set(item.productId, cur);
    }
    for (const bk of ord.bookings) {
      const key = bk.serviceName;
      const cur = servicePerf.get(key) ?? {
        id: key,
        name: bk.serviceName,
        units: 0,
        revenue: 0,
      };
      cur.units += 1;
      cur.revenue += bk.unitPrice ?? servicePriceByName.get(bk.serviceName) ?? 250000;
      servicePerf.set(key, cur);
    }
  }

  const totalProdRev = Math.max(
    1,
    [...productPerf.values()].reduce((s, p) => s + p.revenue, 0)
  );
  const topProducts: TopPerformerItem[] = [...productPerf.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)
    .map((p) => ({
      ...p,
      sharePct: Number(((p.revenue / totalProdRev) * 100).toFixed(1)),
    }));

  const totalSrvRev = Math.max(
    1,
    [...servicePerf.values()].reduce((s, x) => s + x.revenue, 0)
  );
  const topServices: TopPerformerItem[] = [...servicePerf.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)
    .map((s) => ({
      ...s,
      sharePct: Number(((s.revenue / totalSrvRev) * 100).toFixed(1)),
    }));

  // Live action items for owner's daily checklist (order queues respect selected branch)
  const branchActionOrders = allOrders.filter((o) => orderMatchesBranch(o, filter.branchId));
  const actionItems = {
    pendingOrders: branchActionOrders.filter((o) => o.status === 'PENDING_PAYMENT').length,
    processingOrders: branchActionOrders.filter((o) => o.status === 'PROCESSING').length,
    lowStockProducts: products.filter((p) => p.stock > 0 && p.stock <= 5).length,
    outOfStockProducts: products.filter((p) => p.stock <= 0).length,
  };

  // Operational safety metrics (scoped to range, branch, utm, and selectedMonth)
  const totalScopedCount = Math.max(1, scopedOrders.length);
  const failedCount = scopedOrders.filter((o) => o.status === 'FAILED').length;
  const cancelledCount = scopedOrders.filter((o) => o.status === 'CANCELLED').length;
  const scopedSafetyMonths = filter.selectedMonth
    ? safetyMonthlyTrend.filter((m) => m.monthKey === filter.selectedMonth)
    : safetyMonthlyTrend;
  const blockedClicks = scopedSafetyMonths.reduce((s, m) => s + m.suspiciousClicks, 0);
  const authAnomalies = scopedSafetyMonths.reduce((s, m) => s + m.authAlerts, 0);

  const alertMaxTime = allOrders.reduce((m, o) => Math.max(m, new Date(o.createdAt).getTime()), 0);
  const alertCutoffAnchor = new Date(Math.max(Date.now(), alertMaxTime));
  const alertCutoffDays =
    filter.range === '30d' ? 30 : filter.range === '90d' ? 90 : filter.range === '180d' ? 180 : null;
  let alertCutoffMs: number | null = null;
  if (alertCutoffDays !== null) {
    alertCutoffAnchor.setHours(0, 0, 0, 0);
    alertCutoffAnchor.setDate(alertCutoffAnchor.getDate() - alertCutoffDays);
    alertCutoffMs = alertCutoffAnchor.getTime();
  }
  const filteredAlerts = MOCK_SAFETY_ALERTS.filter((a) => {
    if (filter.branchId !== 'ALL' && a.branchId && a.branchId !== filter.branchId) return false;
    if (alertCutoffMs !== null && new Date(a.timestamp).getTime() < alertCutoffMs) return false;
    if (filter.selectedMonth && a.timestamp.slice(0, 7) !== filter.selectedMonth) return false;
    return true;
  });

  let events: TrackingEventPayload[] = [];
  try {
    const storedEvents: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.MOCK_EVENTS) ?? '[]');
    if (Array.isArray(storedEvents)) events = storedEvents;
  } catch {
    // The mock dashboard can run with local storage disabled.
  }

  return {
    funnel: mockConversionFunnel(events, scopedOrders, filter),
    kpis: {
      totalRevenue,
      revenueGrowthPct,
      revenueGrowthLabel,
      totalOrders: scopedOrders.length,
      completedOrders,
      crossSellRatePct,
      crossSellAovLiftPct,
      avgUtilizationPct,
      avgClv,
    },
    actionItems,
    topProducts,
    topServices,
    monthlyTrend,
    heatmapSlots: [...ANALYTICS_TIME_SLOTS],
    heatmapBranches,
    heatmapCells,
    crossSell,
    clvSegments,
    utmAttribution,
    safety: {
      paymentFailRatePct: Number(((failedCount / totalScopedCount) * 100).toFixed(1)),
      abnormalCancelRatePct: Number(((cancelledCount / totalScopedCount) * 100).toFixed(1)),
      blockedClicks,
      authAnomalies,
      monthlyTrend: safetyMonthlyTrend,
      recentAlerts: filteredAlerts,
    },
  };
}

export const adminService = {
  async getAnalyticsOverview(filter: AnalyticsFilter): Promise<AdminAnalyticsOverview> {
    if (!USE_MOCK) {
      const params = new URLSearchParams({
        range: filter.range,
        branchId: filter.branchId,
        utmSource: filter.utmSource,
      });
      if (filter.selectedMonth) params.set('month', filter.selectedMonth);
      return apiRequest<AdminAnalyticsOverview>(`${API_ENDPOINTS.ADMIN.OVERVIEW}?${params.toString()}`);
    }

    await delay(140);
    return computeAnalytics(filter);
  },

  async getOrders(filter: AdminOrderFilter = {}): Promise<AdminOrderRecord[]> {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (filter.search) params.set('search', filter.search);
      if (filter.status && filter.status !== 'ALL') params.set('status', filter.status);
      if (filter.paymentMethod && filter.paymentMethod !== 'ALL') params.set('paymentMethod', filter.paymentMethod);
      if (filter.branchId && filter.branchId !== 'ALL') params.set('branchId', filter.branchId);
      return apiRequest<AdminOrderRecord[]>(`${API_ENDPOINTS.ADMIN.ORDERS}?${params.toString()}`);
    }

    await delay(100);
    let list = mockAdminStore.getAllOrders();
    if (filter.search?.trim()) {
      const q = filter.search.toLowerCase().trim();
      list = list.filter(
        (o) =>
          o.orderCode.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q)
      );
    }
    if (filter.status && filter.status !== 'ALL') {
      list = list.filter((o) => o.status === filter.status);
    }
    if (filter.paymentMethod && filter.paymentMethod !== 'ALL') {
      list = list.filter((o) => (o.paymentMethod ?? 'VNPAY') === filter.paymentMethod);
    }
    if (filter.branchId && filter.branchId !== 'ALL') {
      list = list.filter((o) => o.branchId === filter.branchId);
    }
    return list;
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<AdminOrderRecord> {
    if (!USE_MOCK) {
      return apiRequest<AdminOrderRecord>(API_ENDPOINTS.ADMIN.ORDER_STATUS(orderId), {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    }

    await delay(120);
    const list = mockAdminStore.getAllOrders();
    const target = list.find((o) => o.orderId === orderId);
    if (!target) throw new Error('Không tìm thấy đơn hàng.');

    if (status !== target.status && !ALLOWED_ORDER_TRANSITIONS[target.status].includes(status)) {
      throw new Error(`Không thể chuyển đơn hàng từ trạng thái "${target.status}" sang "${status}".`);
    }

    if (
      status === 'CANCELLED' &&
      target.status !== 'CANCELLED' &&
      (target.status === 'PAID' || target.status === 'PROCESSING' || target.status === 'COMPLETED')
    ) {
      restoreProductStock(target.productItems);
    }

    const updated: AdminOrderRecord = {
      ...target,
      status,
      bookings:
        status === 'CANCELLED'
          ? target.bookings.map((bk) =>
              bk.status === 'CONFIRMED' || bk.status === 'CHECKED_IN'
                ? { ...bk, status: 'CANCELLED' as const }
                : bk
            )
          : target.bookings,
    };
    mockAdminStore.saveOrderMutation(updated);

    if (status !== target.status) {
      const orderNotifyMap: Partial<
        Record<OrderStatus, { title: string; message: string; tone: 'info' | 'success' | 'warning' | 'danger' }>
      > = {
        PAID: {
          title: `Đơn #${updated.orderCode} đã xác nhận thanh toán`,
          message: 'Thanh toán đã được đối soát thành công. Cửa hàng đang xử lý đơn hàng của bạn.',
          tone: 'success',
        },
        PROCESSING: {
          title: `Đơn #${updated.orderCode} đang được chuẩn bị`,
          message: 'Nhân viên chi nhánh đang đóng gói sản phẩm và kiểm tra đơn hàng cho bạn.',
          tone: 'info',
        },
        COMPLETED: {
          title: `Đơn hàng #${updated.orderCode} đã hoàn tất`,
          message: 'Cảm ơn bạn đã tin tưởng sử dụng dịch vụ và sản phẩm tại PetCare.',
          tone: 'success',
        },
        CANCELLED: {
          title: `Đơn hàng #${updated.orderCode} đã bị hủy`,
          message: 'Đơn hàng đã chuyển sang trạng thái hủy. Liên hệ hotline 1900 6868 nếu bạn cần hỗ trợ.',
          tone: 'danger',
        },
      };
      const meta = orderNotifyMap[status];
      if (meta) {
        notificationService.pushNotification({
          userId: target.customerId,
          category: 'ORDER',
          tone: meta.tone,
          title: meta.title,
          message: meta.message,
          actionPath: ROUTES.ACCOUNT_ORDERS,
          orderCode: updated.orderCode,
        });
      }
    }
    return updated;
  },

  async updateBookingStatus(
    orderId: string,
    bookingId: string,
    status: BookingStatus
  ): Promise<AdminOrderRecord> {
    if (!USE_MOCK) {
      return apiRequest<AdminOrderRecord>(API_ENDPOINTS.ADMIN.BOOKING_STATUS(bookingId), {
        method: 'PATCH',
        body: JSON.stringify({ orderId, status }),
      });
    }

    await delay(120);
    const list = mockAdminStore.getAllOrders();
    const target = list.find((o) => o.orderId === orderId);
    if (!target) throw new Error('Không tìm thấy đơn hàng chứa lịch hẹn.');
    const prevBk = target.bookings.find((bk) => bk.bookingId === bookingId);
    if (!prevBk) throw new Error('Không tìm thấy lịch hẹn cần cập nhật.');

    if (status !== prevBk.status && !ALLOWED_BOOKING_TRANSITIONS[prevBk.status].includes(status)) {
      throw new Error(`Không thể chuyển lịch hẹn từ "${prevBk.status}" sang "${status}".`);
    }

    const updated: AdminOrderRecord = {
      ...target,
      bookings: target.bookings.map((bk) =>
        bk.bookingId === bookingId ? { ...bk, status } : bk
      ),
    };
    mockAdminStore.saveOrderMutation(updated);

    if (prevBk.status !== status) {
      const bookingNotifyMap: Partial<
        Record<BookingStatus, { title: string; message: string; tone: 'info' | 'success' | 'warning' | 'danger' }>
      > = {
        CHECKED_IN: {
          title: `Đã check-in cho bé ${prevBk.petName}`,
          message: `Lễ tân đã xác nhận check-in lịch ${prevBk.serviceName} tại ${prevBk.branchName}.`,
          tone: 'info',
        },
        IN_SERVICE: {
          title: `Bé ${prevBk.petName} đang được chăm sóc`,
          message: `Kỹ thuật viên đang thực hiện ${prevBk.serviceName} tại ${prevBk.branchName}.`,
          tone: 'info',
        },
        COMPLETED: {
          title: `Dịch vụ cho bé ${prevBk.petName} đã hoàn thành`,
          message: `Bé ${prevBk.petName} đã làm xong ${prevBk.serviceName} tại ${prevBk.branchName} — bạn có thể đến quầy đón bé!`,
          tone: 'success',
        },
        CANCELLED: {
          title: `Lịch hẹn của bé ${prevBk.petName} đã bị hủy`,
          message: `Lịch ${prevBk.serviceName} ngày ${prevBk.bookingDate} (${prevBk.startTime}) đã được hủy.`,
          tone: 'danger',
        },
      };
      const meta = bookingNotifyMap[status];
      if (meta) {
        notificationService.pushNotification({
          userId: target.customerId,
          category: 'BOOKING',
          tone: meta.tone,
          title: meta.title,
          message: meta.message,
          actionPath: ROUTES.ACCOUNT_BOOKINGS,
          orderCode: updated.orderCode,
          bookingId: prevBk.bookingId,
        });
      }
    }
    return updated;
  },

  async getProducts(): Promise<Product[]> {
    if (!USE_MOCK) {
      const res = await apiRequest<{ items: Product[] }>(`${API_ENDPOINTS.CATALOG.PRODUCTS}?page=1&pageSize=200`);
      return res.items;
    }
    await delay(100);
    return mockAdminStore.getProducts();
  },

  async createProduct(payload: ProductUpsertPayload): Promise<Product> {
    if (!USE_MOCK) {
      return apiRequest<Product>(API_ENDPOINTS.ADMIN.PRODUCTS, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    await delay(140);
    const list = mockAdminStore.getProducts();
    const normalizedSku = payload.sku.trim().toUpperCase();
    if (list.some((p) => p.sku.trim().toUpperCase() === normalizedSku)) {
      throw new Error(`Mã SKU "${normalizedSku}" đã tồn tại trong kho.`);
    }
    const id = `prod_${Date.now()}`;
    const baseSlug = slugify(payload.name);
    const slug = list.some((p) => p.slug === baseSlug) ? `${baseSlug}-${String(Date.now()).slice(-4)}` : baseSlug;
    const created: Product = {
      id,
      slug,
      sku: normalizedSku,
      name: payload.name.trim(),
      brand: payload.brand.trim(),
      category: payload.category,
      petType: payload.petType,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      stock: Math.max(0, payload.stock),
      imageUrl: payload.imageUrl.trim() || '/images/prod-kibble-dog.webp',
      imageObjectKey: payload.imageObjectKey ?? null,
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
      isFlashSale: payload.isFlashSale,
      flashSaleLimit: payload.flashSaleLimit,
      ratingAvg: 5.0,
      reviewCount: 0,
    };
    mockAdminStore.saveProducts([created, ...list]);
    return created;
  },

  async updateProduct(id: string, payload: ProductUpsertPayload): Promise<Product> {
    if (!USE_MOCK) {
      return apiRequest<Product>(API_ENDPOINTS.ADMIN.PRODUCT_BY_ID(id), {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    await delay(120);
    const list = mockAdminStore.getProducts();
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) throw new Error('Không tìm thấy sản phẩm.');
    const normalizedSku = payload.sku.trim().toUpperCase();
    if (list.some((p) => p.id !== id && p.sku.trim().toUpperCase() === normalizedSku)) {
      throw new Error(`Mã SKU "${normalizedSku}" đã được sử dụng cho sản phẩm khác.`);
    }
    const updated: Product = {
      ...list[idx],
      sku: normalizedSku,
      name: payload.name.trim(),
      brand: payload.brand.trim(),
      category: payload.category,
      petType: payload.petType,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      stock: Math.max(0, payload.stock),
      imageUrl: payload.imageUrl.trim() || list[idx].imageUrl,
      imageObjectKey: payload.imageObjectKey ?? list[idx].imageObjectKey ?? null,
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
      isFlashSale: payload.isFlashSale,
      flashSaleLimit: payload.flashSaleLimit ?? list[idx].flashSaleLimit,
    };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveProducts(next);
    return updated;
  },

  async adjustProductStock(id: string, delta: number): Promise<Product> {
    if (!USE_MOCK) {
      return apiRequest<Product>(API_ENDPOINTS.ADMIN.PRODUCT_BY_ID(id), {
        method: 'PATCH',
        body: JSON.stringify({ stockDelta: delta }),
      });
    }
    const list = mockAdminStore.getProducts();
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) throw new Error('Không tìm thấy sản phẩm.');
    const updated: Product = { ...list[idx], stock: Math.max(0, list[idx].stock + delta) };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveProducts(next);
    return updated;
  },

  async toggleProductFlashSale(id: string): Promise<Product> {
    if (!USE_MOCK) {
      return apiRequest<Product>(API_ENDPOINTS.ADMIN.PRODUCT_BY_ID(id), {
        method: 'PATCH',
        body: JSON.stringify({ toggleFlashSale: true }),
      });
    }
    const list = mockAdminStore.getProducts();
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) throw new Error('Không tìm thấy sản phẩm.');
    const updated: Product = { ...list[idx], isFlashSale: !list[idx].isFlashSale };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveProducts(next);
    return updated;
  },

  async deleteProduct(id: string): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.ADMIN.PRODUCT_BY_ID(id), { method: 'DELETE' });
      return;
    }
    await delay(100);
    const next = mockAdminStore.getProducts().filter((p) => p.id !== id);
    mockAdminStore.saveProducts(next);
  },

  async createService(payload: ServiceUpsertPayload): Promise<PetService> {
    if (!USE_MOCK) {
      return apiRequest<PetService>(API_ENDPOINTS.ADMIN.SERVICES, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    await delay(130);
    const list = mockAdminStore.getServices();
    const normalizedName = payload.name.trim().toLowerCase();
    if (list.some((s) => s.name.trim().toLowerCase() === normalizedName)) {
      throw new Error(`Dịch vụ "${payload.name.trim()}" đã tồn tại trong danh mục.`);
    }
    const id = `srv_${Date.now()}`;
    const baseSlug = slugify(payload.name);
    const slug = list.some((s) => s.slug === baseSlug) ? `${baseSlug}-${String(Date.now()).slice(-4)}` : baseSlug;
    const created: PetService = {
      id,
      slug,
      name: payload.name.trim(),
      category: payload.category,
      petType: payload.petType,
      durationMinutes: payload.durationMinutes,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      imageUrl: payload.imageUrl.trim() || '/images/srv-grooming-korean.webp',
      imageObjectKey: payload.imageObjectKey ?? null,
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
      reminderCycleDays: payload.reminderCycleDays ?? null,
      ratingAvg: 5.0,
      reviewCount: 0,
    };
    mockAdminStore.saveServices([created, ...list]);
    const branches = mockAdminStore.getBranches().map((br) => ({
      ...br,
      servicesAvailable: payload.branchIds.includes(br.id)
        ? [...new Set([...br.servicesAvailable, id])]
        : br.servicesAvailable,
    }));
    mockAdminStore.saveBranches(branches);
    return created;
  },

  async updateService(id: string, payload: ServiceUpsertPayload): Promise<PetService> {
    if (!USE_MOCK) {
      return apiRequest<PetService>(API_ENDPOINTS.ADMIN.SERVICE_BY_ID(id), {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    await delay(120);
    const list = mockAdminStore.getServices();
    const idx = list.findIndex((s) => s.id === id);
    if (idx < 0) throw new Error('Không tìm thấy dịch vụ.');
    const normalizedName = payload.name.trim().toLowerCase();
    if (list.some((s) => s.id !== id && s.name.trim().toLowerCase() === normalizedName)) {
      throw new Error(`Tên dịch vụ "${payload.name.trim()}" đã trùng với dịch vụ khác.`);
    }
    const updated: PetService = {
      ...list[idx],
      name: payload.name.trim(),
      category: payload.category,
      petType: payload.petType,
      durationMinutes: payload.durationMinutes,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      imageUrl: payload.imageUrl.trim() || list[idx].imageUrl,
      imageObjectKey: payload.imageObjectKey ?? list[idx].imageObjectKey ?? null,
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
      reminderCycleDays:
        payload.reminderCycleDays !== undefined ? payload.reminderCycleDays : list[idx].reminderCycleDays ?? null,
    };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveServices(next);

    const branches = mockAdminStore.getBranches().map((br) => ({
      ...br,
      servicesAvailable: payload.branchIds.includes(br.id)
        ? [...new Set([...br.servicesAvailable, id])]
        : br.servicesAvailable.filter((sid) => sid !== id),
    }));
    mockAdminStore.saveBranches(branches);
    return updated;
  },

  async deleteService(id: string): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.ADMIN.SERVICE_BY_ID(id), { method: 'DELETE' });
      return;
    }
    await delay(100);
    mockAdminStore.saveServices(mockAdminStore.getServices().filter((s) => s.id !== id));
    mockAdminStore.saveBranches(
      mockAdminStore.getBranches().map((br) => ({
        ...br,
        servicesAvailable: br.servicesAvailable.filter((sid) => sid !== id),
      }))
    );
  },

  async getVouchers(): Promise<VoucherRule[]> {
    if (!USE_MOCK) {
      return apiRequest<VoucherRule[]>(API_ENDPOINTS.ADMIN.VOUCHERS);
    }
    await delay(100);
    return mockAdminStore.getVouchers();
  },

  async upsertVoucher(payload: VoucherUpsertPayload, originalCode?: string): Promise<VoucherRule> {
    const code = payload.code.trim().toUpperCase();
    const requestBody: VoucherUpsertPayload = {
      code,
      description: payload.description.trim(),
      minSubtotal: Math.max(0, payload.minSubtotal),
      discountType: payload.discountType,
      discountValue: payload.discountValue,
      maxDiscount: payload.discountType === 'PERCENT' ? payload.maxDiscount : undefined,
      active: payload.active,
      usageLimit: payload.usageLimit ?? null,
      expiresAt: payload.expiresAt || undefined,
    };

    if (!USE_MOCK) {
      return apiRequest<VoucherRule>(
        originalCode ? API_ENDPOINTS.ADMIN.VOUCHER_BY_CODE(originalCode) : API_ENDPOINTS.ADMIN.VOUCHERS,
        {
          method: originalCode ? 'PUT' : 'POST',
          body: JSON.stringify(requestBody),
        }
      );
    }

    await delay(120);
    const list = mockAdminStore.getVouchers();
    const matchCode = originalCode ? originalCode.trim().toUpperCase() : undefined;
    if ((!matchCode || matchCode !== code) && list.some((v) => v.code === code)) {
      throw new Error(`Mã giảm giá "${code}" đã tồn tại.`);
    }
    const existing = matchCode ? list.find((v) => v.code === matchCode) : undefined;
    const nextRecord: VoucherRule = {
      code,
      description: requestBody.description,
      minSubtotal: requestBody.minSubtotal,
      discountPercent: requestBody.discountType === 'PERCENT' ? requestBody.discountValue : undefined,
      maxDiscount: requestBody.discountType === 'PERCENT' ? requestBody.maxDiscount : undefined,
      flatDiscount: requestBody.discountType === 'FLAT' ? requestBody.discountValue : undefined,
      active: requestBody.active,
      usageCount: existing?.usageCount ?? 0,
      usageLimit: requestBody.usageLimit ?? null,
      expiresAt: requestBody.expiresAt,
    };
    const filtered = list.filter((v) => v.code !== matchCode && v.code !== code);
    mockAdminStore.saveVouchers([nextRecord, ...filtered]);
    return nextRecord;
  },

  async toggleVoucherActive(code: string): Promise<VoucherRule> {
    if (!USE_MOCK) {
      return apiRequest<VoucherRule>(API_ENDPOINTS.ADMIN.VOUCHER_BY_CODE(code), {
        method: 'PATCH',
        body: JSON.stringify({ toggleActive: true }),
      });
    }
    const list = mockAdminStore.getVouchers();
    const idx = list.findIndex((v) => v.code === code);
    if (idx < 0) throw new Error('Không tìm thấy mã giảm giá.');
    const updated: VoucherRule = { ...list[idx], active: !list[idx].active };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveVouchers(next);
    return updated;
  },

  async deleteVoucher(code: string): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.ADMIN.VOUCHER_BY_CODE(code), { method: 'DELETE' });
      return;
    }
    await delay(100);
    mockAdminStore.saveVouchers(mockAdminStore.getVouchers().filter((v) => v.code !== code));
  },

  async getTrackingEvents(
    filter: { eventName?: string; utmSource?: string; limit?: number } = {}
  ): Promise<TrackingEventPayload[]> {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (filter.eventName && filter.eventName !== 'ALL') params.set('eventName', filter.eventName);
      if (filter.utmSource && filter.utmSource !== 'ALL') params.set('utmSource', filter.utmSource);
      if (filter.limit) params.set('limit', String(filter.limit));
      const qs = params.toString();
      return apiRequest<TrackingEventPayload[]>(
        qs ? `${API_ENDPOINTS.ADMIN.EVENTS}?${qs}` : API_ENDPOINTS.ADMIN.EVENTS
      );
    }
    await delay(80);
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MOCK_EVENTS);
      const list: TrackingEventPayload[] = raw ? (JSON.parse(raw) as TrackingEventPayload[]) : [];
      return list
        .filter((e) => !filter.eventName || filter.eventName === 'ALL' || e.eventName === filter.eventName)
        .filter((e) => !filter.utmSource || filter.utmSource === 'ALL' || e.utmSource === filter.utmSource)
        .slice(0, filter.limit ?? 100);
    } catch {
      return [];
    }
  },

  async clearTrackingEvents(): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.ADMIN.EVENTS, { method: 'DELETE' });
      return;
    }
    await delay(80);
    localStorage.removeItem(STORAGE_KEYS.MOCK_EVENTS);
  },

  async getAuditLogs(
    filter: { anomalousOnly?: boolean; page?: number; pageSize?: number } = {}
  ): Promise<PaginatedResult<SecurityAuditLogItem>> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    if (!USE_MOCK) {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (filter.anomalousOnly) {
        params.set('anomalousOnly', 'true');
      }
      return apiRequest<PaginatedResult<SecurityAuditLogItem>>(
        `${API_ENDPOINTS.ADMIN.AUDIT_LOGS}?${params.toString()}`
      );
    }

    await delay(80);
    const now = Date.now();
    const mockLogs: SecurityAuditLogItem[] = [
      {
        id: 'audit_01',
        userId: null,
        action: 'LOGIN_FAILED_RATE_LIMIT',
        ipAddress: '113.161.72.44',
        status: 'BLOCKED',
        isAnomalous: true,
        details: 'Vượt ngưỡng 5 lần sai mật khẩu trong 60 giây',
        createdAt: new Date(now - 22 * 60_000).toISOString(),
      },
      {
        id: 'audit_02',
        userId: 'user_admin_01',
        action: 'ADMIN_ORDER_STATUS_UPDATE',
        ipAddress: '14.169.11.208',
        status: 'SUCCESS',
        isAnomalous: false,
        details: 'Cập nhật trạng thái đơn #PC20261209 sang COMPLETED',
        createdAt: new Date(now - 65 * 60_000).toISOString(),
      },
      {
        id: 'audit_03',
        userId: null,
        action: 'TOKEN_REFRESH_REUSE',
        ipAddress: '171.244.19.83',
        status: 'REVOKED',
        isAnomalous: true,
        details: 'Phát hiện sử dụng lại refresh token đã thu hồi',
        createdAt: new Date(now - 140 * 60_000).toISOString(),
      },
      {
        id: 'audit_04',
        userId: 'user_staff_02',
        action: 'BOOKING_QR_CHECKIN',
        ipAddress: '118.69.34.15',
        status: 'SUCCESS',
        isAnomalous: false,
        details: 'Check-in QR hợp lệ tại chi nhánh Quận 1',
        createdAt: new Date(now - 210 * 60_000).toISOString(),
      },
    ];
    const filtered = filter.anomalousOnly ? mockLogs.filter((l) => l.isAnomalous) : mockLogs;
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  resetMockDatabase(): void {
    mockAdminStore.resetAll();
  },
};
