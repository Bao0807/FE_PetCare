'use client';

import { useId, useState } from 'react';
import { CreditCard, GitCompareArrows, ShoppingBag } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { RevenuePoint } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { ChartContainer, ChartTooltip, EmptyState } from '../../components/ui';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard, type ChartViewMode } from '../ChartCard';

export type RevenueComparisonMode = 'channel' | 'payment';

interface RevenueComparisonChartProps {
  series: RevenuePoint[];
  mode: RevenueComparisonMode;
  onModeChange: (mode: RevenueComparisonMode) => void;
  viewMode: ChartViewMode;
  onViewModeChange: (view: ChartViewMode) => void;
}

const modeOptions = [
  { value: 'channel', label: 'Sản phẩm & Dịch vụ', icon: ShoppingBag },
  { value: 'payment', label: 'Thanh toán', icon: CreditCard },
] as const;

const comparisons = {
  channel: {
    title: 'So sánh Sản phẩm & Dịch vụ',
    series: [
      { key: 'productRevenue', label: 'Sản phẩm Online', color: '#10B981' },
      { key: 'serviceRevenue', label: 'Dịch vụ Spa & Khám', color: '#1A73E8' },
    ],
  },
  payment: {
    title: 'So sánh phương thức thanh toán',
    series: [
      { key: 'vnpayRevenue', label: 'VNPay Online', color: '#10B981' },
      { key: 'storeRevenue', label: 'Tại quầy', color: '#1A73E8' },
      { key: 'codRevenue', label: 'COD', color: '#D97706' },
    ],
  },
} as const;

type SeriesKey = (typeof comparisons)[RevenueComparisonMode]['series'][number]['key'];

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}tr`;
  }
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

const formatAmount = (value: number | null | undefined) =>
  value == null ? '—' : formatCurrency(value);
const formatShare = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });

export function RevenueComparisonChart({
  series,
  mode,
  onModeChange,
  viewMode,
  onViewModeChange,
}: RevenueComparisonChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const gradientId = useId();
  const [hiddenSeries, setHiddenSeries] = useState<SeriesKey | null>(null);
  const { title, series: metrics } = comparisons[mode];
  const chartConfig = Object.fromEntries(metrics.map(({ key, label, color }) => [key, { label, color }]));
  const total = series.reduce((sum, row) => sum + (row.revenue ?? 0), 0);
  const hasElapsedBuckets = series.some((row) => row.revenue !== null);
  const hasBreakdown = mode === 'channel' || series.every(
    (row) => row.revenue === null || (row.vnpayRevenue != null && row.storeRevenue != null)
  );
  const tableData = hasBreakdown && hasElapsedBuckets ? {
    caption: `${title} theo kỳ và bộ lọc hiện tại`,
    headers: ['Mốc thời gian', ...metrics.map(({ label }) => label), 'Tổng cộng'],
    rows: series.map((row) => [
      row.fullLabel || row.label,
      ...metrics.map(({ key }) => formatAmount(row[key])),
      formatAmount(row.revenue),
    ]),
  } : undefined;

  const footer = (
    <>
      <div className="my-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-between">
        {viewMode === 'chart' && hasBreakdown && hasElapsedBuckets && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1" role="group" aria-label="Hiện hoặc ẩn đường doanh thu">
            {metrics.map(({ key, label, color }) => (
              <button
                key={key}
                type="button"
                aria-pressed={hiddenSeries !== key}
                onClick={() => setHiddenSeries(hiddenSeries === key ? null : key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md py-1 text-xs font-medium text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                  hiddenSeries === key && 'text-ink-muted line-through'
                )}
              >
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        )}
        <div
          role="group"
          aria-label="So sánh doanh thu theo"
          className="inline-flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-lg border border-surface-border bg-surface-subtle p-0.5 sm:ml-auto"
        >
          {modeOptions.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => {
                if (mode === value) return;
                setHiddenSeries(null);
                onModeChange(value);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                mode === value
                  ? 'bg-white text-ink shadow-sm font-semibold'
                  : 'text-ink-muted hover:text-ink'
              )}
            >
              <Icon className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </div>
      {hasElapsedBuckets && hasBreakdown && (
        <div className={cn('grid gap-2 border-t border-surface-border pt-2.5', mode === 'payment' ? 'sm:grid-cols-3' : 'sm:grid-cols-2')} aria-live="polite">
          {metrics.map(({ key, label, color }) => {
            const amount = series.reduce((sum, row) => sum + (row[key] ?? 0), 0);
            return (
              <div key={key} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-surface-subtle/70 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                  {label}
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatCurrency(amount)}{total > 0 && ` (${formatShare.format(amount / total)})`}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <ChartCard
      title={title}
      subtitle={hasElapsedBuckets ? `Tổng doanh thu ${formatCurrency(total)}` : undefined}
      icon={<GitCompareArrows className="h-4 w-4 text-emerald-700" />}
      infoTooltip="Doanh thu ghi nhận sau giảm giá theo mốc thời gian và bộ lọc đang chọn."
      tableData={tableData}
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      footer={footer}
    >
      {!hasBreakdown ? (
        <EmptyState
          title="Chưa có dữ liệu theo phương thức thanh toán"
          description="Cần backend hỗ trợ phân tách doanh thu theo phương thức thanh toán."
          className="py-10"
        />
      ) : !hasElapsedBuckets ? (
        <EmptyState
          title="Chưa có dữ liệu để so sánh"
          description="Thử chọn khoảng thời gian khác hoặc bỏ bớt bộ lọc để xem đối chiếu."
          className="py-10"
        />
      ) : (
        <ChartContainer config={chartConfig} className="h-[268px]">
          <AreaChart data={series} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
            <defs>
              {metrics.map(({ key, color }) => (
                <linearGradient key={key} id={`${gradientId}-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.24} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="label"
              minTickGap={20}
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#64748B', fontSize: 11 }}
            />
            <YAxis
              tickFormatter={(value) => formatCompactVnd(Number(value))}
              tickLine={false}
              axisLine={false}
              width={50}
              tick={{ fill: '#64748B', fontSize: 11 }}
            />
            <ChartTooltip
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as RevenuePoint | undefined;
                if (!active || !row || row.revenue === null) return null;
                return (
                  <div className="min-w-[215px] rounded-xl border border-surface-border bg-white px-3 py-2.5 text-xs shadow-lg">
                    <p className="font-semibold text-ink">{row.fullLabel || row.label}</p>
                    <div className="mt-2 space-y-1.5 tabular-nums">
                      {metrics.map(({ key, label, color }) => (
                        <div key={key} className="flex items-center justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-ink-muted">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                            {label}
                          </span>
                          <span className="font-semibold text-ink">{formatAmount(row[key])}</span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between gap-4 border-t border-surface-border pt-1.5 text-ink-muted">
                        <span>Tổng cộng ({row.orders ?? 0} đơn)</span>
                        <span className="font-semibold text-ink">{formatCurrency(row.revenue)}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            {metrics.filter(({ key }) => key !== hiddenSeries).map(({ key, label, color }) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                name={label}
                stroke={color}
                strokeWidth={2.2}
                fill={`url(#${gradientId}-${key})`}
                dot={series.length <= 20 && { r: 2.5, fill: color, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: color, stroke: '#FFFFFF', strokeWidth: 1.5 }}
                connectNulls={false}
                isAnimationActive={!reducedMotion}
                animationDuration={450}
              />
            ))}
          </AreaChart>
        </ChartContainer>
      )}
    </ChartCard>
  );
}
