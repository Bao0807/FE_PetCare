import { API_ENDPOINTS, type BookingStatus, type OrderStatus } from '@common/constants';
import type {
  AdminAnalyticsOverview,
  AdminOrderFilter,
  AdminOrderRecord,
  AnalyticsFilter,
  ClvSegmentItem,
  CrossSellBreakdownItem,
  MonthlyRevenuePoint,
  PetService,
  Product,
  ProductUpsertPayload,
  SafetyMonthlyPoint,
  ServiceUpsertPayload,
  TimeSlotHeatmapCell,
  UtmAttributionItem,
  VoucherRule,
  VoucherUpsertPayload,
} from '@common/types';
import { slugify } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';
import { ANALYTICS_TIME_SLOTS, MOCK_SAFETY_ALERTS } from '@mocks/analyticsSeed.mock';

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
  const maxTime = orders.reduce((m, o) => Math.max(m, new Date(o.createdAt).getTime()), 0);
  const days = range === '30d' ? 30 : range === '90d' ? 90 : 180;
  const cutoff = maxTime - days * 86400000;
  return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
}

function computeAnalytics(filter: AnalyticsFilter): AdminAnalyticsOverview {
  const allOrders = mockAdminStore.getAllOrders();
  const branches = mockAdminStore.getBranches();

  const rangeOrders = filterByRange(allOrders, filter.range);
  const baseOrders = rangeOrders.filter((o) => {
    if (filter.branchId !== 'ALL' && o.branchId !== filter.branchId) return false;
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
    } else {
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

  const validOrders = scopedOrders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'FAILED');
  const completedOrders = validOrders.filter((o) => o.status === 'COMPLETED' || o.status === 'PAID').length;
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  let revenueGrowthPct = 14.6;
  if (monthlyTrend.length >= 2) {
    const last = monthlyTrend[monthlyTrend.length - 1];
    const prev = monthlyTrend[monthlyTrend.length - 2];
    // Normalize December half-month (14 days) to full-month pace for fair comparison
    const normalizedLast = last.monthKey.endsWith('-12') ? last.revenue * (30 / 14) : last.revenue;
    if (prev.revenue > 0) {
      revenueGrowthPct = Number((((normalizedLast - prev.revenue) / prev.revenue) * 100).toFixed(1));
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

  // Time-slot utilization heatmap (4 branches x 9 slots)
  const heatmapBranches = branches.map((b) => ({
    branchId: b.id,
    branchShortName: shortBranchLabel(b.name),
  }));

  // Compute capacity scaled proportionally to active month count so % reflects real slot load
  const activeMonthsCount = Math.max(
    1,
    filter.selectedMonth ? 1 : new Set(scopedOrders.map((o) => monthKeyOf(o.createdAt))).size
  );
  const slotWindowCapacity = Math.max(4, Math.round(activeMonthsCount * 3.4));

  const heatmapCells: TimeSlotHeatmapCell[] = [];
  for (const br of heatmapBranches) {
    for (const startTime of ANALYTICS_TIME_SLOTS) {
      let bookings = 0;
      let revenue = 0;
      for (const ord of validOrders) {
        if (ord.branchId !== br.branchId) continue;
        for (const bk of ord.bookings) {
          if (bk.startTime === startTime) {
            bookings += 1;
            revenue += ord.totalAmount;
          }
        }
      }
      const utilizationPct = Math.min(98, Math.round((bookings / slotWindowCapacity) * 100));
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
    if (filter.branchId !== 'ALL' && o.branchId !== filter.branchId) return false;
    if (filter.selectedMonth && monthKeyOf(o.createdAt) !== filter.selectedMonth) return false;
    return o.status !== 'CANCELLED' && o.status !== 'FAILED';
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

  const utmAttribution: UtmAttributionItem[] = [...utmCounts.entries()]
    .map(([utmSource, stats]) => {
      const rate = UTM_CONVERSION_BASE[utmSource] ?? 3.5;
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

  // Operational safety metrics
  const totalScopedCount = Math.max(1, scopedOrders.length);
  const failedCount = scopedOrders.filter((o) => o.status === 'FAILED').length;
  const cancelledCount = scopedOrders.filter((o) => o.status === 'CANCELLED').length;
  const blockedClicks = safetyMonthlyTrend.reduce((s, m) => s + m.suspiciousClicks, 0);
  const authAnomalies = safetyMonthlyTrend.reduce((s, m) => s + m.authAlerts, 0);

  return {
    kpis: {
      totalRevenue,
      revenueGrowthPct,
      totalOrders: scopedOrders.length,
      completedOrders,
      crossSellRatePct,
      crossSellAovLiftPct,
      avgUtilizationPct,
      avgClv,
    },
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
      recentAlerts: MOCK_SAFETY_ALERTS,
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
    const updated: AdminOrderRecord = { ...target, status };
    mockAdminStore.saveOrderMutation(updated);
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
    const updated: AdminOrderRecord = {
      ...target,
      bookings: target.bookings.map((bk) =>
        bk.bookingId === bookingId ? { ...bk, status } : bk
      ),
    };
    mockAdminStore.saveOrderMutation(updated);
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
    const id = `prod_${Date.now()}`;
    const baseSlug = slugify(payload.name);
    const slug = list.some((p) => p.slug === baseSlug) ? `${baseSlug}-${String(Date.now()).slice(-4)}` : baseSlug;
    const created: Product = {
      id,
      slug,
      sku: payload.sku.trim().toUpperCase(),
      name: payload.name.trim(),
      brand: payload.brand.trim(),
      category: payload.category,
      petType: payload.petType,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      stock: Math.max(0, payload.stock),
      imageUrl: payload.imageUrl.trim() || '/images/prod-kibble-dog.jpg',
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
      isFlashSale: payload.isFlashSale,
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
    const updated: Product = {
      ...list[idx],
      sku: payload.sku.trim().toUpperCase(),
      name: payload.name.trim(),
      brand: payload.brand.trim(),
      category: payload.category,
      petType: payload.petType,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      stock: Math.max(0, payload.stock),
      imageUrl: payload.imageUrl.trim() || list[idx].imageUrl,
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
      isFlashSale: payload.isFlashSale,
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
      imageUrl: payload.imageUrl.trim() || '/images/srv-grooming-korean.jpg',
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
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
    const updated: PetService = {
      ...list[idx],
      name: payload.name.trim(),
      category: payload.category,
      petType: payload.petType,
      durationMinutes: payload.durationMinutes,
      price: payload.price,
      originalPrice: payload.originalPrice && payload.originalPrice > payload.price ? payload.originalPrice : undefined,
      imageUrl: payload.imageUrl.trim() || list[idx].imageUrl,
      shortDescription: payload.shortDescription.trim(),
      description: payload.description.trim(),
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
    const record: VoucherRule = {
      code,
      description: payload.description.trim(),
      minSubtotal: Math.max(0, payload.minSubtotal),
      discountPercent: payload.discountType === 'PERCENT' ? payload.discountValue : undefined,
      maxDiscount: payload.discountType === 'PERCENT' ? payload.maxDiscount : undefined,
      flatDiscount: payload.discountType === 'FLAT' ? payload.discountValue : undefined,
      active: payload.active,
      usageCount: 0,
      expiresAt: payload.expiresAt || undefined,
    };

    if (!USE_MOCK) {
      return apiRequest<VoucherRule>(
        originalCode ? API_ENDPOINTS.ADMIN.VOUCHER_BY_CODE(originalCode) : API_ENDPOINTS.ADMIN.VOUCHERS,
        {
          method: originalCode ? 'PUT' : 'POST',
          body: JSON.stringify(record),
        }
      );
    }

    await delay(120);
    const list = mockAdminStore.getVouchers();
    const matchCode = originalCode ?? code;
    const existing = list.find((v) => v.code === matchCode);
    const nextRecord: VoucherRule = {
      ...record,
      usageCount: existing?.usageCount ?? 0,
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

  resetMockDatabase(): void {
    mockAdminStore.resetAll();
  },
};
