'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TimeFilter } from '@common/types';
import { cn } from '@common/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui';
import {
  addDays,
  addMonthsClamped,
  addYearsClamped,
  applyCustomDateRange,
  daysInMonth,
  endOfIsoWeek,
  formatDateIso,
  formatPeriodLabel,
  getNowVnParts,
  getTodayVnDateStr,
  goToCurrentPeriod,
  isNextPeriodDisabled,
  isoWeekdayOf,
  parseDateParts,
  setAnchorInPeriod,
  startOfIsoWeek,
  stepPeriod,
} from '../utils/timeFilter';

interface PeriodNavigatorPopoverProps {
  filter: TimeFilter;
  onChange: (next: TimeFilter) => void;
}

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function buildMonthCalendarWeeks(year: number, month1to12: number): string[][] {
  const firstDay = formatDateIso(year, month1to12, 1);
  const firstOffset = isoWeekdayOf(firstDay) - 1; // 0 for Mon .. 6 for Sun
  let cursor = addDays(firstDay, -firstOffset);
  const totalDays = daysInMonth(year, month1to12);
  const lastDay = formatDateIso(year, month1to12, totalDays);

  const weeks: string[][] = [];
  for (let row = 0; row < 6; row += 1) {
    const week: string[] = [];
    for (let col = 0; col < 7; col += 1) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
    if (cursor > lastDay && row >= 3) break;
  }
  return weeks;
}

