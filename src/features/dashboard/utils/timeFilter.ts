import type { Granularity, PeriodType, TimeFilter } from '@common/types';

export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

export const PERIOD_OPTIONS: Array<{ value: PeriodType; label: string }> = [
  { value: 'DAY', label: 'Ngày' },
  { value: 'WEEK', label: 'Tuần' },
  { value: 'MONTH', label: 'Tháng' },
  { value: 'YEAR', label: 'Năm' },
  { value: 'CUSTOM', label: 'Tùy chỉnh' },
];

export const GRANULARITY_LABELS: Record<Granularity, string> = {
  HOUR: 'Theo giờ',
  THREE_HOURS: 'Mỗi 3 giờ',
  DAY: 'Theo ngày',
  WEEK: 'Theo tuần',
  MONTH: 'Theo tháng',
  QUARTER: 'Theo quý',
  YEAR: 'Theo năm',
};

export interface VnClockParts {
  dateStr: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getNowVnParts(now: Date = new Date()): VnClockParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  const yearStr = pick('year');
  const monthStr = pick('month');
  const dayStr = pick('day');
  const hourStr = pick('hour');
  const minuteStr = pick('minute');
  const secondStr = pick('second');

  const hour = Number(hourStr) === 24 ? 0 : Number(hourStr);
  return {
    dateStr: `${yearStr}-${monthStr}-${dayStr}`,
    year: Number(yearStr),
    month: Number(monthStr),
    day: Number(dayStr),
    hour,
    minute: Number(minuteStr),
    second: Number(secondStr),
  };
}

export function getTodayVnDateStr(now: Date = new Date()): string {
  return getNowVnParts(now).dateStr;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m : 1,
    day: Number.isFinite(d) && d >= 1 && d <= 31 ? d : 1,
  };
}

export function formatDateIso(year: number, month1to12: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1to12).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function daysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function addDays(dateStr: string, delta: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + delta));
  return formatDateIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addMonthsClamped(dateStr: string, deltaMonths: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12 + 12) % 12 + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  return formatDateIso(targetYear, targetMonth, Math.min(day, maxDay));
}

export function addYearsClamped(dateStr: string, deltaYears: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const targetYear = year + deltaYears;
  const maxDay = daysInMonth(targetYear, month);
  return formatDateIso(targetYear, month, Math.min(day, maxDay));
}

/** ISO weekday: Monday = 1 .. Sunday = 7 */
export function isoWeekdayOf(dateStr: string): number {
  const { year, month, day } = parseDateParts(dateStr);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dow === 0 ? 7 : dow;
}

export function startOfIsoWeek(dateStr: string): string {
  return addDays(dateStr, -(isoWeekdayOf(dateStr) - 1));
}

export function endOfIsoWeek(dateStr: string): string {
  return addDays(startOfIsoWeek(dateStr), 6);
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const s = parseDateParts(startDate);
  const e = parseDateParts(endDate);
  const msS = Date.UTC(s.year, s.month - 1, s.day);
  const msE = Date.UTC(e.year, e.month - 1, e.day);
  return Math.max(1, Math.round((msE - msS) / 86_400_000) + 1);
}

export function resolveBoundsForPeriod(
  periodType: PeriodType,
  anchorDate: string,
  customStart?: string,
  customEnd?: string
): { startDate: string; endDate: string; anchorDate: string } {
  const { year, month } = parseDateParts(anchorDate);
  switch (periodType) {
    case 'DAY':
      return { startDate: anchorDate, endDate: anchorDate, anchorDate };
    case 'WEEK': {
      const startDate = startOfIsoWeek(anchorDate);
      const endDate = endOfIsoWeek(anchorDate);
      return { startDate, endDate, anchorDate };
    }
    case 'MONTH': {
      const lastDay = daysInMonth(year, month);
      return {
        startDate: formatDateIso(year, month, 1),
        endDate: formatDateIso(year, month, lastDay),
        anchorDate,
      };
    }
    case 'YEAR':
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
        anchorDate,
      };
    case 'CUSTOM': {
      let s = customStart || anchorDate;
      let e = customEnd || anchorDate;
      if (e < s) [s, e] = [e, s];
      return { startDate: s, endDate: e, anchorDate: e };
    }
  }
}

