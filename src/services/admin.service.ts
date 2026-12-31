import {
  ALLOWED_BOOKING_TRANSITIONS,
  orderActions,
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
  AdminUserCreatePayload,
  AdminUserFilter,
  AdminUserRecord,
  AdminUserUpdatePayload,
  AnalyticsFilter,
  PaginatedResult,
  PetService,
  Product,
  ProductUpsertPayload,
  RevenuePoint,
  SecurityAuditLogItem,
  ServiceUpsertPayload,
  TrackingEventPayload,
  VoucherRule,
  VoucherUpsertPayload,
} from '@common/types';
import { slugify } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';
import {
  computeTimeScopedAnalytics,
  normalizeUtm,
  orderMatchesCategory,
  orderMatchesBranch,
  orderMatchesSegment,
  toVnClockParts,
} from '@features/dashboard/utils/timeAnalytics';
import { notificationService } from './notification.service';
import { restoreProductStock } from './order.service';

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

function computeAnalytics(filter: AnalyticsFilter): AdminAnalyticsOverview {
  let events: TrackingEventPayload[] = [];
  try {
    const storedEvents: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.MOCK_EVENTS) ?? '[]');
    if (Array.isArray(storedEvents)) events = storedEvents;
  } catch {
    // ignore storage errors
  }

  return computeTimeScopedAnalytics({
    orders: mockAdminStore.getAllOrders(),
    branches: mockAdminStore.getBranches(),
    products: mockAdminStore.getProducts(),
    services: mockAdminStore.getServices(),
    filter,
    events,
  });
}


type RevenueTarget = { monthlyTarget: number | null };
let mockMonthlyTarget: number | null = null;

