import type {
  AdminAnalyticsOverview,
  AdminOrderRecord,
  AnalyticsFilter,
  Branch,
  BranchDistributionItem,
  CategoryMixItem,
  ClvSegmentItem,
  CrossSellBreakdownItem,
  CustomerRetentionPoint,
  FulfillmentMonthPoint,
  MonthlyChannelPoint,
  MonthlyRevenuePoint,
  PetService,
  Product,
  ProductCategory,
  RevenueComparisonSummary,
  RevenuePeriodComparePoint,
  ServiceCategory,
  TimeSlotHeatmapCell,
  TopPerformerItem,
  UtmAttributionItem,
  WeekdayRevenuePoint,
} from '@common/types';
import { mockConversionFunnel } from './mockConversionFunnel';

export const CATEGORY_LABELS: Record<ProductCategory | ServiceCategory, string> = {
  FOOD: 'Thức ăn dinh dưỡng',
  ACCESSORY: 'Phụ kiện',
  HYGIENE: 'Vệ sinh & Chăm sóc',
  HEALTH: 'Sức khỏe thú y',
  TOY: 'Đồ chơi',
  SPA: 'Tắm & Thư giãn Spa',
  GROOMING: 'Cắt tỉa Tạo kiểu',
  VET_CHECKUP: 'Khám Thú y định kỳ',
  VACCINATION: 'Tiêm phòng Vaccine',
  HOTEL: 'Khách sạn Thú cưng',
};

const PRODUCT_CATEGORIES = new Set<string>(['FOOD', 'ACCESSORY', 'HYGIENE', 'HEALTH', 'TOY']);
const SERVICE_CATEGORIES = new Set<string>(['SPA', 'GROOMING', 'VET_CHECKUP', 'VACCINATION', 'HOTEL']);

const UTM_CHANNEL_LABELS: Record<string, string> = {
  facebook: 'Facebook Ads',
  google_seo: 'Google SEO',
  tiktok: 'TikTok Video',
  affiliate: 'Affiliate CTV',
  email: 'Email Nhắc lịch',
  direct: 'Truy cập trực tiếp',
};

const UTM_BASE_CR: Record<string, number> = {
  facebook: 3.4,
  google_seo: 4.8,
  tiktok: 2.6,
  affiliate: 7.9,
  email: 6.2,
  direct: 4.1,
};

export function getCategoryLabel(key?: string): string {
  if (!key || key === 'ALL') return 'Tất cả danh mục';
  return CATEGORY_LABELS[key as ProductCategory | ServiceCategory] ?? key;
}

function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

function monthLabelOf(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `Thg ${m}/${y.slice(-2)}`;
}

