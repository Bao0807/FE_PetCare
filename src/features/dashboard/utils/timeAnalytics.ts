'use client';

import type {
  AdminAnalyticsOverview,
  AdminOrderRecord,
  AnalyticsFilter,
  AnalyticsOrderSegment,
  Branch,
  BranchDistributionItem,
  CategoryMixItem,
  ClvSegmentItem,
  CrossSellBreakdownItem,
  CustomerRetentionPoint,
  FulfillmentMonthPoint,
  Granularity,
  MonthlyRevenuePoint,
  PetService,
  Product,
  ProductCategory,
  RevenuePoint,
  SafetyAlertItem,
  SafetyMonthlyPoint,
  ServiceCategory,
  TimeSlotHeatmapCell,
  TopPerformerItem,
  TrackingEventPayload,
  UtmAttributionItem,
} from '@common/types';
import { UNASSIGNED_BRANCH, UNASSIGNED_BRANCH_LABEL } from './drilldown';
import { mockConversionFunnel } from './mockConversionFunnel';
import {
  addDays,
  addMonthsClamped,
  daysInMonth,
  diffDaysInclusive,
  endOfIsoWeek,
  formatDateIso,
  getNowVnParts,
  isoWeekdayOf,
  normalizeGranularity,
  parseDateParts,
} from './timeFilter';

const ANALYTICS_TIME_SLOTS = ['08:30', '09:30', '10:30', '13:30', '14:30', '15:30', '16:30', '18:00', '19:00'];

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

const UTM_LABELS: Record<string, string> = {
  facebook: 'Facebook Ads',
  google_seo: 'Google SEO',
  tiktok: 'TikTok Video',
  affiliate: 'Affiliate CTV',
  email: 'Email Nhắc lịch',
  direct: 'Truy cập trực tiếp',
};

export function getCategoryLabel(key?: string): string {
  if (!key || key === 'ALL') return 'Tất cả danh mục';
  return CATEGORY_LABELS[key as ProductCategory | ServiceCategory] ?? key;
}

export interface VnDateTimeParts {
  dateStr: string;
  dateTimeKey: string; // YYYY-MM-DDTHH:MM:SS in Asia/Ho_Chi_Minh
  year: number;
  month: number;
  day: number;
  hour: number;
}

/**
 * Parses an ISO timestamp string into Asia/Ho_Chi_Minh wall clock parts.
 * Strings without offset are treated as already in VN wall time (like Java LocalDateTime).
 */