export const adminService = {
  async getRevenueTarget(): Promise<RevenueTarget> {
    if (USE_MOCK) return { monthlyTarget: mockMonthlyTarget };
    return apiRequest<RevenueTarget>(API_ENDPOINTS.ADMIN.REVENUE_TARGET);
  },

  async setRevenueTarget(monthlyTarget: number | null): Promise<RevenueTarget> {
    if (USE_MOCK) {
      mockMonthlyTarget = monthlyTarget;
      return { monthlyTarget };
    }
    return apiRequest<RevenueTarget>(API_ENDPOINTS.ADMIN.REVENUE_TARGET,
      monthlyTarget === null
        ? { method: 'DELETE' }
        : { method: 'PUT', body: JSON.stringify({ monthlyTarget }) }
    );
  },

  async getAnalyticsOverview(filter: AnalyticsFilter): Promise<AdminAnalyticsOverview> {
    if (!USE_MOCK) {
      const params = new URLSearchParams({
        periodType: filter.periodType,
        anchorDate: filter.anchorDate,
        startDate: filter.startDate,
        endDate: filter.endDate,
        groupBy: filter.granularity,
        branchId: filter.branchId,
        utmSource: filter.utmSource,
      });
      if (filter.category && filter.category !== 'ALL') {
        params.set('category', filter.category);
      }
      if (filter.segment && filter.segment !== 'ALL') {
        params.set('segment', filter.segment);
      }
      const raw = await apiRequest<AdminAnalyticsOverview>(
        `${API_ENDPOINTS.ADMIN.OVERVIEW}?${params.toString()}`
      );
      const hasRevenueSeries = Array.isArray(raw.revenueSeries);
      const fallbackSeries: RevenuePoint[] = hasRevenueSeries
        ? raw.revenueSeries
        : (raw.monthlyTrend ?? []).map((m) => ({
            periodKey: m.monthKey,
            label: m.label,
            fullLabel: m.label,
            periodStart: `${m.monthKey}-01T00:00:00`,
            periodEnd: `${m.monthKey}-28T23:59:59`,
            revenue: m.revenue,
            orders: m.orders,
            productRevenue: 0,
            serviceRevenue: 0,
            avgOrderValue: m.avgOrderValue,
            crossSellOrders: m.crossSellOrders,
            growthPct: null,
          }));

      return {
        ...raw,
        kpis: {
          ...raw.kpis,
          totalRevenue: raw.kpis?.totalRevenue ?? 0,
          processingOrderValue: raw.kpis?.processingOrderValue ?? null,
          previousRevenue: raw.kpis?.previousRevenue ?? 0,
          revenueGrowthPct: raw.kpis?.revenueGrowthPct ?? null,
          revenueGrowthLabel: raw.kpis?.revenueGrowthLabel ?? '',
          totalOrders: raw.kpis?.totalOrders ?? 0,
          completedOrders: raw.kpis?.completedOrders ?? 0,
          crossSellRatePct: raw.kpis?.crossSellRatePct ?? 0,
          crossSellAovLiftPct: raw.kpis?.crossSellAovLiftPct ?? 0,
          avgUtilizationPct: raw.kpis?.avgUtilizationPct ?? 0,
          avgClv: raw.kpis?.avgClv ?? 0,
        },
        actionItems: raw.actionItems ?? {
          pendingOrders: 0,
          processingOrders: 0,
          lowStockProducts: 0,
          outOfStockProducts: 0,
        },
        topProducts: raw.topProducts ?? [],
        slowProducts: raw.slowProducts ?? [],
        topServices: raw.topServices ?? [],
        slowServices: raw.slowServices ?? [],
        monthlyTrend: raw.monthlyTrend ?? [],
        revenueSeries: fallbackSeries,
        legacyBackendDetected: !hasRevenueSeries,
        categoryMix: raw.categoryMix ?? [],
        branchDistribution: raw.branchDistribution ?? [],
        fulfillmentSla: raw.fulfillmentSla ?? [],
        customerRetention: raw.customerRetention ?? [],
        heatmapSlots: raw.heatmapSlots ?? [],
        heatmapBranches: raw.heatmapBranches ?? [],
        heatmapCells: raw.heatmapCells ?? [],
        crossSell: raw.crossSell ?? [],
        clvSegments: raw.clvSegments ?? [],
        utmAttribution: raw.utmAttribution ?? [],
        safety: {
          paymentFailRatePct: raw.safety?.paymentFailRatePct ?? 0,
          abnormalCancelRatePct: raw.safety?.abnormalCancelRatePct ?? 0,
          previousCancelRatePct: raw.safety?.previousCancelRatePct ?? null,
          cancellationSpike: raw.safety?.cancellationSpike ?? false,
          totalOrders: raw.safety?.totalOrders ?? raw.kpis?.totalOrders ?? 0,
          failedOrders: raw.safety?.failedOrders ?? 0,
          cancelledOrders: raw.safety?.cancelledOrders ?? 0,
          blockedClicks: raw.safety?.blockedClicks ?? 0,
          authAnomalies: raw.safety?.authAnomalies ?? 0,
          monthlyTrend: raw.safety?.monthlyTrend ?? [],
          recentAlerts: raw.safety?.recentAlerts ?? [],
        },
      };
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
      if (filter.utmSource && filter.utmSource !== 'ALL') params.set('utmSource', filter.utmSource);
      if (filter.category && filter.category !== 'ALL') params.set('category', filter.category);
      if (filter.from) params.set('from', filter.from);
      if (filter.to) params.set('to', filter.to);
      if (filter.segment && filter.segment !== 'ALL') params.set('segment', filter.segment);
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
      const branchId = filter.branchId;
      list = list.filter((o) => orderMatchesBranch(o, branchId));
    }
    if (filter.utmSource && filter.utmSource !== 'ALL') {
      list = list.filter((o) => normalizeUtm(o.utmSource) === normalizeUtm(filter.utmSource));
    }
    const category = filter.category;
    if (category && category !== 'ALL') {
      const products = new Map(mockAdminStore.getProducts().map((p) => [p.id, p.category]));
      const services = mockAdminStore.getServices();
      const byId = new Map(services.map((s) => [s.id, s.category]));
      const byName = new Map(services.map((s) => [s.name, s.category]));
      list = list.filter((o) => orderMatchesCategory(o, category, products, byId, byName));
    }
    if (filter.from || filter.to) {
      list = list.filter((o) => {
        const day = toVnClockParts(o.createdAt).dateStr;
        if (filter.from && day < filter.from) return false;
        if (filter.to && day > filter.to) return false;
        return true;
      });
    }
    const segment = filter.segment;
    if (segment && segment !== 'ALL') {
      list = list.filter((o) => orderMatchesSegment(o, segment));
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

    if (status !== target.status && !orderActions(target).includes(status)) {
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
      revenueRecognized: status === 'PAID' || status === 'COMPLETED' ||
        (status === 'PROCESSING' && (target.status === 'PAID' || !!target.revenueRecognized)),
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
      createdAt: new Date().toISOString(),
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
      perCustomer: payload.perCustomer ?? null,
      stackable: payload.stackable ?? true,
      newCustomerOnly: payload.newCustomerOnly ?? false,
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
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  },

  async getUsers(filter: AdminUserFilter = {}): Promise<AdminUserRecord[]> {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (filter.search?.trim()) params.set('search', filter.search.trim());
      if (filter.role && filter.role !== 'ALL') params.set('role', filter.role);
      if (filter.branchId && filter.branchId !== 'ALL') params.set('branchId', filter.branchId);
      const qs = params.toString();
      return apiRequest<AdminUserRecord[]>(
        qs ? `${API_ENDPOINTS.ADMIN.USERS}?${qs}` : API_ENDPOINTS.ADMIN.USERS
      );
    }
    await delay(100);
    const list = mockAdminStore.getAdminUsers();
    const q = filter.search?.trim().toLowerCase() ?? '';
    return list.filter((u) => {
      if (filter.role && filter.role !== 'ALL' && u.role !== filter.role) return false;
      if (filter.branchId && filter.branchId !== 'ALL' && u.branchId !== filter.branchId) return false;
      if (!q) return true;
      return `${u.fullName} ${u.email} ${u.phone} ${u.branchName ?? ''} ${u.referralCode}`
        .toLowerCase()
        .includes(q);
    });
  },

  async createUser(payload: AdminUserCreatePayload): Promise<AdminUserRecord> {
    if (!USE_MOCK) {
      return apiRequest<AdminUserRecord>(API_ENDPOINTS.ADMIN.USERS, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    await delay(120);
    const list = mockAdminStore.getAdminUsers();
    const email = payload.email.trim().toLowerCase();
    if (list.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('Email này đã được đăng ký tài khoản PetCare.');
    }
    const branch =
      payload.role === 'STAFF' && payload.branchId
        ? mockAdminStore.getBranches().find((b) => b.id === payload.branchId)
        : undefined;
    const created: AdminUserRecord = {
      id: `user_${Date.now()}`,
      fullName: payload.fullName.trim(),
      email,
      phone: payload.phone.trim(),
      role: payload.role,
      branchId: payload.role === 'STAFF' ? (branch?.id ?? payload.branchId ?? null) : null,
      branchName: payload.role === 'STAFF' ? (branch?.name ?? null) : null,
      referralCode: `PET_${String(Date.now()).slice(-6)}`,
      active: payload.active ?? true,
      createdAt: new Date().toISOString(),
      checkinCount: 0,
      orderCount: 0,
    };
    mockAdminStore.saveAdminUsers([created, ...list]);
    return created;
  },

  async updateUser(id: string, payload: AdminUserUpdatePayload): Promise<AdminUserRecord> {
    if (!USE_MOCK) {
      return apiRequest<AdminUserRecord>(API_ENDPOINTS.ADMIN.USER_BY_ID(id), {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    await delay(120);
    const list = mockAdminStore.getAdminUsers();
    const idx = list.findIndex((u) => u.id === id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản.');
    const branch =
      payload.role === 'STAFF' && payload.branchId
        ? mockAdminStore.getBranches().find((b) => b.id === payload.branchId)
        : undefined;
    const updated: AdminUserRecord = {
      ...list[idx],
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      role: payload.role,
      branchId: payload.role === 'STAFF' ? (branch?.id ?? payload.branchId ?? null) : null,
      branchName: payload.role === 'STAFF' ? (branch?.name ?? null) : null,
      active: payload.active,
    };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveAdminUsers(next);
    return updated;
  },

  async toggleUserActive(id: string): Promise<AdminUserRecord> {
    if (!USE_MOCK) {
      return apiRequest<AdminUserRecord>(API_ENDPOINTS.ADMIN.USER_BY_ID(id), {
        method: 'PATCH',
        body: JSON.stringify({ toggleActive: true }),
      });
    }
    await delay(100);
    const list = mockAdminStore.getAdminUsers();
    const idx = list.findIndex((u) => u.id === id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản.');
    const updated: AdminUserRecord = { ...list[idx], active: !list[idx].active };
    const next = [...list];
    next[idx] = updated;
    mockAdminStore.saveAdminUsers(next);
    return updated;
  },

  async deleteUser(id: string): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.ADMIN.USER_BY_ID(id), { method: 'DELETE' });
      return;
    }
    await delay(100);
    mockAdminStore.saveAdminUsers(mockAdminStore.getAdminUsers().filter((u) => u.id !== id));
  },

  resetMockDatabase(): void {
    mockMonthlyTarget = null;
    mockAdminStore.resetAll();
  },
};
