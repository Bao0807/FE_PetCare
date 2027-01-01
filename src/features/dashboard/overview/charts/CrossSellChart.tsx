'use client';

import { useState } from 'react';
import { Link } from '@lib/router-compat';
import { ArrowUpRight, Layers } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import type {
  AnalyticsFilter,
  AnalyticsOrderSegment,
  CrossSellBreakdownItem,
} from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  type ChartConfig,
} from '../../components/ui';
import { buildOrdersDrilldownUrl } from '../../utils/drilldown';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

interface CrossSellChartProps {
  data: CrossSellBreakdownItem[];
  selectedSegment?: AnalyticsOrderSegment;
  filter?: AnalyticsFilter;
  isAdmin?: boolean;
  onSelectSegment?: (segment: AnalyticsOrderSegment) => void;
}

const chartConfig = {
  avgOrderValue: {
    label: 'AOV trung bình',
    color: '#059669',
  },
  revenue: {
    label: 'Doanh thu',
    color: '#059669',
  },
} satisfies ChartConfig;

export function CrossSellChart({
  data,
  selectedSegment = 'ALL',
  filter,
  isAdmin = false,
  onSelectSegment,
}: CrossSellChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [metric, setMetric] = useState<'avgOrderValue' | 'revenue'>('avgOrderValue');

  const totalOrders = Math.max(
    1,
    data.reduce((s, d) => s + d.orders, 0)
  );
  const overallRev = data.reduce((s, d) => s + d.revenue, 0);
  const overallAov = Math.round(overallRev / totalOrders);
  const activeItem =
    selectedSegment !== 'ALL' ? data.find((d) => d.segment === selectedSegment) : undefined;

  const tableData = {
    caption: 'So sánh giá trị đơn hàng theo hành vi bán chéo O2O',
    headers: ['Phân khúc đơn', 'Số đơn', 'Tỷ trọng', 'AOV trung bình', 'Doanh thu'],
    rows: data.map((d) => [
      d.label,
      d.orders.toLocaleString('vi-VN'),
      `${d.sharePct}%`,
      formatCurrency(d.avgOrderValue),
      formatCurrency(d.revenue),
    ]),
  };

  const controls = (
    <div
      role="group"
      aria-label="Chọn chỉ số so sánh bán chéo"
      className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
    >
      <button
        type="button"
        aria-pressed={metric === 'avgOrderValue'}
        onClick={() => setMetric('avgOrderValue')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          metric === 'avgOrderValue'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        AOV
      </button>
      <button
        type="button"
        aria-pressed={metric === 'revenue'}
        onClick={() => setMetric('revenue')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          metric === 'revenue'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Doanh thu
      </button>
    </div>
  );

  return (
    <ChartCard
      title="Hiệu quả Bán chéo O2O (Cross-Sell)"
      icon={<Layers className="h-4 w-4 text-emerald-700" />}
      infoTooltip="So sánh tất cả loại đơn theo kỳ, chi nhánh, danh mục và kênh đang chọn. Bấm một loại đơn để lọc báo cáo."
      controls={controls}
      tableData={tableData}
    >
      {data.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu bán chéo"
          description="Thử mở rộng phạm vi thời gian để xem phân tích đơn kết hợp."
        />
      ) : (
        <div className="space-y-3">
          <ChartContainer config={chartConfig} className="h-64">
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
              onClick={(state) => {
                if (!onSelectSegment) return;
                const idx = state?.activeTooltipIndex;
                const numericIdx =
                  typeof idx === 'number' ? idx : typeof idx === 'string' ? Number(idx) : NaN;
                const matched =
                  (!Number.isNaN(numericIdx) && data[numericIdx]) ||
                  data.find((d) => d.label === state?.activeLabel);
                if (matched) {
                  onSelectSegment(selectedSegment === matched.segment ? 'ALL' : matched.segment);
                }
              }}
              style={onSelectSegment ? { cursor: 'pointer' } : undefined}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="label"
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
                      const item = payload[0]?.payload as CrossSellBreakdownItem | undefined;
                      if (!item) return null;
                      const vsOverallPct =
                        overallAov > 0
                          ? Number((((item.avgOrderValue - overallAov) / overallAov) * 100).toFixed(1))
                          : 0;
                      const revShare =
                        overallRev > 0 ? Number(((item.revenue / overallRev) * 100).toFixed(1)) : 0;
                      return (
                        <div className="space-y-0.5 text-[11px] tabular-nums">
                          <div className="flex items-center justify-between gap-4">
                            <span>
                              {item.orders} đơn ({item.sharePct}% số đơn)
                            </span>
                            <span>{revShare}% DT</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-ink-muted">
                            <span>
                              {metric === 'avgOrderValue'
                                ? `Tổng DT: ${formatCurrency(item.revenue)}`
                                : `AOV: ${formatCurrency(item.avgOrderValue)}`}
                            </span>
                            {overallAov > 0 && (
                              <span className={vsOverallPct >= 0 ? 'font-semibold text-emerald-700' : 'text-ink-muted'}>
                                vs TB: {vsOverallPct >= 0 ? '+' : ''}
                                {vsOverallPct}%
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    }}
                  />
                }
              />
              <Bar
                dataKey={metric}
                radius={[4, 4, 0, 0]}
                maxBarSize={56}
                isAnimationActive={!reducedMotion}
              >
                {data.map((entry) => {
                  const active = selectedSegment === entry.segment;
                  const dimmed = selectedSegment !== 'ALL' && !active;
                  return (
                    <Cell
                      key={entry.segment}
                      fill={
                        entry.segment === 'CROSS_SELL'
                          ? '#059669'
                          : entry.segment === 'BOOKING_ONLY'
                            ? '#7C3AED'
                            : '#D97706'
                      }
                      fillOpacity={dimmed ? 0.25 : 0.92}
                      stroke={active ? '#111111' : undefined}
                      strokeWidth={active ? 1.5 : 0}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ChartContainer>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-2.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-ink-muted mr-0.5">Lọc loại đơn:</span>
              {data.map((item) => {
                const active = selectedSegment === item.segment;
                return (
                  <button
                    key={item.segment}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectSegment?.(active ? 'ALL' : item.segment)}
                    className={
                      active
                        ? 'rounded-md bg-primary px-2 py-0.5 font-semibold text-white cursor-pointer'
                        : 'rounded-md border border-surface-border bg-white px-2 py-0.5 font-medium text-ink-muted hover:border-surface-strong hover:text-ink cursor-pointer'
                    }
                  >
                    {item.segment === 'CROSS_SELL'
                      ? 'Cross-sell'
                      : item.segment === 'BOOKING_ONLY'
                        ? 'Chỉ Dịch vụ'
                        : 'Chỉ Sản phẩm'}{' '}
                    ({item.sharePct}%)
                  </button>
                );
              })}
            </div>

            {isAdmin && filter && activeItem && (
              <Link
                to={buildOrdersDrilldownUrl(filter, { revenueOnly: true, segment: activeItem.segment })}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <span>Xem {activeItem.orders} đơn</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      )}
    </ChartCard>
  );
}
