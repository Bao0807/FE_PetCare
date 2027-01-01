'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminService } from '@services/admin.service';
import { USE_MOCK } from '@lib/apiClient';
import { ArrowDownRight, ArrowUpRight, SlidersHorizontal, TrendingUp } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import type { Granularity, RevenuePoint, TimeFilter } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import {
  ChartContainer,
  ChartTooltip,
  EmptyState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  type ChartConfig,
} from '../../components/ui';
import {
  allowedGranularitiesFor,
  daysInMonth,
  diffDaysInclusive,
  GRANULARITY_LABELS,
  parseDateParts,
} from '../../utils/timeFilter';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

const targetQueryKey = ['admin-revenue-target'] as const;
const STORAGE_TARGET_KEY = 'petcare_dashboard_monthly_target_vnd';

interface RevenueTrendChartProps {
  isAdmin: boolean;
  series: RevenuePoint[];
  filter: TimeFilter;
  totalRevenue: number;
  onChangeGranularity: (granularity: Granularity) => void;
}

const chartConfig = {
  revenue: {
    label: 'Doanh thu',
    color: '#1A73E8',
  },
  orders: {
    label: 'Số đơn hàng',
    color: '#10B981',
  },
} satisfies ChartConfig;

function readLegacyTarget(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_TARGET_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return String(value);
}

