import { useMemo, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';
import type {
  MonthlyChannelPoint,
  RevenueComparisonSummary,
  RevenuePeriodComparePoint,
  WeekdayRevenuePoint,
} from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  type ChartConfig,
} from '../../components/ui';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

interface RevenueComparisonChartProps {
  comparison: RevenueComparisonSummary;
  channelData: MonthlyChannelPoint[];
  weekdayData: WeekdayRevenuePoint[];
  hasDetailData: boolean;
  selectedMonth?: string;
}

type CompareMode = 'period' | 'channel' | 'weekday';
type WeekdayMetricMode = 'channel' | 'payment';

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}tr`;
  }
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

export function RevenueComparisonChart({
  comparison,
  channelData,
  weekdayData,
  hasDetailData,
  selectedMonth,
}: RevenueComparisonChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [mode, setMode] = useState<CompareMode>('period');
  const [weekdaySubMode, setWeekdaySubMode] = useState<WeekdayMetricMode>('channel');

  const periodData = comparison.points;

  const chartConfig = useMemo<ChartConfig>(
    () => ({
      currentRevenue: {
        label: comparison.currentSeriesLabel,
        color: '#10B981',
      },
      previousRevenue: {
        label: comparison.previousSeriesLabel,
        color: '#0EA5E9',
      },
      productRevenue: {
        label: 'Sản phẩm Online',
        color: '#10B981',
      },
      serviceRevenue: {
        label: 'Dịch vụ Spa & Khám',
        color: '#0EA5E9',
      },
      vnpayRevenue: {
        label: 'VNPay Online',
        color: '#10B981',
      },
      storeRevenue: {
        label: 'Tại quầy',
        color: '#0EA5E9',
      },
    }),
    [comparison.currentSeriesLabel, comparison.previousSeriesLabel]
  );

  const controls = hasDetailData ? (
    <div
      role="group"
      aria-label="Chế độ so sánh doanh thu"
      className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
    >
      <button
        type="button"
        aria-pressed={mode === 'period'}
        onClick={() => setMode('period')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          mode === 'period'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        {comparison.periodTabLabel}
      </button>
      <button
        type="button"
        aria-pressed={mode === 'channel'}
        onClick={() => setMode('channel')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          mode === 'channel'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        SP vs Dịch vụ
      </button>
      <button
        type="button"
        aria-pressed={mode === 'weekday'}
        onClick={() => setMode('weekday')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          mode === 'weekday'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Theo Thứ
      </button>
    </div>
  ) : undefined;

  const selectedChannelPoint = selectedMonth
    ? channelData.find((c) => c.monthKey === selectedMonth)
    : undefined;

  const periodCurTotal = periodData.reduce((s, d) => s + d.currentRevenue, 0);
  const periodPrevTotal = periodData.reduce((s, d) => s + d.previousRevenue, 0);
  const periodDeltaPct =
    periodPrevTotal > 0
      ? Number((((periodCurTotal - periodPrevTotal) / periodPrevTotal) * 100).toFixed(1))
      : null;

  const channelSource = selectedChannelPoint ? [selectedChannelPoint] : channelData;
  const prodTotal = channelSource.reduce((s, c) => s + c.productRevenue, 0);
  const srvTotal = channelSource.reduce((s, c) => s + c.serviceRevenue, 0);

  const hasWeekdayRevenue = weekdayData.some(
    (d) =>
      d.productRevenue > 0 || d.serviceRevenue > 0 || d.vnpayRevenue > 0 || d.storeRevenue > 0
  );

  const tableData =
    mode === 'period'
      ? {
          caption: `So sánh doanh thu: ${comparison.periodTabLabel}`,
          headers: [
            'Giai đoạn',
            comparison.currentSeriesLabel,
            comparison.previousSeriesLabel,
            'Chênh lệch',
          ],
          rows: periodData.map((d) => {
            const diff = d.currentRevenue - d.previousRevenue;
            return [
              d.currentWindowLabel,
              formatCurrency(d.currentRevenue),
              formatCurrency(d.previousRevenue),
              `${diff >= 0 ? '+' : ''}${formatCurrency(diff)}`,
            ];
          }),
        }
      : mode === 'channel'
        ? {
            caption: 'So sánh doanh thu Sản phẩm Online và Dịch vụ theo tháng',
            headers: ['Tháng', 'Sản phẩm Online', 'Dịch vụ Spa & Khám', 'Tổng cộng'],
            rows: channelSource.map((d) => [
              d.label,
              formatCurrency(d.productRevenue),
              formatCurrency(d.serviceRevenue),
              formatCurrency(d.productRevenue + d.serviceRevenue),
            ]),
          }
        : {
            caption: 'Doanh thu theo thứ trong tuần',
            headers:
              weekdaySubMode === 'channel'
                ? ['Thứ', 'Số đơn', 'Sản phẩm', 'Dịch vụ']
                : ['Thứ', 'Số đơn', 'VNPay Online', 'Tại quầy'],
            rows: weekdayData.map((d) =>
              weekdaySubMode === 'channel'
                ? [
                    d.dayLabel,
                    d.orders,
                    formatCurrency(d.productRevenue),
                    formatCurrency(d.serviceRevenue),
                  ]
                : [
                    d.dayLabel,
                    d.orders,
                    formatCurrency(d.vnpayRevenue),
                    formatCurrency(d.storeRevenue),
                  ]
            ),
          };

  const hasChartRows =
    mode === 'period'
      ? periodData.length > 0
      : mode === 'channel'
        ? channelData.length > 0
        : hasWeekdayRevenue;

  const hasBaselineAvg =
    mode === 'period' &&
    typeof comparison.baselineAvgMonthlyRevenue === 'number' &&
    (comparison.baselineMonthsCount ?? 0) > 1;

  return (
    <ChartCard
      title="So sánh Doanh thu & Kênh bán"
      icon={<GitCompareArrows className="h-4 w-4 text-emerald-700" />}
      infoTooltip="Tự động đối chiếu theo bộ lọc thời gian (30 ngày: Tháng này vs Tháng trước; 90 ngày: Quý này vs Quý trước), kèm theo dõi nguồn thu SP/Dịch vụ và nhịp mua hàng theo Thứ trong tuần."
      controls={controls}
      tableData={hasDetailData ? tableData : undefined}
    >
      {!hasDetailData || !hasChartRows ? (
        <EmptyState
          title={hasDetailData ? 'Chưa đủ dữ liệu để so sánh' : 'Cần quyền ADMIN để so sánh doanh thu'}
          description={
            hasDetailData
              ? 'Thử mở rộng khoảng thời gian hoặc bỏ bớt bộ lọc để xem chuỗi đối chiếu.'
              : 'Chế độ chỉ xem BI dùng số liệu tổng hợp từ máy chủ.'
          }
          className="py-8"
        />
      ) : (
        <div className="space-y-3">
          <ChartContainer config={chartConfig} className="h-64">
            {mode === 'period' ? (
              <AreaChart data={periodData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cmpCurFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-currentRevenue)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--color-currentRevenue)" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="cmpPrevFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-previousRevenue)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--color-previousRevenue)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="stepLabel"
                  tick={{ fontSize: 12 }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactVnd}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_label, payload) => {
                        const pt = payload[0]?.payload as RevenuePeriodComparePoint | undefined;
                        return pt ? `${pt.currentWindowLabel} vs ${pt.previousWindowLabel}` : '';
                      }}
                      valueFormatter={(val) => formatCurrency(Number(val))}
                      renderFooter={(payload) => {
                        const pt = payload[0]?.payload as RevenuePeriodComparePoint | undefined;
                        if (!pt) return null;
                        const diff = pt.currentRevenue - pt.previousRevenue;
                        const pct =
                          pt.previousRevenue > 0
                            ? Number(((diff / pt.previousRevenue) * 100).toFixed(1))
                            : null;
                        return (
                          <span
                            className={cn(
                              'font-semibold tabular-nums',
                              diff >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            )}
                          >
                            Chênh lệch: {diff >= 0 ? '+' : ''}
                            {formatCurrency(diff)}
                            {pct !== null ? ` (${pct >= 0 ? '+' : ''}${pct}%)` : ''}
                          </span>
                        );
                      }}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Area
                  type="monotone"
                  dataKey="currentRevenue"
                  stroke="var(--color-currentRevenue)"
                  strokeWidth={2.25}
                  fill="url(#cmpCurFill)"
                  dot={{
                    r: 3.5,
                    fill: 'var(--color-currentRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 1.5,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: 'var(--color-currentRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={!reducedMotion}
                />
                <Area
                  type="monotone"
                  dataKey="previousRevenue"
                  stroke="var(--color-previousRevenue)"
                  strokeWidth={2.25}
                  fill="url(#cmpPrevFill)"
                  dot={{
                    r: 3.5,
                    fill: 'var(--color-previousRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 1.5,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: 'var(--color-previousRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={!reducedMotion}
                />
              </AreaChart>
            ) : mode === 'channel' ? (
              <AreaChart data={channelData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cmpProdFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-productRevenue)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--color-productRevenue)" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="cmpSrvFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-serviceRevenue)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--color-serviceRevenue)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12 }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactVnd}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      valueFormatter={(val) => formatCurrency(Number(val))}
                      renderFooter={(payload) => {
                        const pt = payload[0]?.payload as MonthlyChannelPoint | undefined;
                        return pt ? (
                          <span className="tabular-nums">Tổng đơn hợp lệ: {pt.orders} đơn</span>
                        ) : null;
                      }}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                {selectedChannelPoint && (
                  <ReferenceLine
                    x={selectedChannelPoint.label}
                    stroke="#3730A3"
                    strokeDasharray="3 3"
                    strokeWidth={1.75}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="productRevenue"
                  stroke="var(--color-productRevenue)"
                  strokeWidth={2.25}
                  fill="url(#cmpProdFill)"
                  dot={{
                    r: 3.5,
                    fill: 'var(--color-productRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 1.5,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: 'var(--color-productRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={!reducedMotion}
                />
                <Area
                  type="monotone"
                  dataKey="serviceRevenue"
                  stroke="var(--color-serviceRevenue)"
                  strokeWidth={2.25}
                  fill="url(#cmpSrvFill)"
                  dot={{
                    r: 3.5,
                    fill: 'var(--color-serviceRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 1.5,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: 'var(--color-serviceRevenue)',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={!reducedMotion}
                />
              </AreaChart>
            ) : (
              <AreaChart data={weekdayData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="wkMergedPrimaryFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="wkMergedSecondaryFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fontSize: 12 }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactVnd}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      valueFormatter={(val) => formatCurrency(Number(val))}
                      renderFooter={(payload) => {
                        const pt = payload[0]?.payload as WeekdayRevenuePoint | undefined;
                        return pt ? (
                          <span className="tabular-nums">Tổng đơn phát sinh: {pt.orders} đơn</span>
                        ) : null;
                      }}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                {weekdaySubMode === 'channel' ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="productRevenue"
                      stroke="var(--color-productRevenue)"
                      strokeWidth={2.25}
                      fill="url(#wkMergedPrimaryFill)"
                      dot={{
                        r: 3.5,
                        fill: 'var(--color-productRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 1.5,
                      }}
                      activeDot={{
                        r: 5.5,
                        fill: 'var(--color-productRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      isAnimationActive={!reducedMotion}
                    />
                    <Area
                      type="monotone"
                      dataKey="serviceRevenue"
                      stroke="var(--color-serviceRevenue)"
                      strokeWidth={2.25}
                      fill="url(#wkMergedSecondaryFill)"
                      dot={{
                        r: 3.5,
                        fill: 'var(--color-serviceRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 1.5,
                      }}
                      activeDot={{
                        r: 5.5,
                        fill: 'var(--color-serviceRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      isAnimationActive={!reducedMotion}
                    />
                  </>
                ) : (
                  <>
                    <Area
                      type="monotone"
                      dataKey="vnpayRevenue"
                      stroke="var(--color-vnpayRevenue)"
                      strokeWidth={2.25}
                      fill="url(#wkMergedPrimaryFill)"
                      dot={{
                        r: 3.5,
                        fill: 'var(--color-vnpayRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 1.5,
                      }}
                      activeDot={{
                        r: 5.5,
                        fill: 'var(--color-vnpayRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      isAnimationActive={!reducedMotion}
                    />
                    <Area
                      type="monotone"
                      dataKey="storeRevenue"
                      stroke="var(--color-storeRevenue)"
                      strokeWidth={2.25}
                      fill="url(#wkMergedSecondaryFill)"
                      dot={{
                        r: 3.5,
                        fill: 'var(--color-storeRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 1.5,
                      }}
                      activeDot={{
                        r: 5.5,
                        fill: 'var(--color-storeRevenue)',
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      isAnimationActive={!reducedMotion}
                    />
                  </>
                )}
              </AreaChart>
            )}
          </ChartContainer>

          {mode === 'period' && (
            <div
              className={cn(
                'grid gap-2.5 border-t border-surface-border pt-2.5 text-xs',
                hasBaselineAvg ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
              )}
            >
              <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-subtle/70 px-3 py-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span className="truncate">{comparison.currentSeriesLabel}</span>
                </span>
                <span className="shrink-0 font-semibold text-ink tabular-nums">
                  {formatCurrency(periodCurTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-subtle/70 px-3 py-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-sky-500" aria-hidden="true" />
                  <span className="truncate">{comparison.previousSeriesLabel}</span>
                </span>
                <span className="shrink-0 font-semibold text-ink tabular-nums">
                  {formatCurrency(periodPrevTotal)}
                  {periodDeltaPct !== null && (
                    <span
                      className={cn(
                        'ml-1 text-[11px] font-semibold',
                        periodDeltaPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      )}
                    >
                      ({periodDeltaPct >= 0 ? '+' : ''}
                      {periodDeltaPct}%)
                    </span>
                  )}
                </span>
              </div>
              {hasBaselineAvg && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-subtle/70 px-3 py-2">
                  <span className="truncate text-ink-muted">
                    TB {comparison.baselineMonthsCount} tháng trước
                  </span>
                  <span className="shrink-0 font-semibold text-ink tabular-nums">
                    {formatCurrency(comparison.baselineAvgMonthlyRevenue ?? 0)}
                  </span>
                </div>
              )}
            </div>
          )}

          {mode === 'channel' && (
            <div className="grid grid-cols-2 gap-2.5 border-t border-surface-border pt-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-surface-subtle/70 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Sản phẩm Online
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatCurrency(prodTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-surface-subtle/70 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                  Dịch vụ Spa &amp; Khám
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatCurrency(srvTotal)}
                </span>
              </div>
            </div>
          )}

          {mode === 'weekday' && (
            <div className="flex items-center justify-between border-t border-surface-border pt-2.5 text-xs">
              <span className="text-[11px] font-medium text-ink-muted">So sánh theo:</span>
              <div
                role="group"
                aria-label="Chọn cặp dữ liệu theo thứ"
                className="inline-flex rounded-md border border-surface-border bg-surface-subtle p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={weekdaySubMode === 'channel'}
                  onClick={() => setWeekdaySubMode('channel')}
                  className={cn(
                    'rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer',
                    weekdaySubMode === 'channel'
                      ? 'bg-white text-ink shadow-sm font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  SP vs Dịch vụ
                </button>
                <button
                  type="button"
                  aria-pressed={weekdaySubMode === 'payment'}
                  onClick={() => setWeekdaySubMode('payment')}
                  className={cn(
                    'rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer',
                    weekdaySubMode === 'payment'
                      ? 'bg-white text-ink shadow-sm font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  VNPay vs Quầy
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </ChartCard>
  );
}