export function allowedGranularitiesFor(
  periodType: PeriodType,
  startDate: string,
  endDate: string
): Granularity[] {
  switch (periodType) {
    case 'DAY':
      return ['HOUR', 'THREE_HOURS'];
    case 'WEEK':
      return ['DAY'];
    case 'MONTH':
      return ['DAY', 'WEEK'];
    case 'YEAR':
      return ['MONTH', 'QUARTER'];
    case 'CUSTOM': {
      const span = diffDaysInclusive(startDate, endDate);
      if (span <= 1) return ['HOUR', 'THREE_HOURS'];
      if (span <= 31) return ['DAY', 'WEEK'];
      if (span <= 90) return ['WEEK', 'DAY', 'MONTH'];
      if (span <= 365) return ['MONTH', 'WEEK', 'QUARTER'];
      return ['QUARTER', 'MONTH', 'YEAR'];
    }
  }
}

export function defaultGranularityFor(
  periodType: PeriodType,
  startDate: string,
  endDate: string
): Granularity {
  switch (periodType) {
    case 'DAY':
      return 'HOUR';
    case 'WEEK':
      return 'DAY';
    case 'MONTH':
      return 'DAY';
    case 'YEAR':
      return 'MONTH';
    case 'CUSTOM': {
      const span = diffDaysInclusive(startDate, endDate);
      if (span <= 1) return 'HOUR';
      if (span <= 31) return 'DAY';
      if (span <= 90) return 'WEEK';
      if (span <= 365) return 'MONTH';
      return 'QUARTER';
    }
  }
}

export function normalizeGranularity(
  periodType: PeriodType,
  startDate: string,
  endDate: string,
  preferred?: Granularity
): Granularity {
  const allowed = allowedGranularitiesFor(periodType, startDate, endDate);
  if (preferred && allowed.includes(preferred)) return preferred;
  return defaultGranularityFor(periodType, startDate, endDate);
}

export function createDefaultTimeFilter(now: Date = new Date()): TimeFilter {
  const today = getTodayVnDateStr(now);
  const { startDate, endDate, anchorDate } = resolveBoundsForPeriod('MONTH', today);
  return {
    periodType: 'MONTH',
    anchorDate,
    startDate,
    endDate,
    granularity: 'DAY',
  };
}

function clampToToday(date: string, today: string): string {
  return date > today ? today : date;
}

export function switchPeriodType(
  current: TimeFilter,
  nextPeriod: PeriodType,
  now: Date = new Date()
): TimeFilter {
  if (nextPeriod === current.periodType) return current;
  const today = getTodayVnDateStr(now);
  const anchor = clampToToday(current.anchorDate, today);
  if (nextPeriod === 'CUSTOM') {
    const range = applyCustomDateRange(current.startDate, current.endDate, now);
    return { ...range, anchorDate: anchor };
  }
  const { startDate, endDate, anchorDate } = resolveBoundsForPeriod(
    nextPeriod,
    anchor,
    current.startDate,
    current.endDate
  );
  return {
    periodType: nextPeriod,
    anchorDate,
    startDate,
    endDate,
    granularity: defaultGranularityFor(nextPeriod, startDate, endDate),
  };
}

export function stepPeriod(current: TimeFilter, direction: -1 | 1, now: Date = new Date()): TimeFilter {
  const today = getTodayVnDateStr(now);
  const anchor = current.anchorDate || current.startDate;
  if (current.periodType === 'CUSTOM') {
    const span = diffDaysInclusive(current.startDate, current.endDate);
    const nextEnd = clampToToday(addDays(current.endDate, direction * span), today);
    const nextStart = addDays(nextEnd, 1 - span);
    return {
      periodType: 'CUSTOM',
      anchorDate: nextEnd,
      startDate: nextStart,
      endDate: nextEnd,
      granularity: normalizeGranularity('CUSTOM', nextStart, nextEnd, current.granularity),
    };
  }

  let nextAnchor = anchor;
  if (current.periodType === 'DAY') {
    nextAnchor = addDays(anchor, direction);
  } else if (current.periodType === 'WEEK') {
    nextAnchor = addDays(anchor, direction * 7);
  } else if (current.periodType === 'MONTH') {
    nextAnchor = addMonthsClamped(anchor, direction);
  } else if (current.periodType === 'YEAR') {
    nextAnchor = addYearsClamped(anchor, direction);
  }

  const bounds = resolveBoundsForPeriod(current.periodType, clampToToday(nextAnchor, today));
  return {
    periodType: current.periodType,
    anchorDate: bounds.anchorDate,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    granularity: normalizeGranularity(
      current.periodType,
      bounds.startDate,
      bounds.endDate,
      current.granularity
    ),
  };
}