export function RevenueTrendChart({
  isAdmin,
  series = [],
  filter,
  totalRevenue,
  onChangeGranularity,
}: RevenueTrendChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const queryClient = useQueryClient();
  const targetQuery = useQuery({
    queryKey: targetQueryKey,
    queryFn: adminService.getRevenueTarget,
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
    retry: 1,
  });
  const monthlyTarget = targetQuery.data?.monthlyTarget ?? null;
  const [editingTarget, setEditingTarget] = useState(false);
  const [draftMillions, setDraftMillions] = useState('');
  const targetMutation = useMutation({
    mutationFn: adminService.setRevenueTarget,
    onSuccess: async (data) => {
      await queryClient.cancelQueries({ queryKey: targetQueryKey });
      queryClient.setQueryData(targetQueryKey, data);
      if (!USE_MOCK) {
        try {
          localStorage.removeItem(STORAGE_TARGET_KEY);
        } catch {
          // The server value is authoritative even when local storage is disabled.
        }
      }
      setEditingTarget(false);
      toast.success(data.monthlyTarget === null ? 'Đã xóa mục tiêu tháng.' : 'Đã lưu mục tiêu tháng.');
    },
    onError: () => toast.error('Không thể cập nhật mục tiêu tháng. Vui lòng thử lại.'),
  });
  const [showRevenue, setShowRevenue] = useState(true);
  const [showOrders, setShowOrders] = useState(true);

  const allowedGranularities = useMemo(
    () => allowedGranularitiesFor(filter.periodType, filter.startDate, filter.endDate),
    [filter.periodType, filter.startDate, filter.endDate]
  );

  const hasAnyValidBucket = series.some((pt) => pt.revenue !== null);
  const hasAnyActivity = series.some((pt) => (pt.revenue ?? 0) > 0 || (pt.orders ?? 0) > 0);

  // Target compatibility: ONLY draw ReferenceLine when chart unit matches monthly target scaling
  const referenceLineSpec = useMemo(() => {
    if (monthlyTarget === null) return null;
    if (filter.granularity === 'MONTH') {
      return { value: monthlyTarget, label: 'Mục tiêu/tháng' };
    }
    if (filter.granularity === 'QUARTER') {
      return { value: monthlyTarget * 3, label: 'Mục tiêu/quý (×3 tháng)' };
    }
    if (filter.granularity === 'YEAR') {
      return { value: monthlyTarget * 12, label: 'Mục tiêu/năm (×12 tháng)' };
    }
    return null;
  }, [monthlyTarget, filter.granularity]);

  // Period-level target progress (only calculated when Admin explicitly set monthlyTarget)
  const periodTargetSummary = useMemo(() => {
    if (monthlyTarget === null) return null;
    const { year, month } = parseDateParts(filter.startDate);
    if (filter.periodType === 'MONTH') {
      const pct = monthlyTarget > 0 ? Number(((totalRevenue / monthlyTarget) * 100).toFixed(1)) : 0;
      return {
        targetVnd: monthlyTarget,
        pct,
        note: `Mục tiêu tháng: ${formatCurrency(monthlyTarget)}`,
      };
    }
    if (filter.periodType === 'YEAR') {
      const yearTarget = monthlyTarget * 12;
      const pct = yearTarget > 0 ? Number(((totalRevenue / yearTarget) * 100).toFixed(1)) : 0;
      return {
        targetVnd: yearTarget,
        pct,
        note: `Quy đổi 12 tháng: ${formatCurrency(yearTarget)}`,
      };
    }
    // DAY / WEEK / CUSTOM: transparent prorated rule based on days in anchor month
    const spanDays = diffDaysInclusive(filter.startDate, filter.endDate);
    const monthDays = daysInMonth(year, month);
    const proratedTarget = Math.round((monthlyTarget / monthDays) * spanDays);
    const pct = proratedTarget > 0 ? Number(((totalRevenue / proratedTarget) * 100).toFixed(1)) : 0;
    return {
      targetVnd: proratedTarget,
      pct,
      note: `Quy đổi ${spanDays} ngày theo tháng ${String(month).padStart(2, '0')} (${formatCurrency(monthlyTarget)} ÷ ${monthDays} × ${spanDays}): ${formatCurrency(proratedTarget)}`,
    };
  }, [monthlyTarget, filter.periodType, filter.startDate, filter.endDate, totalRevenue]);

  const openEditor = () => {
    // A legacy browser-only target is a draft until an admin explicitly saves it.
    const initial = monthlyTarget ?? (USE_MOCK ? null : readLegacyTarget());
    setDraftMillions(initial ? String(initial / 1_000_000) : '');
    setEditingTarget((prev) => !prev);
  };

  const handleSaveTarget = () => {
    if (targetMutation.isPending || targetQuery.isError) return;
    const value = draftMillions.trim().replace(',', '.');
    const vnd = Math.round(Number(value) * 1_000_000);
    if (!/^\d+(?:\.\d{1,6})?$/.test(value) || vnd <= 0 || vnd >= 1e14) {
      toast.error('Nhập mục tiêu lớn hơn 0 và dưới 100.000 tỷ đồng, tối đa 6 chữ số thập phân.');
      return;
    }
    targetMutation.mutate(vnd);
  };

  const toggleSeries = (key: 'revenue' | 'orders') => {
    if (key === 'revenue') {
      if (showRevenue && !showOrders) return; // Keep at least one visible series
      setShowRevenue((v) => !v);
    } else {
      if (showOrders && !showRevenue) return;
      setShowOrders((v) => !v);
    }
  };

  // Auto-thin XAxis labels when bucket count is dense (e.g. 24h or 31d)
  const xAxisInterval =
    series.length >= 24 ? 2 : series.length >= 16 ? 1 : 0;

  const tableData = {
    caption: 'Xu hướng doanh thu và số lượng đơn hàng theo kỳ báo cáo hiện tại',
    headers: ['Mốc thời gian', 'Doanh thu', 'Số đơn', 'AOV', 'Thay đổi'],
    rows: series.map((pt) => [
      pt.fullLabel || pt.label,
      pt.revenue === null ? 'Chưa diễn ra' : formatCurrency(pt.revenue),
      pt.orders === null ? '—' : pt.orders.toLocaleString('vi-VN'),
      pt.avgOrderValue === null ? '—' : formatCurrency(pt.avgOrderValue),
      pt.growthPct === null ? '—' : `${pt.growthPct > 0 ? '+' : ''}${pt.growthPct}%`,
    ]),
  };

  const granularityControl = (
    <div className="flex flex-wrap items-center gap-1.5">
      {allowedGranularities.length > 1 ? (
        <div className="w-[126px]">
          <Select
            value={filter.granularity}
            onValueChange={(val) => onChangeGranularity(val as Granularity)}
          >
            <SelectTrigger
              aria-label="Độ chi tiết biểu đồ doanh thu"
              className="h-7 min-h-7 rounded-lg px-2.5 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {allowedGranularities.map((g) => (
                <SelectItem key={g} value={g}>
                  {GRANULARITY_LABELS[g]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <span className="inline-flex h-7 items-center rounded-lg border border-surface-border bg-surface-subtle px-2.5 text-xs font-medium text-ink-muted">
          {GRANULARITY_LABELS[filter.granularity]}
        </span>
      )}

      {isAdmin && (
        <button
          type="button"
          onClick={openEditor}
          disabled={targetQuery.isPending || targetQuery.isError || targetMutation.isPending}
          aria-expanded={editingTarget}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-surface-border bg-white px-2.5 text-xs font-medium text-ink-body transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer disabled:opacity-50"
        >
          <SlidersHorizontal className="h-3 w-3 text-ink-muted" aria-hidden="true" />
          <span>Mục tiêu</span>
        </button>
      )}
    </div>
  );

  return (
    <ChartCard
      title="Xu hướng Doanh thu"
      icon={<TrendingUp className="h-4 w-4 text-primary" />}
      infoTooltip="Cột xanh biểu thị doanh thu theo từng mốc thời gian, đường xanh lá biểu thị số đơn ghi nhận doanh thu. Bấm vào chú thích bên dưới để bật/tắt từng chuỗi dữ liệu."
      controls={granularityControl}
      tableData={tableData}
    >
      <div className="space-y-3">
        {targetQuery.isError && (
          <p role="status" className="text-xs text-amber-800">
            Không thể đồng bộ mục tiêu tháng.{' '}
            <button type="button" className="underline" onClick={() => void targetQuery.refetch()}>Thử lại</button>
          </p>
        )}
        {isAdmin && editingTarget && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-border bg-surface-subtle/60 px-3 py-2 text-xs">
            <label className="flex items-center gap-2 font-medium text-ink-body">
              <span>Mục tiêu tháng (triệu ₫)</span>
              <input
                type="number"
                min="0.000001"
                step="any"
                disabled={targetMutation.isPending}
                placeholder="VD: 25"
                value={draftMillions}
                onChange={(e) => setDraftMillions(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveTarget();
                }}
                className="h-7 w-24 rounded border border-surface-border bg-white px-2 text-xs font-semibold text-ink tabular-nums focus:border-primary focus:outline-none"
              />
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSaveTarget}
                disabled={targetMutation.isPending || targetQuery.isError}
                className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary/90 cursor-pointer"
              >
                Lưu mục tiêu
              </button>
              {monthlyTarget !== null && (
                <button
                  type="button"
                  onClick={() => targetMutation.mutate(null)}
                  disabled={targetMutation.isPending || targetQuery.isError}
                  className="rounded-md border border-surface-border bg-white px-2 py-1 text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  Xóa mục tiêu
                </button>
              )}
            </div>
            <p className="w-full text-ink-muted">
              {USE_MOCK ? 'Mục tiêu thử nghiệm chỉ áp dụng trong phiên này.' : 'Thay đổi áp dụng cho mọi quản trị viên và tất cả các tháng.'}
              {!USE_MOCK && monthlyTarget === null && readLegacyTarget() !== null && ' Đã điền gợi ý từ trình duyệt này. Bấm lưu để dùng chung.'}
            </p>
          </div>
        )}

        {!hasAnyValidBucket ? (
          <EmptyState
            title="Chưa có dữ liệu trong khoảng thời gian này"
            description="Khoảng thời gian đang chọn chưa có điểm dữ liệu phát sinh."
            className="py-10"
          />
        ) : (
          <>
            <ChartContainer config={chartConfig} className="h-[268px]">
              <ComposedChart
                data={series}
                margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="label"
                  interval={xAxisInterval}
                  minTickGap={16}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                />
                <YAxis
                  yAxisId="rev"
                  tickFormatter={(v) => formatCompactVnd(Number(v))}
                  tickLine={false}
                  axisLine={false}
                  width={50}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                />
                <YAxis
                  yAxisId="ord"
                  orientation="right"
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width={34}
                  tick={{ fill: '#059669', fontSize: 11 }}
                />
                <ChartTooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as RevenuePoint;
                    if (row.revenue === null) {
                      return (
                        <div className="rounded-xl border border-surface-border bg-white px-3 py-2 text-xs shadow-lg">
                          <p className="font-semibold text-ink">{row.fullLabel}</p>
                          <p className="mt-1 text-ink-muted">Chưa đến thời điểm phát sinh giao dịch</p>
                        </div>
                      );
                    }
                    return (
                      <div className="min-w-[215px] rounded-xl border border-surface-border bg-white px-3 py-2.5 text-xs shadow-lg">
                        <p className="font-semibold text-ink">{row.fullLabel}</p>
                        <div className="mt-2 space-y-1.5 tabular-nums">
                          <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-ink-muted">
                              <span className="h-2.5 w-2.5 rounded-sm bg-[#1A73E8]" />
                              Doanh thu
                            </span>
                            <span className="font-semibold text-ink">{formatCurrency(row.revenue)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-ink-muted">
                              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                              Số đơn hàng
                            </span>
                            <span className="font-semibold text-ink">
                              {(row.orders ?? 0).toLocaleString('vi-VN')} đơn
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 border-t border-surface-border pt-1.5 text-ink-muted">
                            <span>AOV trung bình</span>
                            <span className="font-medium text-ink">
                              {formatCurrency(row.avgOrderValue ?? 0)}
                            </span>
                          </div>
                          {row.growthPct !== null && (
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-ink-muted">So với mốc trước</span>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-0.5 font-semibold',
                                  row.growthPct > 0
                                    ? 'text-emerald-700'
                                    : row.growthPct < 0
                                      ? 'text-rose-700'
                                      : 'text-ink-muted'
                                )}
                              >
                                {row.growthPct > 0 ? (
                                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                                ) : row.growthPct < 0 ? (
                                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                                ) : null}
                                {row.growthPct > 0 ? '+' : ''}
                                {row.growthPct}%
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                {referenceLineSpec && (
                  <ReferenceLine
                    yAxisId="rev"
                    y={referenceLineSpec.value}
                    stroke="#D97706"
                    strokeDasharray="4 4"
                    label={{
                      value: `${referenceLineSpec.label}: ${formatCompactVnd(referenceLineSpec.value)}`,
                      position: 'insideTopRight',
                      fill: '#B45309',
                      fontSize: 10,
                    }}
                  />
                )}
                {showRevenue && (
                  <Bar
                    yAxisId="rev"
                    dataKey="revenue"
                    name="Doanh thu"
                    fill="#1A73E8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={!reducedMotion}
                    animationDuration={450}
                  />
                )}
                {showOrders && (
                  <Line
                    yAxisId="ord"
                    type="monotone"
                    dataKey="orders"
                    name="Số đơn hàng"
                    stroke="#10B981"
                    strokeWidth={2.25}
                    dot={{ r: series.length > 20 ? 0 : 3, fill: '#10B981', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    connectNulls={false}
                    isAnimationActive={!reducedMotion}
                    animationDuration={450}
                  />
                )}
              </ComposedChart>
            </ChartContainer>

            {/* Interactive Series Toggle Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-pressed={showRevenue}
                  onClick={() => toggleSeries('revenue')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                    showRevenue ? 'opacity-100 text-ink font-medium' : 'opacity-45 text-ink-muted line-through'
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#1A73E8]" aria-hidden="true" />
                  <span>Doanh thu (₫)</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showOrders}
                  onClick={() => toggleSeries('orders')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                    showOrders ? 'opacity-100 text-ink font-medium' : 'opacity-45 text-ink-muted line-through'
                  )}
                >
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
                  <span>Số đơn hàng</span>
                </button>
              </div>

              {!hasAnyActivity && (
                <span className="text-[11px] text-ink-subtle">
                  Chưa phát sinh đơn doanh thu hợp lệ trong kỳ lọc
                </span>
              )}
            </div>
          </>
        )}

        {/* Transparent Period Target Progress Bar (only rendered when Admin configured a target) */}
        {periodTargetSummary && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-2.5 text-xs">
            <span className="text-ink-muted">{periodTargetSummary.note}</span>
            <span
              className={cn(
                'font-semibold tabular-nums',
                periodTargetSummary.pct >= 100
                  ? 'text-emerald-700'
                  : periodTargetSummary.pct >= 75
                    ? 'text-sky-700'
                    : 'text-amber-700'
              )}
            >
              Đạt {periodTargetSummary.pct}%
            </span>
          </div>
        )}
      </div>
    </ChartCard>
  );
}
