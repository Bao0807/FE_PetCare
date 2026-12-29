import { ROUTES } from '@common/constants';
import type { AnalyticsFilter, AnalyticsOrderSegment } from '@common/types';
import type { OrderStatus } from '@common/constants';

export const UNASSIGNED_BRANCH = 'UNASSIGNED';
export const UNASSIGNED_BRANCH_LABEL = 'Chưa gắn chi nhánh';

const PRODUCT_CATS = new Set(['FOOD', 'ACCESSORY', 'HYGIENE', 'HEALTH', 'TOY']);

export function resolveEffectiveDateBounds(
  filter: Pick<AnalyticsFilter, 'startDate' | 'endDate'>
): { from: string; to: string } {
  return {
    from: filter.startDate,
    to: filter.endDate,
  };
}

export function buildOrdersDrilldownUrl(
  filter: AnalyticsFilter,
  overrides: {
    status?: OrderStatus | 'ALL';
    branchId?: string;
    utmSource?: string;
    segment?: AnalyticsOrderSegment;
    from?: string;
    to?: string;
    revenueOnly?: boolean;
    q?: string;
  } = {}
): string {
  const params = new URLSearchParams();
  const status = overrides.status;
  if (status && status !== 'ALL') params.set('status', status);

  const branchId = overrides.branchId ?? filter.branchId;
  if (branchId && branchId !== 'ALL') params.set('branchId', branchId);

  const utmSource = overrides.utmSource ?? filter.utmSource;
  if (utmSource && utmSource !== 'ALL') params.set('utm', utmSource);

  const segment = overrides.segment ?? filter.segment ?? 'ALL';
  if (segment && segment !== 'ALL') params.set('segment', segment);

  if (filter.category && filter.category !== 'ALL') params.set('category', filter.category);
  if (overrides.revenueOnly) params.set('revenueOnly', '1');

  const from = overrides.from ?? filter.startDate;
  const to = overrides.to ?? filter.endDate;
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  if (overrides.q?.trim()) {
    params.set('q', overrides.q.trim());
  }

  const qs = params.toString();
  return qs ? `${ROUTES.ADMIN_ORDERS}?${qs}` : ROUTES.ADMIN_ORDERS;
}

// The live queues count all open orders in this branch and category, independent of report dates.
export function buildQueueUrl(filter: AnalyticsFilter, status: 'PENDING_PAYMENT' | 'PROCESSING'): string {
  return buildOrdersDrilldownUrl(filter, { status, from: '', to: '', utmSource: 'ALL', segment: 'ALL' });
}

export function buildStockUrl(category: string | undefined, stock: 'low_stock' | 'out_of_stock'): string | null {
  const params = new URLSearchParams({ filter: stock });
  if (category && category !== 'ALL') {
    if (!PRODUCT_CATS.has(category)) return null;
    params.set('category', category);
  }
  return ROUTES.ADMIN_PRODUCTS + '?' + params;
}

export function buildCatalogDrilldownUrl(
  categoryKey: string,
  kind?: 'PRODUCT' | 'SERVICE'
): string {
  const isProduct = kind ? kind === 'PRODUCT' : PRODUCT_CATS.has(categoryKey);
  const baseRoute = isProduct ? ROUTES.ADMIN_PRODUCTS : ROUTES.ADMIN_SERVICES;
  if (!categoryKey || categoryKey === 'ALL') return baseRoute;
  return `${baseRoute}?category=${encodeURIComponent(categoryKey)}`;
}