export function isNextPeriodDisabled(current: TimeFilter, now: Date = new Date()): boolean {
  const today = getTodayVnDateStr(now);
  if (current.periodType === 'CUSTOM') {
    const nextStart = addDays(current.endDate, 1);
    return nextStart > today;
  }
  const period = goToCurrentPeriod(current, now);
  return current.startDate >= period.startDate;
}

export function goToCurrentPeriod(current: TimeFilter, now: Date = new Date()): TimeFilter {
  const today = getTodayVnDateStr(now);
  if (current.periodType === 'CUSTOM') {
    const span = diffDaysInclusive(current.startDate, current.endDate);
    const startDate = addDays(today, -(span - 1));
    return {
      periodType: 'CUSTOM',
      anchorDate: today,
      startDate,
      endDate: today,
      granularity: normalizeGranularity('CUSTOM', startDate, today, current.granularity),
    };
  }
  const bounds = resolveBoundsForPeriod(current.periodType, today);
  return {
    periodType: current.periodType,
    anchorDate: bounds.anchorDate,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    granularity: normalizeGranularity(
      current.periodType,
      bounds.startDate,
      bounds.endDate,
      current.granularity
    ),
  };
}

export function setAnchorInPeriod(current: TimeFilter, newAnchorDate: string, now: Date = new Date()): TimeFilter {
  const bounds = resolveBoundsForPeriod(
    current.periodType === 'CUSTOM' ? 'DAY' : current.periodType,
    clampToToday(newAnchorDate, getTodayVnDateStr(now))
  );
  const periodType: PeriodType = current.periodType === 'CUSTOM' ? 'DAY' : current.periodType;
  return {
    periodType,
    anchorDate: bounds.anchorDate,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    granularity: normalizeGranularity(
      periodType,
      bounds.startDate,
      bounds.endDate,
      current.granularity
    ),
  };
}

export function applyCustomDateRange(startDate: string, endDate: string, now: Date = new Date()): TimeFilter {
  const today = getTodayVnDateStr(now);
  const start = clampToToday(startDate, today);
  const end = clampToToday(endDate, today);
  const bounds = resolveBoundsForPeriod('CUSTOM', end, start, end);
  return {
    periodType: 'CUSTOM',
    anchorDate: bounds.anchorDate,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    granularity: defaultGranularityFor('CUSTOM', bounds.startDate, bounds.endDate),
  };
}

function fmtDdMm(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function fmtDdMmYyyy(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatPeriodLabel(filter: TimeFilter): string {
  const { year, month } = parseDateParts(filter.startDate);
  switch (filter.periodType) {
    case 'DAY':
      return fmtDdMmYyyy(filter.startDate);
    case 'WEEK': {
      const sameYear = filter.startDate.slice(0, 4) === filter.endDate.slice(0, 4);
      return sameYear
        ? `${fmtDdMm(filter.startDate)} – ${fmtDdMmYyyy(filter.endDate)}`
        : `${fmtDdMmYyyy(filter.startDate)} – ${fmtDdMmYyyy(filter.endDate)}`;
    }
    case 'MONTH':
      return `Tháng ${String(month).padStart(2, '0')}/${year}`;
    case 'YEAR':
      return `Năm ${year}`;
    case 'CUSTOM':
      return filter.startDate === filter.endDate
        ? fmtDdMmYyyy(filter.startDate)
        : `${fmtDdMmYyyy(filter.startDate)} – ${fmtDdMmYyyy(filter.endDate)}`;
  }
}