export function toVnClockParts(iso: string): VnDateTimeParts {
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso);
  if (hasOffset) {
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      const p = getNowVnParts(dt);
      const timePart = `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}:${String(p.second).padStart(2, '0')}`;
      return {
        dateStr: p.dateStr,
        dateTimeKey: `${p.dateStr}T${timePart}`,
        year: p.year,
        month: p.month,
        day: p.day,
        hour: p.hour,
      };
    }
  }
  const datePart = iso.slice(0, 10);
  const { year, month, day } = parseDateParts(datePart);
  const timeMatch = iso.match(/T(\d{2}):(\d{2})(?::(\d{2}))?/);
  const h = timeMatch ? Number(timeMatch[1]) : 0;
  const m = timeMatch ? Number(timeMatch[2]) : 0;
  const s = timeMatch && timeMatch[3] ? Number(timeMatch[3]) : 0;
  return {
    dateStr: datePart,
    dateTimeKey: `${datePart}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
    year,
    month,
    day,
    hour: h,
  };
}

export interface TimeBucketSpec {
  periodKey: string;
  label: string;
  fullLabel: string;
  startKey: string; // YYYY-MM-DDTHH:MM:SS
  endKey: string;   // YYYY-MM-DDTHH:MM:SS
  isFuture: boolean;
}

const SHORT_WEEKDAYS = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const FULL_WEEKDAYS = [
  '',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
];

function fmtDdMm(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function fmtDdMmYyyy(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildTimeBuckets(
  filter: Pick<AnalyticsFilter, 'periodType' | 'startDate' | 'endDate' | 'granularity'>,
  now: Date = new Date()
): TimeBucketSpec[] {
  const nowParts = getNowVnParts(now);
  const nowKey = `${nowParts.dateStr}T${pad2(nowParts.hour)}:${pad2(nowParts.minute)}:${pad2(nowParts.second)}`;
  const granularity = normalizeGranularity(
    filter.periodType,
    filter.startDate,
    filter.endDate,
    filter.granularity
  );
  const buckets: TimeBucketSpec[] = [];

  if (granularity === 'HOUR') {
    const dayStr = filter.startDate;
    for (let h = 0; h < 24; h += 1) {
      const startKey = `${dayStr}T${pad2(h)}:00:00`;
      const endKey = `${dayStr}T${pad2(h)}:59:59`;
      buckets.push({
        periodKey: `${dayStr}T${pad2(h)}`,
        label: `${pad2(h)}h`,
        fullLabel: `${pad2(h)}:00–${pad2(h)}:59 · ${fmtDdMmYyyy(dayStr)}`,
        startKey,
        endKey,
        isFuture: startKey > nowKey,
      });
    }
    return buckets;
  }

  if (granularity === 'THREE_HOURS') {
    const dayStr = filter.startDate;
    for (let h = 0; h < 24; h += 3) {
      const endH = h + 2;
      const startKey = `${dayStr}T${pad2(h)}:00:00`;
      const endKey = `${dayStr}T${pad2(endH)}:59:59`;
      buckets.push({
        periodKey: `${dayStr}T${pad2(h)}-${pad2(h + 3)}`,
        label: `${pad2(h)}–${pad2(h + 3)}h`,
        fullLabel: `${pad2(h)}:00–${pad2(endH)}:59 · ${fmtDdMmYyyy(dayStr)}`,
        startKey,
        endKey,
        isFuture: startKey > nowKey,
      });
    }
    return buckets;
  }

  if (granularity === 'DAY') {
    let cursor = filter.startDate;
    while (cursor <= filter.endDate) {
      const dow = isoWeekdayOf(cursor);
      const startKey = `${cursor}T00:00:00`;
      const endKey = `${cursor}T23:59:59`;
      buckets.push({
        periodKey: cursor,
        label: filter.periodType === 'WEEK' ? SHORT_WEEKDAYS[dow] : fmtDdMm(cursor),
        fullLabel: `${FULL_WEEKDAYS[dow]}, ${fmtDdMmYyyy(cursor)}`,
        startKey,
        endKey,
        isFuture: startKey > nowKey,
      });
      cursor = addDays(cursor, 1);
    }
    return buckets;
  }

  if (granularity === 'WEEK') {
    let cursor = filter.startDate;
    let weekIdx = 1;
    while (cursor <= filter.endDate) {
      const sun = endOfIsoWeek(cursor);
      const sliceEnd = sun > filter.endDate ? filter.endDate : sun;
      const startKey = `${cursor}T00:00:00`;
      const endKey = `${sliceEnd}T23:59:59`;
      buckets.push({
        periodKey: `${cursor}_W${weekIdx}`,
        label: `Tuần ${weekIdx}`,
        fullLabel: `Tuần ${weekIdx} (${fmtDdMmYyyy(cursor)} – ${fmtDdMmYyyy(sliceEnd)})`,
        startKey,
        endKey,
        isFuture: startKey > nowKey,
      });
      cursor = addDays(sliceEnd, 1);
      weekIdx += 1;
    }
    return buckets;
  }

  if (granularity === 'MONTH') {
    const startP = parseDateParts(filter.startDate);
    const endP = parseDateParts(filter.endDate);
    const singleYear = startP.year === endP.year;
    let y = startP.year;
    let m = startP.month;
    while (y < endP.year || (y === endP.year && m <= endP.month)) {
      const mStart = formatDateIso(y, m, 1);
      const mEnd = formatDateIso(y, m, daysInMonth(y, m));
      const effStart = mStart < filter.startDate ? filter.startDate : mStart;
      const effEnd = mEnd > filter.endDate ? filter.endDate : mEnd;
      const startKey = `${effStart}T00:00:00`;
      const endKey = `${effEnd}T23:59:59`;
      buckets.push({
        periodKey: `${y}-${pad2(m)}`,
        label: singleYear ? `T${m}` : `T${m}/${String(y).slice(-2)}`,
        fullLabel: `Tháng ${pad2(m)}/${y}`,
        startKey,
        endKey,
        isFuture: startKey > nowKey,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return buckets;
  }

  if (granularity === 'QUARTER') {
    const startP = parseDateParts(filter.startDate);
    const endP = parseDateParts(filter.endDate);
    let qY = startP.year;
    let q = Math.ceil(startP.month / 3);
    const endQ = Math.ceil(endP.month / 3);
    const singleYear = startP.year === endP.year;
    while (qY < endP.year || (qY === endP.year && q <= endQ)) {
      const mFirst = (q - 1) * 3 + 1;
      const mLast = mFirst + 2;
      const qStart = formatDateIso(qY, mFirst, 1);
      const qEnd = formatDateIso(qY, mLast, daysInMonth(qY, mLast));
      const effStart = qStart < filter.startDate ? filter.startDate : qStart;
      const effEnd = qEnd > filter.endDate ? filter.endDate : qEnd;
      const startKey = `${effStart}T00:00:00`;
      const endKey = `${effEnd}T23:59:59`;
      buckets.push({
        periodKey: `${qY}-Q${q}`,
        label: singleYear ? `Q${q}` : `Q${q}/${String(qY).slice(-2)}`,
        fullLabel: `Quý ${q}/${qY} (${fmtDdMm(effStart)} – ${fmtDdMm(effEnd)})`,
        startKey,
        endKey,
        isFuture: startKey > nowKey,
      });
      q += 1;
      if (q > 4) {
        q = 1;
        qY += 1;
      }
    }
    return buckets;
  }

  // YEAR
  const startY = parseDateParts(filter.startDate).year;
  const endY = parseDateParts(filter.endDate).year;
  for (let y = startY; y <= endY; y += 1) {
    const effStart = `${y}-01-01` < filter.startDate ? filter.startDate : `${y}-01-01`;
    const effEnd = `${y}-12-31` > filter.endDate ? filter.endDate : `${y}-12-31`;
    const startKey = `${effStart}T00:00:00`;
    const endKey = `${effEnd}T23:59:59`;
    buckets.push({
      periodKey: String(y),
      label: String(y),
      fullLabel: `Năm ${y}`,
      startKey,
      endKey,
      isFuture: startKey > nowKey,
    });
  }
  return buckets;
}

interface ComparisonWindow {
  currentEndKey: string;
  prevStartKey: string;
  prevEndKey: string;
  label: string;
}

export function resolveComparisonBounds(
  filter: Pick<AnalyticsFilter, 'periodType' | 'startDate' | 'endDate'>,
  now: Date = new Date()
): ComparisonWindow {
  const nowParts = getNowVnParts(now);
  const today = nowParts.dateStr;
  const timeSuffix = `${pad2(nowParts.hour)}:${pad2(nowParts.minute)}:${pad2(nowParts.second)}`;
  const isOngoing = filter.startDate <= today && filter.endDate >= today;
  const currentEndKey = isOngoing ? `${today}T${timeSuffix}` : `${filter.endDate}T23:59:59`;

  let prevStart: string;
  let prevEnd: string;
  let baseLabel: string;

  switch (filter.periodType) {
    case 'DAY':
      prevStart = addDays(filter.startDate, -1);
      prevEnd = prevStart;
      baseLabel = 'So với ngày trước';
      break;
    case 'WEEK':
      prevStart = addDays(filter.startDate, -7);
      prevEnd = addDays(filter.endDate, -7);
      baseLabel = 'So với tuần trước';
      break;
    case 'MONTH': {
      prevStart = addMonthsClamped(filter.startDate, -1);
      const { year, month } = parseDateParts(prevStart);
      prevStart = formatDateIso(year, month, 1);
      prevEnd = formatDateIso(year, month, daysInMonth(year, month));
      baseLabel = 'So với tháng trước';
      break;
    }
    case 'YEAR': {
      const prevYear = parseDateParts(filter.startDate).year - 1;
      prevStart = `${prevYear}-01-01`;
      prevEnd = `${prevYear}-12-31`;
      baseLabel = 'So với năm trước';
      break;
    }
    case 'CUSTOM': {
      const span = diffDaysInclusive(filter.startDate, filter.endDate);
      prevEnd = addDays(filter.startDate, -1);
      prevStart = addDays(prevEnd, -(span - 1));
      baseLabel = `So với ${span} ngày trước`;
      break;
    }
  }

  if (!isOngoing) {
    return {
      currentEndKey,
      prevStartKey: `${prevStart}T00:00:00`,
      prevEndKey: `${prevEnd}T23:59:59`,
      label: baseLabel,
    };
  }

  let prevEndKey: string;
  if (filter.periodType === 'MONTH') {
    const prevParts = parseDateParts(prevStart);
    const prevMaxDay = daysInMonth(prevParts.year, prevParts.month);
    if (nowParts.day > prevMaxDay) {
      prevEndKey = `${prevEnd}T23:59:59`;
    } else {
      const cappedDate = formatDateIso(prevParts.year, prevParts.month, nowParts.day);
      prevEndKey = `${cappedDate}T${timeSuffix}`;
    }
  } else if (filter.periodType === 'YEAR') {
    const prevYear = parseDateParts(prevStart).year;
    const prevMaxDay = daysInMonth(prevYear, nowParts.month);
    const cappedDate = formatDateIso(prevYear, nowParts.month, Math.min(nowParts.day, prevMaxDay));
    prevEndKey = `${cappedDate}T${timeSuffix}`;
  } else {
    const startP = parseDateParts(filter.startDate);
    const todayP = parseDateParts(today);
    const dayOffset = Math.max(
      0,
      Math.round(
        (Date.UTC(todayP.year, todayP.month - 1, todayP.day) -
          Date.UTC(startP.year, startP.month - 1, startP.day)) /
          86_400_000
      )
    );
    const targetPrevDate = addDays(prevStart, dayOffset);
    prevEndKey =
      targetPrevDate > prevEnd ? `${prevEnd}T23:59:59` : `${targetPrevDate}T${timeSuffix}`;
  }

  return {
    currentEndKey,
    prevStartKey: `${prevStart}T00:00:00`,
    prevEndKey,
    label: `${baseLabel} (cùng thời điểm)`,
  };
}

function shortBranchLabel(name: string): string {
  if (name.includes('Quận 1')) return 'Q.1 · TP.HCM';
  if (name.includes('Phú Nhuận')) return 'Phú Nhuận';
  if (name.includes('Thủ Đức')) return 'Thủ Đức';
  if (name.includes('Cầu Giấy')) return 'Cầu Giấy · HN';
  return name.slice(0, 14);
}

function isValidRevenueOrder(ord: AdminOrderRecord): boolean {
  return ord.revenueRecognized ?? (ord.status === 'PAID' || ord.status === 'COMPLETED');
}

export function orderMatchesBranch(ord: AdminOrderRecord, branchId: string): boolean {
  return branchId === 'ALL' || (ord.branchId || UNASSIGNED_BRANCH) === branchId;
}

function isCrossSellOrder(ord: AdminOrderRecord): boolean {
  return ord.productItems.length > 0 && ord.bookings.length > 0;
}

export function orderMatchesSegment(ord: AdminOrderRecord, segment: AnalyticsOrderSegment): boolean {
  if (segment === 'ALL') return true;
  const hasBook = ord.bookings.length > 0;
  const hasProd = ord.productItems.length > 0;
  if (segment === 'CROSS_SELL') return hasBook && hasProd;
  if (segment === 'BOOKING_ONLY') return hasBook && !hasProd;
  if (segment === 'PRODUCT_ONLY') return hasProd && !hasBook;
  return true;
}

export function normalizeUtm(source?: string | null): string {
  return source?.trim().toLowerCase() || 'direct';
}

export function orderMatchesCategory(
  ord: AdminOrderRecord,
  category: string,
  productCatById: Map<string, string>,
  serviceCatById: Map<string, string>,
  serviceCatByName: Map<string, string>
): boolean {
  if (!category || category === 'ALL') return true;
  if (PRODUCT_CATEGORIES.has(category)) {
    return ord.productItems.some((it) => productCatById.get(it.productId) === category);
  }
  if (SERVICE_CATEGORIES.has(category)) {
    return ord.bookings.some((bk) => {
      if (bk.status === 'CANCELLED' && ord.status !== 'FAILED' && ord.status !== 'CANCELLED') return false;
      const cat =
        (bk.serviceId ? serviceCatById.get(bk.serviceId) : undefined) ??
        serviceCatByName.get(bk.serviceName);
      return cat === category;
    });
  }
  return true;
}

export interface ComputeTimeAnalyticsInput {
  orders: AdminOrderRecord[];
  branches: Branch[];
  products: Product[];
  services: PetService[];
  filter: AnalyticsFilter;
  events?: TrackingEventPayload[];
  now?: Date;
}

export function computeTimeScopedAnalytics({
  orders: allOrders,
  branches,
  products,
  services,
  filter,
  events = [],
  now = new Date(),
}: ComputeTimeAnalyticsInput): AdminAnalyticsOverview {
  const productCatById = new Map(products.map((p) => [p.id, p.category]));
  const serviceCatById = new Map(services.map((s) => [s.id, s.category]));
  const serviceCatByName = new Map(services.map((s) => [s.name, s.category]));
  const servicePriceByName = new Map(services.map((s) => [s.name, s.price]));
  const category = filter.category ?? 'ALL';
  const segment: AnalyticsOrderSegment = filter.segment ?? 'ALL';

  const net = new Map<object, number>();
  const splits = new Map<AdminOrderRecord, { total: number; productRevenue: number; serviceRevenue: number }>();
  const splitOrderRevenue = (order: AdminOrderRecord) => {
    const cached = splits.get(order);
    if (cached) return cached;
    const lines = [
      ...order.productItems.map((item) => ({
        item, product: true, gross: item.quantity * item.unitPrice, key: productCatById.get(item.productId),
      })),
      ...order.bookings.filter((b) => b.status !== 'CANCELLED').map((item) => ({
        item, product: false, gross: item.unitPrice ?? servicePriceByName.get(item.serviceName) ?? 0,
        key: serviceCatById.get(item.serviceId ?? '') ?? serviceCatByName.get(item.serviceName),
      })),
    ];
    const gross = lines.reduce((sum, l) => sum + l.gross, 0);
    let running = 0;
    let allocated = 0;
    let productRevenue = !lines.length && category === 'ALL' ? order.totalAmount : 0;
    let serviceRevenue = 0;
    for (const line of lines) {
      running += line.gross;
      const cumulative = running === gross ? order.totalAmount : Math.round(order.totalAmount * running / gross);
      const amount = cumulative - allocated;
      net.set(line.item, amount);
      allocated = cumulative;
      if (category !== 'ALL' && line.key !== category) continue;
      if (line.product) productRevenue += amount;
      else serviceRevenue += amount;
    }
    const split = { total: productRevenue + serviceRevenue, productRevenue, serviceRevenue };
    splits.set(order, split);
    return split;
  };

  const normalizedGranularity: Granularity = normalizeGranularity(
    filter.periodType,
    filter.startDate,
    filter.endDate,
    filter.granularity
  );
  const buckets = buildTimeBuckets({ ...filter, granularity: normalizedGranularity }, now);
  const cmp = resolveComparisonBounds(filter, now);

  const windowStartKey = `${filter.startDate}T00:00:00`;
  const windowEndKey = `${filter.endDate}T23:59:59`;

  const withClock = allOrders.map((o) => ({
    ord: o,
    vnKey: toVnClockParts(o.createdAt).dateTimeKey,
  }));

  const ordersInWindowAll = withClock
    .filter((x) => x.vnKey >= windowStartKey && x.vnKey <= windowEndKey)
    .map((x) => x.ord);

  const scopedOrders = ordersInWindowAll.filter((o) => {
    if (filter.utmSource !== 'ALL' && normalizeUtm(o.utmSource) !== filter.utmSource) return false;
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (!orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)) return false;
    if (!orderMatchesSegment(o, segment)) return false;
    return true;
  });

  const validOrders = scopedOrders.filter(isValidRevenueOrder);

  // Build RevenueSeries buckets
  let prevBucketRev: number | null = null;
  const revenueSeries: RevenuePoint[] = buckets.map((b) => {
    const inBucket = validOrders.filter((o) => {
      const k = toVnClockParts(o.createdAt).dateTimeKey;
      return k >= b.startKey && k <= b.endKey;
    });
    if (b.isFuture && inBucket.length === 0) {
      return {
        periodKey: b.periodKey,
        label: b.label,
        fullLabel: b.fullLabel,
        periodStart: b.startKey,
        periodEnd: b.endKey,
        revenue: null,
        orders: null,
        productRevenue: null,
        serviceRevenue: null,
        vnpayRevenue: null,
        storeRevenue: null,
        codRevenue: null,
        avgOrderValue: null,
        crossSellOrders: null,
        growthPct: null,
      };
    }

    let rev = 0;
    let prodRev = 0;
    let srvRev = 0;
    let vnpayRevenue = 0;
    let storeRevenue = 0;
    let codRevenue = 0;
    let crossCount = 0;
    for (const o of inBucket) {
      const sp = splitOrderRevenue(o);
      rev += sp.total;
      prodRev += sp.productRevenue;
      srvRev += sp.serviceRevenue;
      if (o.paymentMethod === 'COD') codRevenue += sp.total;
      else if (o.paymentMethod === 'PAY_AT_STORE') storeRevenue += sp.total;
      else vnpayRevenue += sp.total;
      if (isCrossSellOrder(o)) crossCount += 1;
    }
    const count = inBucket.length;
    const aov = count > 0 ? Math.round(rev / count) : 0;
    const growthPct =
      prevBucketRev !== null && prevBucketRev > 0
        ? Number((((rev - prevBucketRev) / prevBucketRev) * 100).toFixed(1))
        : null;
    prevBucketRev = rev;

    return {
      periodKey: b.periodKey,
      label: b.label,
      fullLabel: b.fullLabel,
      periodStart: b.startKey,
      periodEnd: b.endKey,
      revenue: rev,
      orders: count,
      productRevenue: prodRev,
      serviceRevenue: srvRev,
      vnpayRevenue,
      storeRevenue,
      codRevenue,
      avgOrderValue: aov,
      crossSellOrders: crossCount,
      growthPct,
    };
  });

  // Strict agreement between chart series & KPI totalRevenue
  const totalRevenue = revenueSeries.reduce((sum, pt) => sum + (pt.revenue ?? 0), 0);
  const processingOrderValue = scopedOrders
    .filter((o) => o.status === 'PROCESSING' && !isValidRevenueOrder(o))
    .reduce((sum, o) => sum + splitOrderRevenue(o).total, 0);
  const completedOrders = scopedOrders.filter((o) => o.status === 'COMPLETED').length;
  const crossSellOrdersCount = validOrders.filter(isCrossSellOrder).length;
  const crossSellRatePct =
    validOrders.length > 0 ? Number(((crossSellOrdersCount / validOrders.length) * 100).toFixed(1)) : 0;

  // Same elapsed-time comparison
  const matchesBusinessDims = (o: AdminOrderRecord) => {
    if (filter.utmSource !== 'ALL' && normalizeUtm(o.utmSource) !== filter.utmSource) return false;
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (!orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)) return false;
    if (!orderMatchesSegment(o, segment)) return false;
    return true;
  };

  const currCmpRevenue = withClock
    .filter((x) => x.vnKey >= windowStartKey && x.vnKey <= cmp.currentEndKey)
    .map((x) => x.ord)
    .filter(matchesBusinessDims)
    .filter(isValidRevenueOrder)
    .reduce(
      (s, o) => s + splitOrderRevenue(o).total,
      0
    );

  const previousOrders = withClock
    .filter((x) => x.vnKey >= cmp.prevStartKey && x.vnKey <= cmp.prevEndKey)
    .map((x) => x.ord)
    .filter(matchesBusinessDims);
  const previousRevenue = previousOrders.filter(isValidRevenueOrder)
    .reduce(
      (s, o) => s + splitOrderRevenue(o).total,
      0
    );

  let revenueGrowthPct: number | null = null;
  if (previousRevenue > 0) {
    revenueGrowthPct = Number((((currCmpRevenue - previousRevenue) / previousRevenue) * 100).toFixed(1));
  } else if (currCmpRevenue === 0) {
    revenueGrowthPct = 0;
  }

  // Cross-sell breakdown (before segment filter)
  const validBeforeSegment = ordersInWindowAll.filter((o) => {
    if (filter.utmSource !== 'ALL' && normalizeUtm(o.utmSource) !== filter.utmSource) return false;
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (!orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)) return false;
    return isValidRevenueOrder(o);
  });

  const totalValidCount = Math.max(1, validBeforeSegment.length);
  const crossList = validBeforeSegment.filter(isCrossSellOrder);
  const bookOnlyList = validBeforeSegment.filter(
    (o) => !isCrossSellOrder(o) && o.bookings.length > 0
  );
  const prodOnlyList = validBeforeSegment.filter(
    (o) => !isCrossSellOrder(o) && o.bookings.length === 0
  );

  const makeCrossItem = (
    segKey: CrossSellBreakdownItem['segment'],
    label: string,
    list: AdminOrderRecord[]
  ): CrossSellBreakdownItem => {
    const rev = list.reduce(
      (s, o) => s + splitOrderRevenue(o).total,
      0
    );
    return {
      segment: segKey,
      label,
      orders: list.length,
      revenue: rev,
      avgOrderValue: list.length > 0 ? Math.round(rev / list.length) : 0,
      sharePct: validBeforeSegment.length > 0 ? Number(((list.length / totalValidCount) * 100).toFixed(1)) : 0,
    };
  };

  const crossSell: CrossSellBreakdownItem[] = [
    makeCrossItem('CROSS_SELL', 'Cross-sell (Spa + Phụ kiện)', crossList),
    makeCrossItem('BOOKING_ONLY', 'Chỉ đặt lịch dịch vụ', bookOnlyList),
    makeCrossItem('PRODUCT_ONLY', 'Chỉ mua phụ kiện/thức ăn', prodOnlyList),
  ];

  const crossAov = crossSell[0].avgOrderValue;
  const baseAov = crossSell[1].avgOrderValue > 0 ? crossSell[1].avgOrderValue : crossSell[2].avgOrderValue;
  const crossSellAovLiftPct =
    baseAov > 0 && crossAov > 0 ? Number((((crossAov - baseAov) / baseAov) * 100).toFixed(1)) : 0;

  // CLV Segments
  const customerMap = new Map<string, AdminOrderRecord[]>();
  for (const o of validOrders) {
    const key = o.customerEmail || o.customerId || o.customerName;
    const arr = customerMap.get(key) ?? [];
    arr.push(o);
    customerMap.set(key, arr);
  }
  const tierDefs = [
    { tier: 'Mới (1 đơn)', test: (n: number) => n === 1 },
    { tier: 'Quay lại (2–3 đơn)', test: (n: number) => n >= 2 && n <= 3 },
    { tier: 'Thân thiết (4–6 đơn)', test: (n: number) => n >= 4 && n <= 6 },
    { tier: 'VIP (7+ đơn)', test: (n: number) => n >= 7 },
  ];
  const clvSegments: ClvSegmentItem[] = tierDefs.map((t) => {
    const custs = [...customerMap.values()].filter((list) => t.test(list.length));
    const segRev = custs.reduce(
      (sum, list) =>
        sum +
        list.reduce(
          (s, o) => s + splitOrderRevenue(o).total,
          0
        ),
      0
    );
    return {
      tier: t.tier,
      customers: custs.length,
      avgClv: custs.length > 0 ? Math.round(segRev / custs.length) : 0,
      totalRevenue: segRev,
      revenueSharePct: totalRevenue > 0 ? Number(((segRev / totalRevenue) * 100).toFixed(1)) : 0,
    };
  });
  const avgClv = customerMap.size > 0 ? Math.round(totalRevenue / customerMap.size) : 0;

  // Category Mix (before category filter)
  const validBeforeCat = ordersInWindowAll.filter((o) => {
    if (filter.utmSource !== 'ALL' && normalizeUtm(o.utmSource) !== filter.utmSource) return false;
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (!orderMatchesSegment(o, segment)) return false;
    return isValidRevenueOrder(o);
  });
  const catMap = new Map<string, { kind: 'PRODUCT' | 'SERVICE'; units: number; revenue: number }>();
  for (const o of validBeforeCat) {
    splitOrderRevenue(o);
    for (const it of o.productItems) {
      const k = productCatById.get(it.productId) ?? 'ACCESSORY';
      const cur = catMap.get(k) ?? { kind: 'PRODUCT', units: 0, revenue: 0 };
      cur.units += it.quantity;
      cur.revenue += net.get(it) ?? 0;
      catMap.set(k, cur);
    }
    for (const bk of o.bookings) {
      if (bk.status === 'CANCELLED') continue;
      const k =
        (bk.serviceId ? serviceCatById.get(bk.serviceId) : undefined) ??
        serviceCatByName.get(bk.serviceName) ??
        'SPA';
      const price = net.get(bk) ?? 0;
      const cur = catMap.get(k) ?? { kind: 'SERVICE', units: 0, revenue: 0 };
      cur.units += 1;
      cur.revenue += price;
      catMap.set(k, cur);
    }
  }
  const catTotal = [...catMap.values()].reduce((s, v) => s + v.revenue, 0);
  const categoryMix: CategoryMixItem[] = [...catMap.entries()]
    .map(([categoryKey, v]) => ({
      categoryKey,
      label: getCategoryLabel(categoryKey),
      kind: v.kind,
      units: v.units,
      revenue: v.revenue,
      sharePct: catTotal > 0 ? Number(((v.revenue / catTotal) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Branch Distribution & TimeSlot Heatmap (before branch filter)
  const ordersBeforeBranch = ordersInWindowAll.filter((o) => {
    if (filter.utmSource !== 'ALL' && normalizeUtm(o.utmSource) !== filter.utmSource) return false;
    if (!orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)) return false;
    if (!orderMatchesSegment(o, segment)) return false;
    return true;
  });

  const windowSpanDays = diffDaysInclusive(filter.startDate, filter.endDate);
  const heatmapBranches = branches.map((b) => ({
    branchId: b.id,
    branchShortName: shortBranchLabel(b.name),
  }));
  const heatmapCells: TimeSlotHeatmapCell[] = [];
  for (const br of branches) {
    const baseCapPerDay = br.id === 'br_q1' || br.id === 'branch-q1' ? 5 : br.id === 'br_pn' || br.id === 'branch-pn' ? 4 : 3;
    const capacity = Math.max(4, Math.round(baseCapPerDay * Math.min(30, windowSpanDays)));
    for (const slotTime of ANALYTICS_TIME_SLOTS) {
      let bookingsCount = 0;
      let rev = 0;
      for (const o of ordersBeforeBranch) {
        if (!isValidRevenueOrder(o)) continue;
        for (const bk of o.bookings) {
          if (bk.status === 'CANCELLED' || bk.branchId !== br.id || bk.startTime !== slotTime) continue;
          if (SERVICE_CATEGORIES.has(category)) {
            const c =
              (bk.serviceId ? serviceCatById.get(bk.serviceId) : undefined) ??
              serviceCatByName.get(bk.serviceName);
            if (c !== category) continue;
          }
          bookingsCount += 1;
          splitOrderRevenue(o);
          rev += net.get(bk) ?? 0;
        }
      }
      const utilizationPct = Math.min(100, Math.round((bookingsCount / capacity) * 100));
      heatmapCells.push({
        branchId: br.id,
        branchShortName: shortBranchLabel(br.name),
        startTime: slotTime,
        bookings: bookingsCount,
        capacity,
        utilizationPct,
        revenue: rev,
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

  const branchStatsMap = new Map<string, { orders: number; bookings: number; rev: number; prodRev: number; srvRev: number }>();
  for (const o of ordersBeforeBranch) {
    if (!isValidRevenueOrder(o)) continue;
    const targetBr = o.branchId || UNASSIGNED_BRANCH;
    const sp = splitOrderRevenue(o);
    const bkCnt = o.bookings.filter((b) => b.status !== 'CANCELLED').length;
    const cur = branchStatsMap.get(targetBr) ?? { orders: 0, bookings: 0, rev: 0, prodRev: 0, srvRev: 0 };
    cur.orders += 1;
    cur.bookings += bkCnt;
    cur.rev += sp.total;
    cur.prodRev += sp.productRevenue;
    cur.srvRev += sp.serviceRevenue;
    branchStatsMap.set(targetBr, cur);
  }
  const totalBranchRev = [...branchStatsMap.values()].reduce((s, x) => s + x.rev, 0);
  const branchDistribution: BranchDistributionItem[] = [
    ...branches,
    { id: UNASSIGNED_BRANCH, name: UNASSIGNED_BRANCH_LABEL, city: '', district: '', lat: null, lng: null },
  ]
    .map((br) => {
      const s = branchStatsMap.get(br.id) ?? { orders: 0, bookings: 0, rev: 0, prodRev: 0, srvRev: 0 };
      const brCells = heatmapCells.filter((c) => c.branchId === br.id);
      const util =
        brCells.length > 0 ? Math.round(brCells.reduce((acc, c) => acc + c.utilizationPct, 0) / brCells.length) : 0;
      return {
        branchId: br.id,
        name: br.name,
        shortName: br.id === UNASSIGNED_BRANCH ? br.name : shortBranchLabel(br.name),
        city: br.city,
        district: br.district,
        lat: br.lat,
        lng: br.lng,
        orders: s.orders,
        bookings: s.bookings,
        revenue: s.rev,
        productRevenue: s.prodRev,
        serviceRevenue: s.srvRev,
        avgUtilizationPct: util,
        sharePct: totalBranchRev > 0 ? Number(((s.rev / totalBranchRev) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // UTM Attribution (before UTM filter)
  const utmBaseOrders = ordersInWindowAll.filter((o) => {
    if (!isValidRevenueOrder(o)) return false;
    if (!orderMatchesBranch(o, filter.branchId)) return false;
    if (!orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)) return false;
    if (!orderMatchesSegment(o, segment)) return false;
    return true;
  });
  const utmMap = new Map<string, { orders: number; revenue: number }>();
  Object.keys(UTM_LABELS).forEach((k) => utmMap.set(k, { orders: 0, revenue: 0 }));
  for (const o of utmBaseOrders) {
    const src = normalizeUtm(o.utmSource);
    const cur = utmMap.get(src) ?? { orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue += splitOrderRevenue(o).total;
    utmMap.set(src, cur);
  }
  const matchingSessions = new Set(ordersInWindowAll.filter((o) =>
    orderMatchesBranch(o, filter.branchId) && orderMatchesSegment(o, segment) &&
    orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)
  ).map((o) => o.trackingSessionId).filter(Boolean));
  const inWindow = events.filter((e) => {
    const date = toVnClockParts(e.timestamp).dateStr;
    return e.sessionId && date >= filter.startDate && date <= filter.endDate;
  });
  const branchSessions = new Set(matchingSessions);
  const categorySessions = new Set(matchingSessions);
  for (const e of inWindow) {
    if (e.isSuspicious) continue;
    if (e.metadata?.branchId === filter.branchId || (e.entityType === 'BRANCH' && e.entityId === filter.branchId)) {
      branchSessions.add(e.sessionId);
    }
    if ((e.entityType === 'PRODUCT' && productCatById.get(e.entityId ?? '') === category)
      || (e.entityType === 'SERVICE' && serviceCatById.get(e.entityId ?? '') === category)) {
      categorySessions.add(e.sessionId);
    }
  }
  const scopedEvents = inWindow.filter((e) =>
    (filter.branchId === 'ALL' ||
      (filter.branchId === UNASSIGNED_BRANCH ? matchingSessions : branchSessions).has(e.sessionId)) &&
    (category === 'ALL' || categorySessions.has(e.sessionId)) &&
    (segment === 'ALL' || matchingSessions.has(e.sessionId)));
  const filteredEvents = scopedEvents.filter((e) =>
    filter.utmSource === 'ALL' || normalizeUtm(e.utmSource) === filter.utmSource);
  const sessionsBySource = new Map<string, Set<string>>();
  for (const e of scopedEvents) {
    if (e.isSuspicious) continue;
    const src = normalizeUtm(e.utmSource);
    if (!utmMap.has(src)) utmMap.set(src, { orders: 0, revenue: 0 });
    if (!sessionsBySource.has(src)) sessionsBySource.set(src, new Set());
    sessionsBySource.get(src)?.add(e.sessionId);
  }
  const utmAttribution: UtmAttributionItem[] = [...utmMap.entries()]
    .map(([utmSource, stats]) => {
      const sessions = sessionsBySource.get(utmSource) ?? new Set<string>();
      const convertedSessions = new Set(utmBaseOrders.filter((o) =>
        normalizeUtm(o.utmSource) === utmSource && o.trackingSessionId && sessions.has(o.trackingSessionId)
      ).map((o) => o.trackingSessionId)).size;
      return {
        utmSource, label: UTM_LABELS[utmSource] ?? utmSource, ...stats,
        visits: sessions.size, convertedSessions,
        conversionRate: sessions.size ? Number((convertedSessions * 100 / sessions.size).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Top & Slow Performers
  const prodPerf = new Map<string, { id: string; name: string; units: number; revenue: number; stock?: number }>();
  const scopedProducts = products.filter(
    (p) => category === 'ALL' || (PRODUCT_CATEGORIES.has(category) && p.category === category)
  );
  scopedProducts.forEach((p) =>
    prodPerf.set(p.id, { id: p.id, name: p.name, units: 0, revenue: 0, stock: p.stock })
  );
  for (const o of validOrders) {
    for (const it of o.productItems) {
      if (category !== 'ALL' && !prodPerf.has(it.productId)) continue;
      const cur = prodPerf.get(it.productId) ?? {
        id: it.productId,
        name: it.name,
        units: 0,
        revenue: 0,
        stock: products.find((p) => p.id === it.productId)?.stock,
      };
      cur.units += it.quantity;
      cur.revenue += net.get(it) ?? 0;
      prodPerf.set(it.productId, cur);
    }
  }
  const totalProdRev = [...prodPerf.values()].reduce((s, p) => s + p.revenue, 0);
  const topProducts: TopPerformerItem[] = [...prodPerf.values()]
    .filter((p) => p.units > 0)
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 5)
    .map((p) => ({
      ...p,
      sharePct: totalProdRev > 0 ? Number(((p.revenue / totalProdRev) * 100).toFixed(1)) : 0,
    }));
  const slowProducts: TopPerformerItem[] = [...prodPerf.values()]
    .sort((a, b) => a.units - b.units || a.revenue - b.revenue)
    .slice(0, 5)
    .map((p) => ({
      ...p,
      sharePct: totalProdRev > 0 ? Number(((p.revenue / totalProdRev) * 100).toFixed(1)) : 0,
    }));

  const srvPerf = new Map<string, { id: string; name: string; units: number; revenue: number }>();
  const scopedServices = services.filter(
    (s) => category === 'ALL' || (SERVICE_CATEGORIES.has(category) && s.category === category)
  );
  scopedServices.forEach((s) => srvPerf.set(s.id, { id: s.id, name: s.name, units: 0, revenue: 0 }));
  for (const o of validOrders) {
    for (const bk of o.bookings) {
      if (bk.status === 'CANCELLED') continue;
      const srv = services.find((s) => s.id === bk.serviceId || s.name === bk.serviceName);
      if (category !== 'ALL' && (!srv || !srvPerf.has(srv.id))) continue;
      const key = srv?.id ?? bk.serviceId ?? bk.serviceName;
      const cur = srvPerf.get(key) ?? { id: key, name: bk.serviceName, units: 0, revenue: 0 };
      cur.units += 1;
      cur.revenue += net.get(bk) ?? 0;
      srvPerf.set(key, cur);
    }
  }
  const totalSrvRev = [...srvPerf.values()].reduce((s, x) => s + x.revenue, 0);
  const topServices: TopPerformerItem[] = [...srvPerf.values()]
    .filter((s) => s.units > 0)
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 5)
    .map((s) => ({
      ...s,
      sharePct: totalSrvRev > 0 ? Number(((s.revenue / totalSrvRev) * 100).toFixed(1)) : 0,
    }));
  const slowServices: TopPerformerItem[] = [...srvPerf.values()]
    .sort((a, b) => a.units - b.units || a.revenue - b.revenue)
    .slice(0, 5)
    .map((s) => ({
      ...s,
      sharePct: totalSrvRev > 0 ? Number(((s.revenue / totalSrvRev) * 100).toFixed(1)) : 0,
    }));

  // Fulfillment SLA aligned with non-future buckets
  const fulfillmentSla: FulfillmentMonthPoint[] = [];
  for (const b of buckets) {
    const inB = scopedOrders.filter((o) => {
      const k = toVnClockParts(o.createdAt).dateTimeKey;
      return k >= b.startKey && k <= b.endKey;
    });
    if (b.isFuture && inB.length === 0) continue;
    let completedCount = 0;
    let pendingCount = 0;
    let cancelledCount = 0;
    for (const o of inB) {
      if (o.status === 'COMPLETED') completedCount += 1;
      else if (o.status === 'PAID' || o.status === 'PROCESSING' || o.status === 'PENDING_PAYMENT') pendingCount += 1;
      else cancelledCount += 1;
    }
    const total = inB.length;
    fulfillmentSla.push({
      monthKey: b.periodKey,
      label: b.label,
      completedCount,
      pendingCount,
      cancelledCount,
      total,
      slaPct: total > 0 ? Number(((completedCount / total) * 100).toFixed(1)) : 0,
    });
  }

  // Customer Retention aligned with non-future buckets
  const firstOrderByUser = new Map<string, string>();
  for (const o of allOrders) {
    if (!isValidRevenueOrder(o)) continue;
    const uk = o.customerEmail || o.customerId || o.customerName;
    const clk = toVnClockParts(o.createdAt).dateTimeKey;
    const prev = firstOrderByUser.get(uk);
    if (!prev || clk < prev) firstOrderByUser.set(uk, clk);
  }
  const customerRetention: CustomerRetentionPoint[] = [];
  for (const b of buckets) {
    const inB = validOrders.filter((o) => {
      const k = toVnClockParts(o.createdAt).dateTimeKey;
      return k >= b.startKey && k <= b.endKey;
    });
    if (b.isFuture && inB.length === 0) continue;
    const returningSet = new Set<string>();
    const newSet = new Set<string>();
    for (const o of inB) {
      const uk = o.customerEmail || o.customerId || o.customerName;
      const clk = toVnClockParts(o.createdAt).dateTimeKey;
      const first = firstOrderByUser.get(uk);
      if (first && clk > first) returningSet.add(uk);
      else newSet.add(uk);
    }
    returningSet.forEach((u) => newSet.delete(u));
    const n = newSet.size;
    const r = returningSet.size;
    const uniq = n + r;
    customerRetention.push({
      monthKey: b.periodKey,
      label: b.label,
      newCustomers: n,
      returningCustomers: r,
      uniqueCustomers: uniq,
      repeatRatePct: uniq > 0 ? Number(((r / uniq) * 100).toFixed(1)) : 0,
    });
  }

  // Live Action Items (instantaneous operational status)
  const branchActionOrders = allOrders.filter((o) =>
    orderMatchesBranch(o, filter.branchId) &&
    orderMatchesCategory(o, category, productCatById, serviceCatById, serviceCatByName)
  );
  const actionItems = {
    pendingOrders: branchActionOrders.filter((o) => o.status === 'PENDING_PAYMENT').length,
    processingOrders: branchActionOrders.filter(o => o.status === 'PROCESSING' || o.status === 'PAID').length,
    lowStockProducts: scopedProducts.filter((p) => p.stock > 0 && p.stock <= 5).length,
    outOfStockProducts: scopedProducts.filter((p) => p.stock <= 0).length,
  };

  // Safety section
  const totalScopedCount = Math.max(1, scopedOrders.length);
  const failedCount = scopedOrders.filter((o) => o.status === 'FAILED').length;
  const cancelledCount = scopedOrders.filter((o) => o.status === 'CANCELLED').length;
  const filteredAlerts: SafetyAlertItem[] = [];

  const paymentFailRatePct = Number((100 * failedCount / totalScopedCount).toFixed(1));
  const abnormalCancelRatePct = Number((100 * cancelledCount / totalScopedCount).toFixed(1));
  const previousCancelRatePct = previousOrders.length
    ? Number((100 * previousOrders.filter((o) => o.status === 'CANCELLED').length / previousOrders.length).toFixed(1))
    : null;
  const cancellationSpike = previousCancelRatePct !== null && cancelledCount >= 3 &&
    abnormalCancelRatePct >= previousCancelRatePct + 10;
  const flagged = filteredEvents.filter((e) => e.isSuspicious);
  const timestamp = cmp.currentEndKey;
  if (paymentFailRatePct > 5) filteredAlerts.unshift({
    id: 'payment-rate', category: 'PAYMENT', severity: 'danger', timestamp,
    title: 'Tỷ lệ đơn thanh toán lỗi vượt 5%', detail: paymentFailRatePct + '% đơn trong kỳ.',
  });
  if (cancellationSpike) filteredAlerts.unshift({
    id: 'cancel-spike', category: 'CANCEL', severity: 'warning', timestamp,
    title: 'Tỷ lệ hủy đơn tăng bất thường', detail: abnormalCancelRatePct + '% đơn trong kỳ.',
  });
  if (flagged.length) filteredAlerts.unshift({
    id: 'flagged-clicks', category: 'CLICK_FRAUD', severity: 'warning', timestamp,
    title: 'Phát hiện click nghi vấn', detail: flagged.length + ' lượt được đánh dấu trong kỳ.',
  });
  const safetyMonthlyTrend: SafetyMonthlyPoint[] = revenueSeries
    .filter((pt) => pt.revenue !== null)
    .map((pt) => {
      const inPt = scopedOrders.filter((o) => {
        const k = toVnClockParts(o.createdAt).dateTimeKey;
        return k >= pt.periodStart && k <= pt.periodEnd;
      });
      const failed = inPt.filter((o) => o.status === 'FAILED').length;
      const cancelled = inPt.filter((o) => o.status === 'CANCELLED').length;
      return {
        monthKey: pt.periodKey,
        label: pt.label,
        failedPayments: failed,
        cancelledOrders: cancelled,
        suspiciousClicks: flagged.filter((e) => {
          const k = toVnClockParts(e.timestamp).dateTimeKey;
          return k >= pt.periodStart && k <= pt.periodEnd;
        }).length,
        authAlerts: filteredAlerts.filter((a) => {
          const k = toVnClockParts(a.timestamp).dateTimeKey;
          return a.category === 'AUTH' && k >= pt.periodStart && k <= pt.periodEnd;
        }).length,
      };
    });

  const monthlyTrend: MonthlyRevenuePoint[] = revenueSeries
    .filter((pt) => pt.revenue !== null)
    .map((pt) => ({
      monthKey: pt.periodKey,
      label: pt.label,
      revenue: pt.revenue ?? 0,
      orders: pt.orders ?? 0,
      crossSellOrders: pt.crossSellOrders ?? 0,
      avgOrderValue: pt.avgOrderValue ?? 0,
    }));

  return {
    funnel: mockConversionFunnel(filteredEvents, validOrders),
    kpis: {
      totalRevenue,
      processingOrderValue,
      previousRevenue,
      revenueGrowthPct,
      revenueGrowthLabel: cmp.label,
      totalOrders: scopedOrders.length,
      completedOrders,
      crossSellRatePct,
      crossSellAovLiftPct,
      avgUtilizationPct,
      avgClv,
    },
    actionItems,
    topProducts,
    slowProducts,
    topServices,
    slowServices,
    monthlyTrend,
    revenueSeries,
    resolvedPeriodType: filter.periodType,
    resolvedAnchorDate: filter.anchorDate,
    resolvedStartDate: filter.startDate,
    resolvedEndDate: filter.endDate,
    resolvedGranularity: normalizedGranularity,
    categoryMix,
    branchDistribution,
    fulfillmentSla,
    customerRetention,
    heatmapSlots: [...ANALYTICS_TIME_SLOTS],
    heatmapBranches,
    heatmapCells,
    crossSell,
    clvSegments,
    utmAttribution,
    safety: {
      paymentFailRatePct, abnormalCancelRatePct, previousCancelRatePct, cancellationSpike,
      totalOrders: scopedOrders.length, failedOrders: failedCount, cancelledOrders: cancelledCount,
      blockedClicks: safetyMonthlyTrend.reduce((s, m) => s + m.suspiciousClicks, 0),
      authAnomalies: safetyMonthlyTrend.reduce((s, m) => s + m.authAlerts, 0),
      monthlyTrend: safetyMonthlyTrend,
      recentAlerts: filteredAlerts,
    },
  };
}