export function PeriodNavigatorPopover({ filter, onChange }: PeriodNavigatorPopoverProps) {
  const [open, setOpen] = useState(false);
  const today = getTodayVnDateStr();
  const { year: todayYear } = parseDateParts(today);

  const anchorParts = parseDateParts(filter.anchorDate || filter.startDate);
  const [viewYear, setViewYear] = useState(anchorParts.year);
  const [viewMonth, setViewMonth] = useState(anchorParts.month);
  const [decadeStart, setDecadeStart] = useState(() => Math.floor(anchorParts.year / 10) * 10);
  const [draftStart, setDraftStart] = useState(filter.startDate);
  const [draftEnd, setDraftEnd] = useState(filter.endDate);

  useEffect(() => {
    if (!open) return;
    const p = parseDateParts(filter.anchorDate || filter.startDate);
    setViewYear(p.year);
    setViewMonth(p.month);
    setDecadeStart(Math.floor(p.year / 10) * 10);
    setDraftStart(filter.startDate);
    setDraftEnd(filter.endDate);
  }, [open, filter.anchorDate, filter.startDate, filter.endDate]);

  const currentPeriod = useMemo(() => goToCurrentPeriod(filter), [filter]);
  const isAtCurrentPeriod =
    filter.startDate === currentPeriod.startDate && filter.endDate === currentPeriod.endDate;
  const nextDisabled = isNextPeriodDisabled(filter);

  const calendarWeeks = useMemo(
    () => buildMonthCalendarWeeks(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const stepCalendarMonth = (delta: number) => {
    const nextTotal = viewYear * 12 + (viewMonth - 1) + delta;
    setViewYear(Math.floor(nextTotal / 12));
    setViewMonth(((nextTotal % 12) + 12) % 12 + 1);
  };

  const validDraft = Boolean(draftStart && draftEnd && draftStart <= draftEnd && draftEnd <= today);
  const applyCustomAndClose = (s: string, e: string) => {
    if (!s || !e || s > e || e > today) return;
    onChange(applyCustomDateRange(s, e));
    setOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex h-9 items-center rounded-lg border border-surface-border bg-white shadow-xs">
        <button
          type="button"
          onClick={() => onChange(stepPeriod(filter, -1))}
          aria-label="Kỳ trước"
          title="Chuyển về kỳ trước"
          className="inline-flex h-full w-8 items-center justify-center rounded-l-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Chọn nhanh thời gian"
              className="inline-flex h-full min-w-[152px] items-center justify-center gap-2 border-x border-surface-border px-3 text-xs font-semibold text-ink tabular-nums transition-colors hover:bg-surface-subtle/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <span>{formatPeriodLabel(filter)}</span>
              <Calendar className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />
            </button>
          </PopoverTrigger>

          <PopoverContent align="start" className="w-[296px] p-3">
            {(filter.periodType === 'DAY' || filter.periodType === 'WEEK') && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => stepCalendarMonth(-1)}
                    aria-label="Tháng trước"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-xs font-semibold text-ink tabular-nums">
                    Tháng {String(viewMonth).padStart(2, '0')}/{viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepCalendarMonth(1)}
                    aria-label="Tháng sau"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-ink-subtle">
                  {WEEKDAY_HEADERS.map((wd) => (
                    <div key={wd} className="py-1">
                      {wd}
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  {calendarWeeks.map((week) => {
                    const weekMon = week[0];
                    const weekSun = week[6];
                    const isWeekSelected =
                      filter.periodType === 'WEEK' &&
                      weekMon === filter.startDate &&
                      weekSun === filter.endDate;
                    const weekFuture = filter.periodType === 'WEEK' && weekMon > today;

                    return (
                      <div
                        key={weekMon}
                        className={cn(
                          'grid grid-cols-7 gap-0.5 rounded-md',
                          filter.periodType === 'WEEK' &&
                            !weekFuture &&
                            'hover:bg-primary/10 transition-colors',
                          isWeekSelected && 'bg-primary/15 ring-1 ring-primary/30'
                        )}
                      >
                        {week.map((dayStr) => {
                          const { month: dMonth, day: dNum } = parseDateParts(dayStr);
                          const inViewMonth = dMonth === viewMonth;
                          const isFutureDay = dayStr > today;
                          const isDisabled =
                            filter.periodType === 'WEEK' ? weekFuture : isFutureDay;
                          const isSelectedDay =
                            filter.periodType === 'DAY' && dayStr === filter.startDate;
                          const isToday = dayStr === today;

                          return (
                            <button
                              key={dayStr}
                              type="button"
                              disabled={isDisabled}
                              onClick={() => {
                                onChange(setAnchorInPeriod(filter, dayStr));
                                setOpen(false);
                              }}
                              className={cn(
                                'h-8 rounded-md text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                                !inViewMonth && 'text-ink-subtle/60',
                                inViewMonth && 'text-ink',
                                isToday && !isSelectedDay && 'font-bold text-primary underline underline-offset-2',
                                isSelectedDay && 'bg-primary font-semibold text-white',
                                !isSelectedDay && !isDisabled && filter.periodType === 'DAY' && 'hover:bg-surface-subtle',
                                isDisabled ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'
                              )}
                            >
                              {dNum}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {filter.periodType === 'MONTH' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y - 1)}
                    aria-label="Năm trước"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-xs font-semibold text-ink tabular-nums">
                    Năm {viewYear}
                  </span>
                  <button
                    type="button"
                    disabled={viewYear >= todayYear}
                    onClick={() => setViewYear((y) => y + 1)}
                    aria-label="Năm sau"
                    className={cn(
                      'inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border text-ink-muted',
                      viewYear >= todayYear
                        ? 'cursor-not-allowed opacity-35'
                        : 'hover:bg-surface-subtle hover:text-ink cursor-pointer'
                    )}
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {Array.from({ length: 12 }, (_, idx) => {
                    const m = idx + 1;
                    const firstOfMonth = formatDateIso(viewYear, m, 1);
                    const isFutureMonth = firstOfMonth > today;
                    const isSelected = filter.startDate.slice(0, 7) === firstOfMonth.slice(0, 7);
                    return (
                      <button
                        key={m}
                        type="button"
                        disabled={isFutureMonth}
                        onClick={() => {
                          const offset = (viewYear - anchorParts.year) * 12 + m - anchorParts.month;
                          onChange(setAnchorInPeriod(filter, addMonthsClamped(filter.anchorDate, offset)));
                          setOpen(false);
                        }}
                        className={cn(
                          'h-8 rounded-lg border text-xs font-medium tabular-nums transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-white font-semibold'
                            : 'border-surface-border bg-white text-ink hover:bg-surface-subtle',
                          isFutureMonth ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'
                        )}
                      >
                        Tháng {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {filter.periodType === 'YEAR' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setDecadeStart((d) => d - 10)}
                    aria-label="Thập kỷ trước"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-xs font-semibold text-ink tabular-nums">
                    {decadeStart} – {decadeStart + 9}
                  </span>
                  <button
                    type="button"
                    disabled={decadeStart + 10 > todayYear}
                    onClick={() => setDecadeStart((d) => d + 10)}
                    aria-label="Thập kỷ sau"
                    className={cn(
                      'inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border text-ink-muted',
                      decadeStart + 10 > todayYear
                        ? 'cursor-not-allowed opacity-35'
                        : 'hover:bg-surface-subtle hover:text-ink cursor-pointer'
                    )}
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {Array.from({ length: 10 }, (_, idx) => {
                    const y = decadeStart + idx;
                    const isFutureYear = y > todayYear;
                    const isSelected = Number(filter.startDate.slice(0, 4)) === y;
                    return (
                      <button
                        key={y}
                        type="button"
                        disabled={isFutureYear}
                        onClick={() => {
                          onChange(setAnchorInPeriod(filter, addYearsClamped(filter.anchorDate, y - anchorParts.year)));
                          setOpen(false);
                        }}
                        className={cn(
                          'h-8 rounded-lg border text-xs font-medium tabular-nums transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-white font-semibold'
                            : 'border-surface-border bg-white text-ink hover:bg-surface-subtle',
                          isFutureYear ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'
                        )}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {filter.periodType === 'CUSTOM' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-ink">Chọn khoảng thời gian tùy chỉnh</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    {
                      label: '7 ngày qua',
                      getRange: () => [addDays(today, -6), today] as const,
                    },
                    {
                      label: '30 ngày qua',
                      getRange: () => [addDays(today, -29), today] as const,
                    },
                    {
                      label: 'Tuần trước',
                      getRange: () => {
                        const prevMon = startOfIsoWeek(addDays(today, -7));
                        return [prevMon, endOfIsoWeek(prevMon)] as const;
                      },
                    },
                    {
                      label: 'Từ đầu năm',
                      getRange: () => [`${getNowVnParts().year}-01-01`, today] as const,
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        const [s, e] = preset.getRange();
                        applyCustomAndClose(s, e);
                      }}
                      className="rounded-lg border border-surface-border bg-surface-subtle/60 px-2 py-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface-subtle cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="block text-[11px] text-ink-muted">Từ ngày</span>
                    <input
                      type="date"
                      value={draftStart}
                      max={today}
                      onChange={(e) => setDraftStart(e.target.value)}
                      className="h-8 w-full rounded-lg border border-surface-border bg-white px-2 text-xs text-ink tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[11px] text-ink-muted">Đến ngày</span>
                    <input
                      type="date"
                      value={draftEnd}
                      min={draftStart || undefined}
                      max={today}
                      onChange={(e) => setDraftEnd(e.target.value)}
                      className="h-8 w-full rounded-lg border border-surface-border bg-white px-2 text-xs text-ink tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={!validDraft}
                  onClick={() => applyCustomAndClose(draftStart, draftEnd)}
                  className="h-8 w-full rounded-lg bg-primary text-xs font-semibold text-white transition-colors hover:bg-primary/90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Áp dụng khoảng thời gian
                </button>
              </div>
            )}
          </PopoverContent>
        </Popover>

        <button
          type="button"
          disabled={nextDisabled}
          onClick={() => onChange(stepPeriod(filter, 1))}
          aria-label="Kỳ tiếp theo"
          title={nextDisabled ? 'Không thể xem kỳ hoàn toàn trong tương lai' : 'Chuyển sang kỳ tiếp theo'}
          className={cn(
            'inline-flex h-full w-8 items-center justify-center rounded-r-lg text-ink-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
            nextDisabled
              ? 'cursor-not-allowed opacity-35'
              : 'hover:bg-surface-subtle hover:text-ink cursor-pointer'
          )}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        disabled={isAtCurrentPeriod}
        onClick={() => onChange(goToCurrentPeriod(filter))}
        className={cn(
          'inline-flex h-9 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
          isAtCurrentPeriod
            ? 'border-surface-border bg-surface-subtle/60 text-ink-subtle cursor-default'
            : 'border-surface-border bg-white text-ink hover:bg-surface-subtle cursor-pointer'
        )}
      >
        Hiện tại
      </button>
    </div>
  );
}