function previousMonthKeyOf(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (month <= 1) return `${year - 1}-12`;
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

function getQuarterOfMonthKey(monthKey: string): { year: number; quarter: number; label: string } {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const quarter = Math.ceil(month / 3);
  return { year, quarter, label: `Q${quarter}/${String(year).slice(-2)}` };
}

function getQuarterMonthKeys(year: number, quarter: number): [string, string, string] {
  const startMonth = (quarter - 1) * 3 + 1;
  return [
    `${year}-${String(startMonth).padStart(2, '0')}`,
    `${year}-${String(startMonth + 1).padStart(2, '0')}`,
    `${year}-${String(startMonth + 2).padStart(2, '0')}`,
  ];
}

function getPreviousQuarter(year: number, quarter: number): { year: number; quarter: number; label: string } {
  const prevYear = quarter === 1 ? year - 1 : year;
  const prevQuarter = quarter === 1 ? 4 : quarter - 1;
  return { year: prevYear, quarter: prevQuarter, label: `Q${prevQuarter}/${String(prevYear).slice(-2)}` };
}

function isValidRevenueOrder(ord: AdminOrderRecord): boolean {
  return ord.status !== 'CANCELLED' && ord.status !== 'FAILED' && ord.status !== 'PENDING_PAYMENT';
}

function resolveRangeCutoffMs(
  orders: AdminOrderRecord[],
  range: AnalyticsFilter['range']
): number | null {
  if (range === 'all' || orders.length === 0) return null;
  const maxTime = orders.reduce((m, o) => Math.max(m, new Date(o.createdAt).getTime()), 0);
  const anchor = new Date(Math.max(Date.now(), maxTime));
  const days = range === '30d' ? 30 : range === '90d' ? 90 : 180;
  anchor.setHours(0, 0, 0, 0);
  anchor.setDate(anchor.getDate() - days);
  return anchor.getTime();
}

function filterOrdersByRange(
  orders: AdminOrderRecord[],
  range: AnalyticsFilter['range']
): AdminOrderRecord[] {
  const cutoff = resolveRangeCutoffMs(orders, range);
  if (cutoff === null) return orders;
  return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
}

function resolveOrderBranchIds(ord: AdminOrderRecord): string[] {
  const ids = new Set<string>();
  if (ord.branchId) ids.add(ord.branchId);
  ord.bookings.forEach((bk) => {
    if (bk.branchId) ids.add(bk.branchId);
  });
  return [...ids];
}

function shortBranchName(branch: Branch): string {
  if (branch.name.includes('Quận 1')) return 'Q.1 · HCM';
  if (branch.name.includes('Phú Nhuận')) return 'Phú Nhuận · HCM';
  if (branch.name.includes('Thủ Đức')) return 'Thủ Đức · HCM';
  if (branch.name.includes('Cầu Giấy')) return 'Cầu Giấy · HN';
  return branch.district || branch.name;
}

export interface AugmentedAnalyticsResult {
  overview: AdminAnalyticsOverview;
  slowProducts: TopPerformerItem[];
  slowServices: TopPerformerItem[];
  categoryMix: CategoryMixItem[];
  branchDistribution: BranchDistributionItem[];
  weekdayRevenue: WeekdayRevenuePoint[];
  fulfillmentSla: FulfillmentMonthPoint[];
  customerRetention: CustomerRetentionPoint[];
  revenueComparison: RevenueComparisonSummary;
  monthlyChannelTrend: MonthlyChannelPoint[];
  hasDetailData: boolean;
}

export function augmentAnalyticsOverview({
  overview,
  orders,
  products,
  services,
  branches,
  filter,
  hasOrderDetailAccess,
}: {
  overview: AdminAnalyticsOverview;
  orders: AdminOrderRecord[];
  products: Product[];
  services: PetService[];
  branches: Branch[];
  filter: AnalyticsFilter;
  hasOrderDetailAccess: boolean;
}): AugmentedAnalyticsResult {
  const productById = new Map(products.map((p) => [p.id, p]));
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const serviceByName = new Map(services.map((s) => [s.name, s]));

  const hasDetailData = hasOrderDetailAccess && (orders.length > 0 || products.length > 0);
  const selectedCategory = filter.category && filter.category !== 'ALL' ? filter.category : 'ALL';

  const resolveBookingCategory = (bk: AdminOrderRecord['bookings'][number]): ServiceCategory => {
    const srv =
      (bk.serviceId ? serviceById.get(bk.serviceId) : undefined) ??
      serviceByName.get(bk.serviceName);
    return srv?.category ?? 'SPA';
  };

  const resolveBookingPrice = (bk: AdminOrderRecord['bookings'][number]): number => {
    const srv =
      (bk.serviceId ? serviceById.get(bk.serviceId) : undefined) ??
      serviceByName.get(bk.serviceName);
    return bk.unitPrice ?? srv?.price ?? 250_000;
  };

  const matchesCategoryFilter = (ord: AdminOrderRecord): boolean => {
    if (selectedCategory === 'ALL') return true;
    if (PRODUCT_CATEGORIES.has(selectedCategory)) {
      return ord.productItems.some(
        (it) => productById.get(it.productId)?.category === selectedCategory
      );
    }
    return ord.bookings.some(
      (bk) => bk.status !== 'CANCELLED' && resolveBookingCategory(bk) === selectedCategory
    );
  };

  const getOrderScopedRevenue = (ord: AdminOrderRecord): number => {
    if (selectedCategory === 'ALL') return ord.totalAmount;
    if (PRODUCT_CATEGORIES.has(selectedCategory)) {
      return ord.productItems
        .filter((it) => productById.get(it.productId)?.category === selectedCategory)
        .reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    }
    return ord.bookings
      .filter((bk) => bk.status !== 'CANCELLED' && resolveBookingCategory(bk) === selectedCategory)
      .reduce((s, bk) => s + resolveBookingPrice(bk), 0);
  };

  // All-time orders matching Branch + UTM (used to give 30d/90d charts full prior-month/quarter comparison context)
  const historyOrdersBeforeCategory = orders.filter((o) => {
    if (filter.branchId !== 'ALL' && !resolveOrderBranchIds(o).includes(filter.branchId)) {
      return false;
    }
    if (filter.utmSource !== 'ALL' && (o.utmSource ?? 'direct') !== filter.utmSource) return false;
    return true;
  });

  // Timeline window keeps at least 6 calendar months when user picks 30d/90d/180d so monthly trend & SLA/Retention show prior context cleanly
  const timelineScopeOrders =
    filter.range === 'all'
      ? historyOrdersBeforeCategory
      : (() => {
          const allMonthKeys = [
            ...new Set(historyOrdersBeforeCategory.map((o) => monthKeyOf(o.createdAt))),
          ].sort();
          if (allMonthKeys.length <= 6) return historyOrdersBeforeCategory;
          const recentSet = new Set(allMonthKeys.slice(-6));
          return historyOrdersBeforeCategory.filter((o) => recentSet.has(monthKeyOf(o.createdAt)));
        })();

  const rangeOrders = filterOrdersByRange(orders, filter.range);

  // Scope BEFORE branchId for Geo Branch Distribution Map (respects range, utm, selectedMonth, AND category)
  const ordersForGeo = rangeOrders.filter((o) => {
    if (filter.utmSource !== 'ALL' && (o.utmSource ?? 'direct') !== filter.utmSource) return false;
    if (filter.selectedMonth && monthKeyOf(o.createdAt) !== filter.selectedMonth) return false;
    if (!isValidRevenueOrder(o)) return false;
    return matchesCategoryFilter(o);
  });

  // Scope BEFORE selectedCategory for Category Mix Donut & Snapshot Totals
  const ordersBeforeCategory = rangeOrders.filter((o) => {
    if (filter.branchId !== 'ALL' && !resolveOrderBranchIds(o).includes(filter.branchId)) {
      return false;
    }
    if (filter.utmSource !== 'ALL' && (o.utmSource ?? 'direct') !== filter.utmSource) return false;
    return true;
  });

  const scopedOrdersBeforeCategory = filter.selectedMonth
    ? ordersBeforeCategory.filter((o) => monthKeyOf(o.createdAt) === filter.selectedMonth)
    : ordersBeforeCategory;
  const scopedValidBeforeCategory = scopedOrdersBeforeCategory.filter(isValidRevenueOrder);

  // 1. Category Mix Breakdown
  const catAccum = new Map<
    string,
    { label: string; kind: 'PRODUCT' | 'SERVICE'; units: number; revenue: number }
  >();

  if (hasOrderDetailAccess) {
    for (const ord of scopedValidBeforeCategory) {
      for (const item of ord.productItems) {
        const prod = productById.get(item.productId);
        const catKey = prod?.category ?? 'ACCESSORY';
        const cur = catAccum.get(catKey) ?? {
          label: getCategoryLabel(catKey),
          kind: 'PRODUCT' as const,
          units: 0,
          revenue: 0,
        };
        cur.units += item.quantity;
        cur.revenue += item.unitPrice * item.quantity;
        catAccum.set(catKey, cur);
      }
      for (const bk of ord.bookings) {
        if (bk.status === 'CANCELLED') continue;
        const catKey = resolveBookingCategory(bk);
        const cur = catAccum.get(catKey) ?? {
          label: getCategoryLabel(catKey),
          kind: 'SERVICE' as const,
          units: 0,
          revenue: 0,
        };
        cur.units += 1;
        cur.revenue += resolveBookingPrice(bk);
        catAccum.set(catKey, cur);
      }
    }
  }

  const totalCatRev = Math.max(
    1,
    [...catAccum.values()].reduce((sum, c) => sum + c.revenue, 0)
  );
  const categoryMix: CategoryMixItem[] = [...catAccum.entries()]
    .map(([categoryKey, stats]) => ({
      categoryKey,
      label: stats.label,
      kind: stats.kind,
      units: stats.units,
      revenue: stats.revenue,
      sharePct: Number(((stats.revenue / totalCatRev) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 2. Branch Geo Distribution
  const branchAccum = new Map<
    string,
    { orders: number; bookings: number; revenue: number; utilSum: number; utilCount: number }
  >();
  branches.forEach((b) => {
    branchAccum.set(b.id, { orders: 0, bookings: 0, revenue: 0, utilSum: 0, utilCount: 0 });
  });

  if (hasOrderDetailAccess) {
    for (const ord of ordersForGeo) {
      const targetBranchId = ord.branchId || ord.bookings[0]?.branchId;
      if (!targetBranchId) continue;
      const entry = branchAccum.get(targetBranchId);
      if (!entry) continue;
      entry.orders += 1;
      entry.bookings +=
        selectedCategory !== 'ALL' && SERVICE_CATEGORIES.has(selectedCategory)
          ? ord.bookings.filter(
              (bk) => bk.status !== 'CANCELLED' && resolveBookingCategory(bk) === selectedCategory
            ).length
          : ord.bookings.length;
      entry.revenue += getOrderScopedRevenue(ord);
    }
  } else {
    overview.heatmapCells.forEach((cell) => {
      const entry = branchAccum.get(cell.branchId);
      if (entry) {
        entry.bookings += cell.bookings;
        entry.orders += cell.bookings;
        entry.revenue += cell.revenue;
      }
    });
  }

  // 3. Top & Slow-moving Products / Services
  const prodPerfMap = new Map<
    string,
    { id: string; name: string; units: number; revenue: number; stock: number }
  >();
  products
    .filter(
      (p) =>
        selectedCategory === 'ALL' ||
        (PRODUCT_CATEGORIES.has(selectedCategory) && p.category === selectedCategory)
    )
    .forEach((p) => {
      prodPerfMap.set(p.id, {
        id: p.id,
        name: p.name,
        units: 0,
        revenue: 0,
        stock: p.stock,
      });
    });

  const srvPerfMap = new Map<string, { id: string; name: string; units: number; revenue: number }>();
  services
    .filter(
      (s) =>
        selectedCategory === 'ALL' ||
        (SERVICE_CATEGORIES.has(selectedCategory) && s.category === selectedCategory)
    )
    .forEach((s) => {
      srvPerfMap.set(s.id, {
        id: s.id,
        name: s.name,
        units: 0,
        revenue: 0,
      });
    });

  if (hasOrderDetailAccess) {
    for (const ord of scopedValidBeforeCategory) {
      for (const item of ord.productItems) {
        const prod = productById.get(item.productId);
        if (selectedCategory !== 'ALL' && prod?.category !== selectedCategory) continue;
        const cur = prodPerfMap.get(item.productId) ?? {
          id: item.productId,
          name: item.name,
          units: 0,
          revenue: 0,
          stock: prod?.stock ?? 0,
        };
        cur.units += item.quantity;
        cur.revenue += item.unitPrice * item.quantity;
        prodPerfMap.set(item.productId, cur);
      }

      for (const bk of ord.bookings) {
        if (bk.status === 'CANCELLED') continue;
        const srv =
          (bk.serviceId ? serviceById.get(bk.serviceId) : undefined) ??
          serviceByName.get(bk.serviceName);
        if (selectedCategory !== 'ALL' && resolveBookingCategory(bk) !== selectedCategory) continue;
        const srvId = srv?.id ?? bk.serviceId ?? bk.serviceName;
        const cur = srvPerfMap.get(srvId) ?? {
          id: srvId,
          name: bk.serviceName,
          units: 0,
          revenue: 0,
        };
        cur.units += 1;
        cur.revenue += resolveBookingPrice(bk);
        srvPerfMap.set(srvId, cur);
      }
    }
  }

  const allProdPerf = [...prodPerfMap.values()];
  const totalProdRev = Math.max(
    1,
    allProdPerf.reduce((sum, p) => sum + p.revenue, 0)
  );
  const computedTopProducts: TopPerformerItem[] = [...allProdPerf]
    .filter((p) => p.units > 0 || p.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 5)
    .map((p) => ({
      ...p,
      sharePct: Number(((p.revenue / totalProdRev) * 100).toFixed(1)),
    }));

  const slowProducts: TopPerformerItem[] = hasOrderDetailAccess
    ? [...allProdPerf]
        .sort((a, b) => a.units - b.units || a.revenue - b.revenue || b.stock - a.stock)
        .slice(0, 5)
        .map((p) => ({
          ...p,
          sharePct: Number(((p.revenue / totalProdRev) * 100).toFixed(1)),
        }))
    : [];

  const allSrvPerf = [...srvPerfMap.values()];
  const totalSrvRev = Math.max(
    1,
    allSrvPerf.reduce((sum, s) => sum + s.revenue, 0)
  );
  const computedTopServices: TopPerformerItem[] = [...allSrvPerf]
    .filter((s) => s.units > 0 || s.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 5)
    .map((s) => ({
      ...s,
      sharePct: Number(((s.revenue / totalSrvRev) * 100).toFixed(1)),
    }));

  const slowServices: TopPerformerItem[] = hasOrderDetailAccess
    ? [...allSrvPerf]
        .sort((a, b) => a.units - b.units || a.revenue - b.revenue)
        .slice(0, 5)
        .map((s) => ({
          ...s,
          sharePct: Number(((s.revenue / totalSrvRev) * 100).toFixed(1)),
        }))
    : [];

  // 4. Multi-month Timeline Trend + Dynamic Range Growth & Comparisons
  const validHistoryBeforeRange = hasOrderDetailAccess
    ? historyOrdersBeforeCategory.filter(isValidRevenueOrder).filter(matchesCategoryFilter)
    : [];

  const timelineMonthMap = new Map<string, MonthlyRevenuePoint>();
  if (hasOrderDetailAccess) {
    const timelineValid = timelineScopeOrders
      .filter(isValidRevenueOrder)
      .filter(matchesCategoryFilter);
    for (const ord of timelineValid) {
      const mk = monthKeyOf(ord.createdAt);
      const pt = timelineMonthMap.get(mk) ?? {
        monthKey: mk,
        label: monthLabelOf(mk),
        revenue: 0,
        orders: 0,
        crossSellOrders: 0,
        avgOrderValue: 0,
      };
      pt.revenue += getOrderScopedRevenue(ord);
      pt.orders += 1;
      if (ord.bookings.length > 0 && ord.productItems.length > 0) {
        pt.crossSellOrders += 1;
      }
      timelineMonthMap.set(mk, pt);
    }
  }
  const fullTimelineMonthlyTrend: MonthlyRevenuePoint[] = [...timelineMonthMap.values()]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      avgOrderValue: m.orders > 0 ? Math.round(m.revenue / m.orders) : 0,
    }));

  const historyByMonth = new Map<string, { revenue: number; orders: number }>();
  validHistoryBeforeRange.forEach((o) => {
    const mk = monthKeyOf(o.createdAt);
    const prev = historyByMonth.get(mk) ?? { revenue: 0, orders: 0 };
    prev.revenue += getOrderScopedRevenue(o);
    prev.orders += 1;
    historyByMonth.set(mk, prev);
  });
  const sortedHistoryMonths = [...historyByMonth.keys()].sort();

  // Compute Dynamic Period-over-Period Comparison matching the user's top Range filter
  const revenueComparison: RevenueComparisonSummary = {
    points: [],
    periodTabLabel: 'Kỳ này vs Kỳ trước',
    currentSeriesLabel: 'Kỳ hiện tại',
    previousSeriesLabel: 'Kỳ liền trước',
  };

  let dynamicGrowthPct = overview.kpis.revenueGrowthPct;
  let dynamicGrowthLabel = overview.kpis.revenueGrowthLabel;

  if (hasOrderDetailAccess && validHistoryBeforeRange.length > 0) {
    const DAY_BUCKETS = [
      { label: 'N1–6', min: 1, max: 6 },
      { label: 'N7–12', min: 7, max: 12 },
      { label: 'N13–18', min: 13, max: 18 },
      { label: 'N19–24', min: 19, max: 24 },
      { label: 'N25–31', min: 25, max: 31 },
    ];

    const latestMk = sortedHistoryMonths[sortedHistoryMonths.length - 1];
    const latestQ = getQuarterOfMonthKey(latestMk);
    const prevQ = getPreviousQuarter(latestQ.year, latestQ.quarter);

    if (filter.selectedMonth) {
      const curMk = filter.selectedMonth;
      const prevMk = previousMonthKeyOf(curMk);
      const curLabel = monthLabelOf(curMk);
      const prevLabel = monthLabelOf(prevMk);

      revenueComparison.periodTabLabel = `${curLabel} vs ${prevLabel}`;
      revenueComparison.currentSeriesLabel = curLabel;
      revenueComparison.previousSeriesLabel = prevLabel;

      DAY_BUCKETS.forEach((b) => {
        const curSlice = validHistoryBeforeRange.filter((o) => {
          if (monthKeyOf(o.createdAt) !== curMk) return false;
          const day = new Date(o.createdAt).getDate();
          return day >= b.min && day <= b.max;
        });
        const prevSlice = validHistoryBeforeRange.filter((o) => {
          if (monthKeyOf(o.createdAt) !== prevMk) return false;
          const day = new Date(o.createdAt).getDate();
          return day >= b.min && day <= b.max;
        });
        revenueComparison.points.push({
          stepLabel: b.label,
          currentWindowLabel: `${b.label} (${curLabel})`,
          previousWindowLabel: `${b.label} (${prevLabel})`,
          currentRevenue: curSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
          previousRevenue: prevSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
          currentOrders: curSlice.length,
          previousOrders: prevSlice.length,
        });
      });

      const curMonthStats = historyByMonth.get(curMk);
      const prevMonthStats = historyByMonth.get(prevMk);
      const curRev = curMonthStats?.revenue ?? 0;
      const prevRev = prevMonthStats?.revenue ?? 0;
      dynamicGrowthLabel = `${curLabel} so với ${prevLabel}`;
      dynamicGrowthPct =
        prevRev > 0 ? Number((((curRev - prevRev) / prevRev) * 100).toFixed(1)) : 0;
    } else if (filter.range === '30d') {
      // 30 days = "Tháng này so với các tháng trước"
      const curCalMk = monthKeyOf(new Date(Date.now()).toISOString());
      const curMk = historyByMonth.has(curCalMk) ? curCalMk : latestMk;
      const prevMk = previousMonthKeyOf(curMk);
      const curLabel = monthLabelOf(curMk);
      const prevLabel = monthLabelOf(prevMk);

      const priorMonths = sortedHistoryMonths.filter((mk) => mk < curMk);
      const priorAvgRev =
        priorMonths.length > 0
          ? Math.round(
              priorMonths.reduce((s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0), 0) /
                priorMonths.length
            )
          : undefined;

      revenueComparison.periodTabLabel = 'Tháng này vs Tháng trước';
      revenueComparison.currentSeriesLabel = `Tháng này (${curLabel})`;
      revenueComparison.previousSeriesLabel = `Tháng trước (${prevLabel})`;
      revenueComparison.baselineAvgMonthlyRevenue = priorAvgRev;
      revenueComparison.baselineMonthsCount = priorMonths.length;

      DAY_BUCKETS.forEach((b) => {
        const curSlice = validHistoryBeforeRange.filter((o) => {
          if (monthKeyOf(o.createdAt) !== curMk) return false;
          const day = new Date(o.createdAt).getDate();
          return day >= b.min && day <= b.max;
        });
        const prevSlice = validHistoryBeforeRange.filter((o) => {
          if (monthKeyOf(o.createdAt) !== prevMk) return false;
          const day = new Date(o.createdAt).getDate();
          return day >= b.min && day <= b.max;
        });
        revenueComparison.points.push({
          stepLabel: b.label,
          currentWindowLabel: `${b.label} (${curLabel})`,
          previousWindowLabel: `${b.label} (${prevLabel})`,
          currentRevenue: curSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
          previousRevenue: prevSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
          currentOrders: curSlice.length,
          previousOrders: prevSlice.length,
        });
      });

      const curRev = historyByMonth.get(curMk)?.revenue ?? 0;
      const prevRev = historyByMonth.get(prevMk)?.revenue ?? 0;
      dynamicGrowthLabel = `${curLabel} so với ${prevLabel}`;
      dynamicGrowthPct =
        prevRev > 0 ? Number((((curRev - prevRev) / prevRev) * 100).toFixed(1)) : 0;
    } else if (filter.range === '90d') {
      // 90 days = "Quý này so với các quý trước"
      const curQuarterMonths = getQuarterMonthKeys(latestQ.year, latestQ.quarter);
      const prevQuarterMonths = getQuarterMonthKeys(prevQ.year, prevQ.quarter);

      revenueComparison.periodTabLabel = 'Quý này vs Quý trước';
      revenueComparison.currentSeriesLabel = `Quý này (${latestQ.label})`;
      revenueComparison.previousSeriesLabel = `Quý trước (${prevQ.label})`;

      const halfLabel = (mk: string, secondHalf: boolean) => {
        const mShort = `T${mk.slice(5)}`;
        return secondHalf ? `16+ ${mShort}` : `1–15 ${mShort}`;
      };

      const pts: RevenuePeriodComparePoint[] = [];
      for (let i = 0; i < 3; i += 1) {
        const cMk = curQuarterMonths[i];
        const pMk = prevQuarterMonths[i];
        ([false, true] as const).forEach((secondHalf) => {
          const curSlice = validHistoryBeforeRange.filter((o) => {
            if (monthKeyOf(o.createdAt) !== cMk) return false;
            const d = new Date(o.createdAt).getDate();
            return secondHalf ? d > 15 : d <= 15;
          });
          const prevSlice = validHistoryBeforeRange.filter((o) => {
            if (monthKeyOf(o.createdAt) !== pMk) return false;
            const d = new Date(o.createdAt).getDate();
            return secondHalf ? d > 15 : d <= 15;
          });
          pts.push({
            stepLabel: halfLabel(cMk, secondHalf),
            currentWindowLabel: `${secondHalf ? '16–cuối' : '1–15'} ${monthLabelOf(cMk)}`,
            previousWindowLabel: `${secondHalf ? '16–cuối' : '1–15'} ${monthLabelOf(pMk)}`,
            currentRevenue: curSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
            previousRevenue: prevSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
            currentOrders: curSlice.length,
            previousOrders: prevSlice.length,
          });
        });
      }
      revenueComparison.points = pts;

      const curQRev = curQuarterMonths.reduce(
        (s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0),
        0
      );
      const prevQRev = prevQuarterMonths.reduce(
        (s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0),
        0
      );
      dynamicGrowthLabel = `${latestQ.label} so với ${prevQ.label}`;
      dynamicGrowthPct =
        prevQRev > 0 ? Number((((curQRev - prevQRev) / prevQRev) * 100).toFixed(1)) : 0;
    } else if (filter.range === '180d') {
      // 180 days: compare 6-month half vs prior 6-month half if available, else current Quarter vs prior Quarter inside 180d
      const cutoffMs = resolveRangeCutoffMs(validHistoryBeforeRange, '180d');
      const hasPrior180 =
        cutoffMs !== null &&
        validHistoryBeforeRange.some((o) => new Date(o.createdAt).getTime() < cutoffMs);

      if (hasPrior180 && sortedHistoryMonths.length >= 12) {
        const recent6 = sortedHistoryMonths.slice(-6);
        const prior6 = sortedHistoryMonths.slice(-12, -6);
        revenueComparison.periodTabLabel = '6 tháng gần nhất';
        revenueComparison.currentSeriesLabel = '6 tháng này';
        revenueComparison.previousSeriesLabel = '6 tháng trước';
        recent6.forEach((cMk, idx) => {
          const pMk = prior6[idx];
          const curStats = historyByMonth.get(cMk);
          const prevStats = pMk ? historyByMonth.get(pMk) : undefined;
          revenueComparison.points.push({
            stepLabel: `Thg ${idx + 1}`,
            currentWindowLabel: monthLabelOf(cMk),
            previousWindowLabel: pMk ? monthLabelOf(pMk) : 'Trước đó',
            currentRevenue: curStats?.revenue ?? 0,
            previousRevenue: prevStats?.revenue ?? 0,
            currentOrders: curStats?.orders ?? 0,
            previousOrders: prevStats?.orders ?? 0,
          });
        });
        const cur6Rev = recent6.reduce((s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0), 0);
        const prev6Rev = prior6.reduce((s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0), 0);
        dynamicGrowthLabel = '6 tháng này so với 6 tháng trước';
        dynamicGrowthPct =
          prev6Rev > 0 ? Number((((cur6Rev - prev6Rev) / prev6Rev) * 100).toFixed(1)) : 0;
      } else {
        const curQuarterMonths = getQuarterMonthKeys(latestQ.year, latestQ.quarter);
        const prevQuarterMonths = getQuarterMonthKeys(prevQ.year, prevQ.quarter);
        revenueComparison.periodTabLabel = `${latestQ.label} vs ${prevQ.label}`;
        revenueComparison.currentSeriesLabel = `Nửa sau (${latestQ.label})`;
        revenueComparison.previousSeriesLabel = `Nửa đầu (${prevQ.label})`;

        for (let i = 0; i < 3; i += 1) {
          const cMk = curQuarterMonths[i];
          const pMk = prevQuarterMonths[i];
          ([false, true] as const).forEach((secondHalf) => {
            const curSlice = validHistoryBeforeRange.filter((o) => {
              if (monthKeyOf(o.createdAt) !== cMk) return false;
              const d = new Date(o.createdAt).getDate();
              return secondHalf ? d > 15 : d <= 15;
            });
            const prevSlice = validHistoryBeforeRange.filter((o) => {
              if (monthKeyOf(o.createdAt) !== pMk) return false;
              const d = new Date(o.createdAt).getDate();
              return secondHalf ? d > 15 : d <= 15;
            });
            revenueComparison.points.push({
              stepLabel: `${secondHalf ? '16+' : '1–15'} T${cMk.slice(5)}`,
              currentWindowLabel: `${secondHalf ? '16–cuối' : '1–15'} ${monthLabelOf(cMk)}`,
              previousWindowLabel: `${secondHalf ? '16–cuối' : '1–15'} ${monthLabelOf(pMk)}`,
              currentRevenue: curSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
              previousRevenue: prevSlice.reduce((s, o) => s + getOrderScopedRevenue(o), 0),
              currentOrders: curSlice.length,
              previousOrders: prevSlice.length,
            });
          });
        }
        const curQRev = curQuarterMonths.reduce(
          (s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0),
          0
        );
        const prevQRev = prevQuarterMonths.reduce(
          (s, mk) => s + (historyByMonth.get(mk)?.revenue ?? 0),
          0
        );
        dynamicGrowthLabel = `${latestQ.label} so với ${prevQ.label}`;
        dynamicGrowthPct =
          prevQRev > 0 ? Number((((curQRev - prevQRev) / prevQRev) * 100).toFixed(1)) : 0;
      }
    } else {
      // 'all' = Month-over-Month progression across all history
      revenueComparison.periodTabLabel = 'Từng tháng vs Tháng trước';
      revenueComparison.currentSeriesLabel = 'Tháng đang xét';
      revenueComparison.previousSeriesLabel = 'Tháng liền trước';

      if (fullTimelineMonthlyTrend.length >= 2) {
        for (let i = 1; i < fullTimelineMonthlyTrend.length; i += 1) {
          const cur = fullTimelineMonthlyTrend[i];
          const prev = fullTimelineMonthlyTrend[i - 1];
          revenueComparison.points.push({
            stepLabel: cur.label,
            currentWindowLabel: cur.label,
            previousWindowLabel: prev.label,
            currentRevenue: cur.revenue,
            previousRevenue: prev.revenue,
            currentOrders: cur.orders,
            previousOrders: prev.orders,
          });
        }
        const last = fullTimelineMonthlyTrend[fullTimelineMonthlyTrend.length - 1];
        const prev = fullTimelineMonthlyTrend[fullTimelineMonthlyTrend.length - 2];
        dynamicGrowthLabel = `${last.label} so với ${prev.label}`;
        dynamicGrowthPct =
          prev.revenue > 0
            ? Number((((last.revenue - prev.revenue) / prev.revenue) * 100).toFixed(1))
            : 0;
      }
    }
  }

  // 4b. Action items & filtered safety alerts
  const scopedBranchActionItems = hasOrderDetailAccess
    ? {
        pendingOrders: orders.filter(
          (o) =>
            o.status === 'PENDING_PAYMENT' &&
            (filter.branchId === 'ALL' || resolveOrderBranchIds(o).includes(filter.branchId)) &&
            matchesCategoryFilter(o)
        ).length,
        processingOrders: orders.filter(
          (o) =>
            o.status === 'PROCESSING' &&
            (filter.branchId === 'ALL' || resolveOrderBranchIds(o).includes(filter.branchId)) &&
            matchesCategoryFilter(o)
        ).length,
        lowStockProducts:
          selectedCategory === 'ALL'
            ? overview.actionItems.lowStockProducts
            : PRODUCT_CATEGORIES.has(selectedCategory)
              ? products.filter(
                  (p) => p.category === selectedCategory && p.stock > 0 && p.stock <= 5
                ).length
              : 0,
        outOfStockProducts:
          selectedCategory === 'ALL'
            ? overview.actionItems.outOfStockProducts
            : PRODUCT_CATEGORIES.has(selectedCategory)
              ? products.filter((p) => p.category === selectedCategory && p.stock <= 0).length
              : 0,
      }
    : overview.actionItems;

  const filteredAlerts = overview.safety.recentAlerts.filter((a) => {
    if (filter.branchId !== 'ALL' && a.branchId && a.branchId !== filter.branchId) return false;
    if (filter.selectedMonth && a.timestamp.slice(0, 7) !== filter.selectedMonth) return false;
    return true;
  });

  // Safety monthly timeline over timelineScopeOrders so 30d/90d charts also keep full recent trend
  const safetyTimelineMap = new Map<
    string,
    { monthKey: string; label: string; failedPayments: number; cancelledOrders: number }
  >();
  if (hasOrderDetailAccess) {
    timelineScopeOrders.filter(matchesCategoryFilter).forEach((ord) => {
      const mk = monthKeyOf(ord.createdAt);
      const entry = safetyTimelineMap.get(mk) ?? {
        monthKey: mk,
        label: monthLabelOf(mk),
        failedPayments: 0,
        cancelledOrders: 0,
      };
      if (ord.status === 'FAILED') entry.failedPayments += 1;
      else if (ord.status === 'CANCELLED') entry.cancelledOrders += 1;
      safetyTimelineMap.set(mk, entry);
    });
  }
  const baseSafetyByMonth = new Map(overview.safety.monthlyTrend.map((m) => [m.monthKey, m]));
  const timelineSafetyMonthlyTrend = hasOrderDetailAccess
    ? [...safetyTimelineMap.values()]
        .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
        .map((s) => {
          const base = baseSafetyByMonth.get(s.monthKey);
          return {
            ...s,
            suspiciousClicks: base?.suspiciousClicks ?? 0,
            authAlerts: base?.authAlerts ?? 0,
          };
        })
    : overview.safety.monthlyTrend;

  let effectiveOverview: AdminAnalyticsOverview = overview;

  if (selectedCategory !== 'ALL' && hasOrderDetailAccess) {
    const catOrdersAll = ordersBeforeCategory.filter(matchesCategoryFilter);
    const scopedCatOrders = filter.selectedMonth
      ? catOrdersAll.filter((o) => monthKeyOf(o.createdAt) === filter.selectedMonth)
      : catOrdersAll;
    const validCatOrders = scopedCatOrders.filter(isValidRevenueOrder);

    const totalRevenue = validCatOrders.reduce((s, o) => s + getOrderScopedRevenue(o), 0);
    const completedOrders = validCatOrders.filter(
      (o) => o.status === 'COMPLETED' || o.status === 'PAID'
    ).length;

    const segTotals = {
      BOOKING_ONLY: { orders: 0, revenue: 0 },
      PRODUCT_ONLY: { orders: 0, revenue: 0 },
      CROSS_SELL: { orders: 0, revenue: 0 },
    };
    for (const ord of validCatOrders) {
      const hasB = ord.bookings.length > 0;
      const hasP = ord.productItems.length > 0;
      const key = hasB && hasP ? 'CROSS_SELL' : hasB ? 'BOOKING_ONLY' : 'PRODUCT_ONLY';
      segTotals[key].orders += 1;
      segTotals[key].revenue += getOrderScopedRevenue(ord);
    }
    const validCatCount = Math.max(1, validCatOrders.length);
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
        sharePct:
          validCatOrders.length > 0 ? Number(((item.orders / validCatCount) * 100).toFixed(1)) : 0,
      };
    });
    const crossSellItem = crossSell[0];
    const baselineItem = crossSell[1].avgOrderValue > 0 ? crossSell[1] : crossSell[2];
    const crossSellRatePct = crossSellItem.sharePct;
    const crossSellAovLiftPct =
      baselineItem.avgOrderValue > 0 && crossSellItem.avgOrderValue > 0
        ? Number(
            (
              ((crossSellItem.avgOrderValue - baselineItem.avgOrderValue) /
                baselineItem.avgOrderValue) *
              100
            ).toFixed(1)
          )
        : 0;

    const customerSpend = new Map<string, { orders: number; total: number }>();
    for (const ord of validCatOrders) {
      const cid = ord.customerId || ord.customerEmail || ord.customerPhone || ord.orderId;
      const prev = customerSpend.get(cid) ?? { orders: 0, total: 0 };
      prev.orders += 1;
      prev.total += getOrderScopedRevenue(ord);
      customerSpend.set(cid, prev);
    }
    const clvBuckets = [
      { tier: 'Mới (1 đơn)', min: 1, max: 1, customers: 0, totalRevenue: 0 },
      { tier: 'Quay lại (2–3 đơn)', min: 2, max: 3, customers: 0, totalRevenue: 0 },
      { tier: 'Thân thiết (4–6 đơn)', min: 4, max: 6, customers: 0, totalRevenue: 0 },
      { tier: 'VIP (7+ đơn)', min: 7, max: 999, customers: 0, totalRevenue: 0 },
    ];
    for (const info of customerSpend.values()) {
      const bucket =
        clvBuckets.find((b) => info.orders >= b.min && info.orders <= b.max) ?? clvBuckets[0];
      bucket.customers += 1;
      bucket.totalRevenue += info.total;
    }
    const clvSegments: ClvSegmentItem[] = clvBuckets.map((b) => ({
      tier: b.tier,
      customers: b.customers,
      avgClv: b.customers > 0 ? Math.round(b.totalRevenue / b.customers) : 0,
      totalRevenue: b.totalRevenue,
      revenueSharePct:
        totalRevenue > 0 ? Number(((b.totalRevenue / totalRevenue) * 100).toFixed(1)) : 0,
    }));
    const avgClv = customerSpend.size > 0 ? Math.round(totalRevenue / customerSpend.size) : 0;

    const heatmapCellTemplate = new Map(
      overview.heatmapCells.map((c) => [`${c.branchId}__${c.startTime}`, c])
    );
    const activeMonthsCount = Math.max(
      1,
      filter.selectedMonth
        ? 1
        : new Set(ordersForGeo.map((o) => monthKeyOf(o.createdAt))).size
    );
    const fallbackCapacity = Math.max(2, Math.round(activeMonthsCount * 1.9));
    const slotAgg = new Map<string, { bookings: number; revenue: number }>();

    for (const ord of ordersForGeo) {
      for (const bk of ord.bookings) {
        if (bk.status === 'CANCELLED') continue;
        if (
          SERVICE_CATEGORIES.has(selectedCategory) &&
          resolveBookingCategory(bk) !== selectedCategory
        ) {
          continue;
        }
        const bkBranchId = bk.branchId ?? ord.branchId;
        if (!bkBranchId) continue;
        const key = `${bkBranchId}__${bk.startTime}`;
        const cur = slotAgg.get(key) ?? { bookings: 0, revenue: 0 };
        cur.bookings += 1;
        cur.revenue += resolveBookingPrice(bk);
        slotAgg.set(key, cur);
      }
    }

    const heatmapCells: TimeSlotHeatmapCell[] = overview.heatmapCells.map((baseCell) => {
      const stats = slotAgg.get(`${baseCell.branchId}__${baseCell.startTime}`) ?? {
        bookings: 0,
        revenue: 0,
      };
      const cap =
        heatmapCellTemplate.get(`${baseCell.branchId}__${baseCell.startTime}`)?.capacity ||
        fallbackCapacity;
      return {
        ...baseCell,
        bookings: stats.bookings,
        capacity: cap,
        utilizationPct: Math.min(96, Math.round((stats.bookings / Math.max(1, cap)) * 100)),
        revenue: stats.revenue,
      };
    });

    const relevantCells =
      filter.branchId === 'ALL'
        ? heatmapCells
        : heatmapCells.filter((c) => c.branchId === filter.branchId);
    const avgUtilizationPct =
      relevantCells.length > 0
        ? Math.round(relevantCells.reduce((s, c) => s + c.utilizationPct, 0) / relevantCells.length)
        : 0;

    const utmOrdersCat = rangeOrders.filter((o) => {
      if (filter.branchId !== 'ALL' && !resolveOrderBranchIds(o).includes(filter.branchId)) {
        return false;
      }
      if (filter.selectedMonth && monthKeyOf(o.createdAt) !== filter.selectedMonth) return false;
      if (!isValidRevenueOrder(o)) return false;
      return matchesCategoryFilter(o);
    });
    const baseRateBySource = new Map(
      overview.utmAttribution.map((u) => [u.utmSource, u.conversionRate])
    );
    const utmStats = new Map<string, { orders: number; revenue: number }>();
    Object.keys(UTM_CHANNEL_LABELS).forEach((k) => utmStats.set(k, { orders: 0, revenue: 0 }));
    for (const ord of utmOrdersCat) {
      const src = ord.utmSource && UTM_CHANNEL_LABELS[ord.utmSource] ? ord.utmSource : 'direct';
      const cur = utmStats.get(src)!;
      cur.orders += 1;
      cur.revenue += getOrderScopedRevenue(ord);
    }
    const utmAttribution: UtmAttributionItem[] = [...utmStats.entries()]
      .map(([utmSource, stats]) => {
        const cr = baseRateBySource.get(utmSource) ?? UTM_BASE_CR[utmSource] ?? 3.5;
        const visits = stats.orders > 0 ? Math.round((stats.orders / cr) * 100) : 0;
        return {
          utmSource,
          label: UTM_CHANNEL_LABELS[utmSource],
          visits,
          orders: stats.orders,
          revenue: stats.revenue,
          conversionRate: cr,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);

    const scopedSafetyCount = Math.max(1, scopedCatOrders.length);
    const failedCat = scopedCatOrders.filter((o) => o.status === 'FAILED').length;
    const cancelledCat = scopedCatOrders.filter((o) => o.status === 'CANCELLED').length;
    const funnel = mockConversionFunnel([], scopedCatOrders, filter);

    effectiveOverview = {
      ...overview,
      kpis: {
        totalRevenue,
        revenueGrowthPct: dynamicGrowthPct,
        revenueGrowthLabel: dynamicGrowthLabel,
        totalOrders: scopedCatOrders.length,
        completedOrders,
        crossSellRatePct,
        crossSellAovLiftPct,
        avgUtilizationPct,
        avgClv,
      },
      actionItems: scopedBranchActionItems,
      monthlyTrend: fullTimelineMonthlyTrend,
      heatmapCells,
      crossSell,
      clvSegments,
      utmAttribution,
      topProducts: computedTopProducts,
      topServices: computedTopServices,
      funnel,
      safety: {
        ...overview.safety,
        paymentFailRatePct:
          scopedCatOrders.length > 0
            ? Number(((failedCat / scopedSafetyCount) * 100).toFixed(1))
            : 0,
        abnormalCancelRatePct:
          scopedCatOrders.length > 0
            ? Number(((cancelledCat / scopedSafetyCount) * 100).toFixed(1))
            : 0,
        monthlyTrend: timelineSafetyMonthlyTrend,
        recentAlerts: filteredAlerts,
      },
    };
  } else {
    effectiveOverview = {
      ...overview,
      kpis: {
        ...overview.kpis,
        revenueGrowthPct: hasOrderDetailAccess ? dynamicGrowthPct : overview.kpis.revenueGrowthPct,
        revenueGrowthLabel: hasOrderDetailAccess
          ? dynamicGrowthLabel
          : overview.kpis.revenueGrowthLabel,
      },
      monthlyTrend:
        hasOrderDetailAccess && fullTimelineMonthlyTrend.length > 0
          ? fullTimelineMonthlyTrend
          : overview.monthlyTrend,
      actionItems: scopedBranchActionItems,
      safety: {
        ...overview.safety,
        monthlyTrend: timelineSafetyMonthlyTrend,
        recentAlerts: filteredAlerts,
      },
      topProducts: overview.topProducts.map((tp) => ({
        ...tp,
        stock: productById.get(tp.id)?.stock,
      })),
    };
  }

  // Finalize Branch Distribution
  effectiveOverview.heatmapCells.forEach((cell) => {
    const entry = branchAccum.get(cell.branchId);
    if (entry) {
      entry.utilSum += cell.utilizationPct;
      entry.utilCount += 1;
    }
  });
  const totalGeoRevenue = Math.max(
    1,
    [...branchAccum.values()].reduce((sum, b) => sum + b.revenue, 0)
  );
  const branchDistribution: BranchDistributionItem[] = branches
    .map((branch) => {
      const stats = branchAccum.get(branch.id) ?? {
        orders: 0,
        bookings: 0,
        revenue: 0,
        utilSum: 0,
        utilCount: 0,
      };
      return {
        branchId: branch.id,
        name: branch.name,
        shortName: shortBranchName(branch),
        city: branch.city,
        district: branch.district,
        lat: branch.lat,
        lng: branch.lng,
        orders: stats.orders,
        bookings: stats.bookings,
        revenue: stats.revenue,
        avgUtilizationPct:
          stats.utilCount > 0 ? Math.round(stats.utilSum / stats.utilCount) : 0,
        sharePct:
          stats.revenue > 0 ? Number(((stats.revenue / totalGeoRevenue) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // 5. Weekday Channel & Payment Revenue (Mon..Sun)
  const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const weekdayRevenue: WeekdayRevenuePoint[] = WEEKDAY_LABELS.map((dayLabel, dayIndex) => ({
    dayIndex,
    dayLabel,
    productRevenue: 0,
    serviceRevenue: 0,
    vnpayRevenue: 0,
    storeRevenue: 0,
    orders: 0,
  }));

  if (hasOrderDetailAccess) {
    const validWeekdayOrders = scopedValidBeforeCategory.filter(matchesCategoryFilter);
    for (const ord of validWeekdayOrders) {
      const jsDay = new Date(ord.createdAt).getDay();
      const idx = jsDay === 0 ? 6 : jsDay - 1;
      const pt = weekdayRevenue[idx];
      if (!pt) continue;

      const prodRev = ord.productItems
        .filter(
          (it) =>
            selectedCategory === 'ALL' || productById.get(it.productId)?.category === selectedCategory
        )
        .reduce((s, it) => s + it.unitPrice * it.quantity, 0);

      const srvRev = ord.bookings
        .filter((bk) => {
          if (bk.status === 'CANCELLED') return false;
          return selectedCategory === 'ALL' || resolveBookingCategory(bk) === selectedCategory;
        })
        .reduce((s, bk) => s + resolveBookingPrice(bk), 0);

      pt.productRevenue += prodRev;
      pt.serviceRevenue += srvRev;
      pt.orders += 1;

      const orderAmount = selectedCategory === 'ALL' ? ord.totalAmount : prodRev + srvRev;
      if (ord.paymentMethod === 'PAY_AT_STORE') {
        pt.storeRevenue += orderAmount;
      } else {
        pt.vnpayRevenue += orderAmount;
      }
    }
  }

  // 6. Monthly Fulfillment SLA over timelineScopeOrders
  const slaMap = new Map<string, FulfillmentMonthPoint>();
  if (hasOrderDetailAccess) {
    const slaOrders = timelineScopeOrders.filter(matchesCategoryFilter);
    for (const ord of slaOrders) {
      const mk = monthKeyOf(ord.createdAt);
      const entry = slaMap.get(mk) ?? {
        monthKey: mk,
        label: monthLabelOf(mk),
        completedCount: 0,
        pendingCount: 0,
        cancelledCount: 0,
        total: 0,
        slaPct: 0,
      };
      if (ord.status === 'COMPLETED' || ord.status === 'PAID') {
        entry.completedCount += 1;
      } else if (ord.status === 'PROCESSING' || ord.status === 'PENDING_PAYMENT') {
        entry.pendingCount += 1;
      } else {
        entry.cancelledCount += 1;
      }
      entry.total += 1;
      slaMap.set(mk, entry);
    }
  }
  const fulfillmentSla: FulfillmentMonthPoint[] = [...slaMap.values()]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      slaPct: m.total > 0 ? Number(((m.completedCount / m.total) * 100).toFixed(1)) : 0,
    }));

  // 7. Customer Retention over timelineScopeOrders
  const firstOrderTimeByCustomer = new Map<string, number>();
  const customerKeyOf = (ord: AdminOrderRecord) =>
    ord.customerId || ord.customerEmail?.trim().toLowerCase() || ord.customerPhone || ord.orderId;

  if (hasOrderDetailAccess) {
    for (const ord of orders) {
      if (!isValidRevenueOrder(ord)) continue;
      const cKey = customerKeyOf(ord);
      const ts = new Date(ord.createdAt).getTime();
      const prev = firstOrderTimeByCustomer.get(cKey);
      if (prev === undefined || ts < prev) {
        firstOrderTimeByCustomer.set(cKey, ts);
      }
    }
  }

  const retentionMonthSets = new Map<
    string,
    { label: string; newSet: Set<string>; returningSet: Set<string> }
  >();

  if (hasOrderDetailAccess) {
    const retentionOrders = timelineScopeOrders
      .filter(isValidRevenueOrder)
      .filter(matchesCategoryFilter);

    for (const ord of retentionOrders) {
      const mk = monthKeyOf(ord.createdAt);
      const bucket = retentionMonthSets.get(mk) ?? {
        label: monthLabelOf(mk),
        newSet: new Set<string>(),
        returningSet: new Set<string>(),
      };
      const cKey = customerKeyOf(ord);
      const firstTs = firstOrderTimeByCustomer.get(cKey);
      const curTs = new Date(ord.createdAt).getTime();
      if (firstTs !== undefined && curTs > firstTs) {
        bucket.returningSet.add(cKey);
      } else {
        bucket.newSet.add(cKey);
      }
      retentionMonthSets.set(mk, bucket);
    }
  }

  const customerRetention: CustomerRetentionPoint[] = [...retentionMonthSets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, b]) => {
      b.returningSet.forEach((id) => b.newSet.delete(id));
      const newCustomers = b.newSet.size;
      const returningCustomers = b.returningSet.size;
      const uniqueCustomers = newCustomers + returningCustomers;
      return {
        monthKey,
        label: b.label,
        newCustomers,
        returningCustomers,
        uniqueCustomers,
        repeatRatePct:
          uniqueCustomers > 0
            ? Number(((returningCustomers / uniqueCustomers) * 100).toFixed(1))
            : 0,
      };
    });

  // 8. Monthly Channel Trend (SP vs Dịch vụ over timelineScopeOrders)
  const channelMonthMap = new Map<string, MonthlyChannelPoint>();
  if (hasOrderDetailAccess) {
    const channelOrders = timelineScopeOrders
      .filter(isValidRevenueOrder)
      .filter(matchesCategoryFilter);
    for (const ord of channelOrders) {
      const mk = monthKeyOf(ord.createdAt);
      const pt = channelMonthMap.get(mk) ?? {
        monthKey: mk,
        label: monthLabelOf(mk),
        productRevenue: 0,
        serviceRevenue: 0,
        orders: 0,
      };
      const prodRev = ord.productItems
        .filter(
          (it) =>
            selectedCategory === 'ALL' || productById.get(it.productId)?.category === selectedCategory
        )
        .reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      const srvRev = ord.bookings
        .filter((bk) => {
          if (bk.status === 'CANCELLED') return false;
          return selectedCategory === 'ALL' || resolveBookingCategory(bk) === selectedCategory;
        })
        .reduce((s, bk) => s + resolveBookingPrice(bk), 0);
      pt.productRevenue += prodRev;
      pt.serviceRevenue += srvRev;
      pt.orders += 1;
      channelMonthMap.set(mk, pt);
    }
  }
  const monthlyChannelTrend: MonthlyChannelPoint[] = [...channelMonthMap.values()].sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  return {
    overview: effectiveOverview,
    slowProducts,
    slowServices,
    categoryMix,
    branchDistribution,
    weekdayRevenue,
    fulfillmentSla,
    customerRetention,
    revenueComparison,
    monthlyChannelTrend,
    hasDetailData,
  };
}
