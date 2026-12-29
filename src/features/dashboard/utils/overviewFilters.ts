import type { AnalyticsFilter, AnalyticsOrderSegment, Granularity } from '@common/types';
import { CATEGORY_LABELS } from './timeAnalytics';
import {
  applyCustomDateRange,
  createDefaultTimeFilter,
  daysInMonth,
  getTodayVnDateStr,
  normalizeGranularity,
  PERIOD_OPTIONS,
  setAnchorInPeriod,
} from './timeFilter';

const segments = new Set(['ALL', 'CROSS_SELL', 'BOOKING_ONLY', 'PRODUCT_ONLY']);

function validDate(value: string | null): string | undefined {
  if (!value || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return undefined;
  return value;
}

export function readOverviewFilters(params: URLSearchParams, now = new Date()): AnalyticsFilter {
  const defaults = createDefaultTimeFilter(now);
  const today = getTodayVnDateStr(now);
  const periodType = PERIOD_OPTIONS.find(({ value }) => value === params.get('period'))?.value ?? defaults.periodType;
  const anchor = validDate(params.get('anchor')) ?? defaults.anchorDate;
  const time = periodType === 'CUSTOM'
    ? applyCustomDateRange(validDate(params.get('from')) ?? defaults.startDate, validDate(params.get('to')) ?? today, now)
    : setAnchorInPeriod({ ...defaults, periodType }, anchor, now);
  const category = params.get('category') ?? 'ALL';
  const segment = params.get('segment') ?? 'ALL';
  const utm = params.get('utm')?.trim().toLowerCase();

  return {
    ...time,
    anchorDate: periodType === 'CUSTOM' && anchor >= time.startDate && anchor <= time.endDate ? anchor : time.anchorDate,
    granularity: normalizeGranularity(
      periodType, time.startDate, time.endDate, (params.get('groupBy') as Granularity | null) ?? undefined
    ),
    branchId: params.get('branchId')?.trim() || 'ALL',
    utmSource: utm && utm !== 'all' ? utm : 'ALL',
    category: Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, category) ? category : 'ALL',
    segment: segments.has(segment) ? segment as AnalyticsOrderSegment : 'ALL',
  };
}

export function writeOverviewFilters(params: URLSearchParams, filter: AnalyticsFilter, now = new Date()): URLSearchParams {
  const next = new URLSearchParams(params);
  const defaults = createDefaultTimeFilter(now);
  const hasFilter = [filter.branchId, filter.utmSource, filter.category, filter.segment]
    .some((value) => value && value !== 'ALL');
  const defaultTime = !hasFilter && filter.periodType === defaults.periodType
    && filter.anchorDate === defaults.anchorDate && filter.granularity === defaults.granularity;
  const values = {
    period: defaultTime ? '' : filter.periodType,
    anchor: defaultTime ? '' : filter.anchorDate,
    groupBy: defaultTime ? '' : filter.granularity,
    from: filter.periodType === 'CUSTOM' ? filter.startDate : '',
    to: filter.periodType === 'CUSTOM' ? filter.endDate : '',
    branchId: filter.branchId,
    utm: filter.utmSource,
    category: filter.category,
    segment: filter.segment,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value && value !== 'ALL') next.set(key, value);
    else next.delete(key);
  }
  return next;
}
