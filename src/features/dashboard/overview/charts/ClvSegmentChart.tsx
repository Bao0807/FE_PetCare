'use client';

import { useState } from 'react';
import { Crown, User, Users } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClvSegmentItem, CustomerRetentionPoint } from '@common/types';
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

interface ClvSegmentChartProps {
  data: ClvSegmentItem[];
  retentionData: CustomerRetentionPoint[];
  hasDetailData: boolean;
  selectedMonth?: string;
  onSelectMonth?: (monthKey?: string) => void;
}

const chartConfig = {
  totalRevenue: {
    label: 'Giá trị tích lũy',
    color: '#0284C7',
  },
  returningCustomers: {
    label: 'Khách quay lại',
    color: '#10B981',
  },
  newCustomers: {
    label: 'Khách mới',
    color: '#0EA5E9',
  },
} satisfies ChartConfig;

export function ClvSegmentChart({
  data,
  retentionData,
  hasDetailData,
  selectedMonth,
  onSelectMonth,
}: ClvSegmentChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [mode, setMode] = useState<'clv' | 'retention'>('clv');

  const selectedPoint = selectedMonth
    ? retentionData.find((d) => d.monthKey === selectedMonth)
    : undefined;
  const scopedRetention = selectedPoint ? [selectedPoint] : retentionData;

  const controls = hasDetailData ? (
    <div
      role="group"
      aria-label="Chế độ phân tích khách hàng"
      className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
    >
      <button
        type="button"
        aria-pressed={mode === 'clv'}
        onClick={() => setMode('clv')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          mode === 'clv'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Phân khúc CLV
      </button>
      <button
        type="button"
        aria-pressed={mode === 'retention'}
        onClick={() => setMode('retention')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          mode === 'retention'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Mới vs Quay lại
      </button>
    </div>
  ) : undefined;

  const tableData =
    mode === 'clv'
      ? {
          caption: 'Phân khúc Giá trị Vòng đời Khách hàng (CLV)',
          headers: ['Phân khúc', 'Số khách hàng', 'CLV trung bình', 'Giá trị tích lũy', 'Tỷ trọng'],
          rows: data.map((d) => [
            d.tier,
            d.customers.toLocaleString('vi-VN'),
            formatCurrency(d.avgClv),
            formatCurrency(d.totalRevenue),
            `${d.revenueSharePct}%`,
          ]),
        }
      : {
          caption: 'Khách hàng mới và khách hàng quay lại theo kỳ lọc hiện tại',
          headers: ['Mốc thời gian', 'Khách mới', 'Khách quay lại', 'Tổng khách mua', 'Tỷ lệ quay lại'],
          rows: scopedRetention.map((d) => [
            d.label,
            d.newCustomers,
            d.returningCustomers,
            d.uniqueCustomers,
            `${d.repeatRatePct}%`,
          ]),
        };

  const hasContent = mode === 'clv' ? data.length > 0 : hasDetailData && retentionData.length > 0;

  return (
    <ChartCard
      title="Khách hàng & Giá trị CLV"
      icon={<Crown className="h-4 w-4 text-amber-700" />}
      infoTooltip="Bộ lọc chọn khách có giao dịch trong kỳ. CLV lịch sử và phân khúc dùng toàn bộ đơn đã thu của các khách này từ đầu lịch sử đến hết kỳ, trên mọi kênh và chi nhánh."
      controls={controls}
      tableData={tableData}
    >
      {!hasContent ? (
        <EmptyState
          title="Chưa có dữ liệu phân tích khách hàng"
          description="Cần ít nhất một đơn hàng hợp lệ để phân tầng giá trị và tỷ lệ quay lại."
          className="py-8"
        />
      ) : mode === 'clv' ? (
        <div className="space-y-4">
          <ChartContainer config={chartConfig} className="h-52">
            <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="tier"
                tick={{ fill: '#27272A', fontSize: 11 }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) =>
                  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`
                }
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
                      const item = payload[0]?.payload as ClvSegmentItem | undefined;
                      if (!item) return null;
                      return (
                        <div className="flex items-center justify-between gap-4 tabular-nums">
                          <span>
                            {item.customers} khách ({item.revenueSharePct}%)
                          </span>
                          <span>CLV TB: {formatCurrency(item.avgClv)}</span>
                        </div>
                      );
                    }}
                  />
                }
              />
              <Bar
                dataKey="totalRevenue"
                radius={[4, 4, 0, 0]}
                maxBarSize={52}
                isAnimationActive={!reducedMotion}
              >
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.tier}
                    fill={
                      idx >= data.length - 1
                        ? '#D97706'
                        : idx === 0
                          ? '#64748B'
                          : '#0284C7'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>

          <div className="grid grid-cols-1 gap-2 border-t border-surface-border pt-3 sm:grid-cols-2">
            {data.map((seg, idx) => (
              <div
                key={seg.tier}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-subtle/70 px-3 py-2"
              >
                <span className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  {idx >= data.length - 1 ? (
                    <Crown className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  ) : idx === 0 ? (
                    <User className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                  ) : (
                    <Users className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                  )}
                  <span>{seg.tier}</span>
                </span>
                <span className="text-xs font-semibold text-ink tabular-nums">
                  {seg.customers} · {seg.revenueSharePct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <ChartContainer config={chartConfig} className="h-64">
          <AreaChart
            data={retentionData}
            margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
            onClick={(state) => {
              if (!onSelectMonth) return;
              const idx = state?.activeTooltipIndex;
              const numericIdx =
                typeof idx === 'number' ? idx : typeof idx === 'string' ? Number(idx) : NaN;
              const matched =
                (!Number.isNaN(numericIdx) && retentionData[numericIdx]) ||
                retentionData.find((d) => d.label === state?.activeLabel);
              if (matched) {
                onSelectMonth(selectedMonth === matched.monthKey ? undefined : matched.monthKey);
              }
            }}
            style={onSelectMonth ? { cursor: 'pointer' } : undefined}
          >
            <defs>
              <linearGradient id="retentionReturningFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-returningCustomers)" stopOpacity={0.28} />
                <stop offset="95%" stopColor="var(--color-returningCustomers)" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="retentionNewFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-newCustomers)" stopOpacity={0.24} />
                <stop offset="95%" stopColor="var(--color-newCustomers)" stopOpacity={0.01} />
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
              allowDecimals={false}
              tick={{ fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={36}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  valueFormatter={(val) => `${Number(val).toLocaleString('vi-VN')} khách`}
                  renderFooter={(payload) => {
                    const pt = payload[0]?.payload as CustomerRetentionPoint | undefined;
                    if (!pt) return null;
                    return (
                      <div className="flex items-center justify-between gap-4 tabular-nums">
                        <span>Tổng: {pt.uniqueCustomers} khách</span>
                        <span className="font-semibold text-emerald-700">
                          Quay lại: {pt.repeatRatePct}%
                        </span>
                      </div>
                    );
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            {selectedPoint && (
              <ReferenceLine
                x={selectedPoint.label}
                stroke="#3730A3"
                strokeDasharray="3 3"
                strokeWidth={1.75}
              />
            )}
            <Area
              type="monotone"
              dataKey="returningCustomers"
              stroke="var(--color-returningCustomers)"
              strokeWidth={2.25}
              fill="url(#retentionReturningFill)"
              dot={{
                r: 3.5,
                fill: 'var(--color-returningCustomers)',
                stroke: '#FFFFFF',
                strokeWidth: 1.5,
              }}
              activeDot={{
                r: 5.5,
                fill: 'var(--color-returningCustomers)',
                stroke: '#FFFFFF',
                strokeWidth: 2,
              }}
              isAnimationActive={!reducedMotion}
            />
            <Area
              type="monotone"
              dataKey="newCustomers"
              stroke="var(--color-newCustomers)"
              strokeWidth={2.25}
              fill="url(#retentionNewFill)"
              dot={{
                r: 3.5,
                fill: 'var(--color-newCustomers)',
                stroke: '#FFFFFF',
                strokeWidth: 1.5,
              }}
              activeDot={{
                r: 5.5,
                fill: 'var(--color-newCustomers)',
                stroke: '#FFFFFF',
                strokeWidth: 2,
              }}
              isAnimationActive={!reducedMotion}
            />
          </AreaChart>
        </ChartContainer>
      )}
    </ChartCard>
  );
}
