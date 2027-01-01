'use client';

export type CustomizableDashboardTab = 'business' | 'funnel';

export type BusinessWidgetId =
  | 'revenue-trend'
  | 'revenue-comparison'
  | 'category-mix'
  | 'branch-geo'
  | 'timeslot-heatmap'
  | 'fulfillment-sla'
  | 'top-products'
  | 'top-services';

export type FunnelWidgetId =
  | 'conversion-funnel'
  | 'utm-attribution'
  | 'cross-sell'
  | 'clv-segment';

export type DashboardWidgetId = BusinessWidgetId | FunnelWidgetId;
export type WidgetSpan = 1 | 2;

export interface TabWidgetLayout<T extends string = string> {
  order: T[];
  spans: Partial<Record<T, WidgetSpan>>;
}

export interface DashboardLayoutState {
  business: TabWidgetLayout<BusinessWidgetId>;
  funnel: TabWidgetLayout<FunnelWidgetId>;
}

export const DASHBOARD_LAYOUT_STORAGE_KEY = 'petcare_dashboard_widget_layout_v1';

export const DEFAULT_BUSINESS_WIDGETS: readonly BusinessWidgetId[] = [
  'revenue-trend',
  'revenue-comparison',
  'category-mix',
  'branch-geo',
  'timeslot-heatmap',
  'fulfillment-sla',
  'top-products',
  'top-services',
];

export const DEFAULT_FUNNEL_WIDGETS: readonly FunnelWidgetId[] = [
  'conversion-funnel',
  'utm-attribution',
  'cross-sell',
  'clv-segment',
];

export const WIDGET_TITLES: Record<DashboardWidgetId, string> = {
  'revenue-trend': 'Xu hướng Doanh thu',
  'revenue-comparison': 'So sánh Sản phẩm & Dịch vụ / Thanh toán',
  'category-mix': 'Cơ cấu Doanh thu theo Danh mục',
  'branch-geo': 'Bản đồ Phân bổ',
  'timeslot-heatmap': 'Công suất Khung giờ & Chi nhánh',
  'fulfillment-sla': 'Tỷ lệ Hoàn tất & Xử lý Đơn',
  'top-products': 'Top 5 Sản phẩm',
  'top-services': 'Top 5 Dịch vụ Spa & Khám',
  'conversion-funnel': 'Phễu Chuyển đổi O2O',
  'utm-attribution': 'Hiệu quả Kênh UTM',
  'cross-sell': 'Hiệu quả Bán chéo O2O',
  'clv-segment': 'Khách hàng & Giá trị CLV',
};

export function createDefaultDashboardLayout(): DashboardLayoutState {
  return {
    business: {
      order: [...DEFAULT_BUSINESS_WIDGETS],
      spans: {},
    },
    funnel: {
      order: [...DEFAULT_FUNNEL_WIDGETS],
      spans: {},
    },
  };
}

function normalizeTabLayout<T extends string>(
  raw: unknown,
  defaults: readonly T[]
): TabWidgetLayout<T> {
  const validSet = new Set<string>(defaults);
  const candidate = (raw && typeof raw === 'object' ? raw : {}) as {
    order?: unknown;
    spans?: unknown;
  };

  const order: T[] = [];
  if (Array.isArray(candidate.order)) {
    for (const item of candidate.order) {
      if (typeof item === 'string' && validSet.has(item) && !order.includes(item as T)) {
        order.push(item as T);
      }
    }
  }
  for (const fallbackId of defaults) {
    if (!order.includes(fallbackId)) {
      order.push(fallbackId);
    }
  }

  const spans: Partial<Record<T, WidgetSpan>> = {};
  if (candidate.spans && typeof candidate.spans === 'object') {
    const rawSpans = candidate.spans as Record<string, unknown>;
    for (const id of defaults) {
      if (rawSpans[id] === 2) {
        spans[id] = 2;
      }
    }
  }

  return { order, spans };
}

export function readDashboardLayout(): DashboardLayoutState {
  const fallback = createDefaultDashboardLayout();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_LAYOUT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      business: normalizeTabLayout(parsed?.business, DEFAULT_BUSINESS_WIDGETS),
      funnel: normalizeTabLayout(parsed?.funnel, DEFAULT_FUNNEL_WIDGETS),
    };
  } catch {
    return fallback;
  }
}

export function writeDashboardLayout(state: DashboardLayoutState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DASHBOARD_LAYOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function moveWidgetInOrder<T extends string>(
  order: readonly T[],
  fromId: T,
  toId: T
): T[] {
  if (fromId === toId) return [...order];
  const fromIndex = order.indexOf(fromId);
  const toIndex = order.indexOf(toId);
  if (fromIndex < 0 || toIndex < 0) return [...order];

  const next = [...order];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function nudgeWidgetInOrder<T extends string>(
  order: readonly T[],
  id: T,
  delta: -1 | 1
): T[] {
  const index = order.indexOf(id);
  if (index < 0) return [...order];
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= order.length) return [...order];

  const next = [...order];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function toggleWidgetSpanInMap<T extends string>(
  spans: Partial<Record<T, WidgetSpan>>,
  id: T
): Partial<Record<T, WidgetSpan>> {
  const next = { ...spans };
  if (next[id] === 2) {
    delete next[id];
  } else {
    next[id] = 2;
  }
  return next;
}

export function resetTabLayoutInState(
  state: DashboardLayoutState,
  tab: CustomizableDashboardTab
): DashboardLayoutState {
  if (tab === 'business') {
    return {
      ...state,
      business: {
        order: [...DEFAULT_BUSINESS_WIDGETS],
        spans: {},
      },
    };
  }
  return {
    ...state,
    funnel: {
      order: [...DEFAULT_FUNNEL_WIDGETS],
      spans: {},
    },
  };
}

export function isTabLayoutCustomized(
  state: DashboardLayoutState,
  tab: CustomizableDashboardTab
): boolean {
  if (tab === 'business') {
    const hasCustomSpan = Object.values(state.business.spans).some((s) => s === 2);
    if (hasCustomSpan) return true;
    return DEFAULT_BUSINESS_WIDGETS.some((id, idx) => state.business.order[idx] !== id);
  }
  const hasCustomSpan = Object.values(state.funnel.spans).some((s) => s === 2);
  if (hasCustomSpan) return true;
  return DEFAULT_FUNNEL_WIDGETS.some((id, idx) => state.funnel.order[idx] !== id);
}
