'use client';

import { useState } from 'react';
import { Link } from '@lib/router-compat';
import { ArrowUpRight, Share2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import type { AnalyticsFilter, UtmAttributionItem } from '@common/types';
import { formatCurrency } from '@common/utils';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  UTM_CHANNEL_COLORS,
  type ChartConfig,
} from '../../components/ui';
import { buildOrdersDrilldownUrl } from '../../utils/drilldown';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

interface UtmAttributionChartProps {
  data: UtmAttributionItem[];
  selectedUtm: string;
  filter?: AnalyticsFilter;
  isAdmin?: boolean;
  onSelectUtm: (utmSource: string) => void;
}

const chartConfig = {
  revenue: {
    label: 'Doanh thu',
    color: '#4F46E5',
  },
  orders: {
    label: 'Số đơn',
    color: '#4F46E5',
  },
  conversionRate: {
    label: 'Tỷ lệ chuyển đổi',
    color: '#4F46E5',
  },
} satisfies ChartConfig;

type Metric = keyof typeof chartConfig;

function formatRate(item: UtmAttributionItem) {
  return item.visits ? `${item.conversionRate}%` : '—';
}

export function UtmAttributionChart({
  data,
  selectedUtm,
  filter,
  isAdmin = false,
  onSelectUtm,
}: UtmAttributionChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [metric, setMetric] = useState<Metric>('revenue');
  const sorted = [...data].sort((a, b) => {
    if (metric === 'conversionRate' && Boolean(a.visits) !== Boolean(b.visits)) {
      return a.visits ? -1 : 1;
    }
    return b[metric] - a[metric] || b.visits - a.visits || a.label.localeCompare(b.label, 'vi');
  });
  const plotData = sorted.map((item) => ({
    ...item,
    metricValue: metric === 'conversionRate' && !item.visits ? null : item[metric],
  }));
  const metricChartConfig = { metricValue: chartConfig[metric] };
  const totalRevenue = Math.max(
    1,
    sorted.reduce((s, d) => s + d.revenue, 0)
  );
  const activeChannel =
    selectedUtm !== 'ALL' ? sorted.find((u) => u.utmSource === selectedUtm) : undefined;

  const tableData = {
    caption: 'Hiệu quả chuyển đổi và doanh thu theo kênh UTM',
    headers: ['Kênh UTM', 'Số phiên', 'Phiên mua hàng', 'Đơn hàng', 'Tỷ lệ chuyển đổi', 'Doanh thu'],
    rows: sorted.map((item) => [
      item.label,
      item.visits.toLocaleString('vi-VN'),
      item.convertedSessions?.toLocaleString('vi-VN') ?? '—',
      item.orders.toLocaleString('vi-VN'),
      formatRate(item),
      formatCurrency(item.revenue),
    ]),
  };

  return (
    <ChartCard
      title="Hiệu quả Kênh UTM & Giới thiệu"
      icon={<Share2 className="h-4 w-4 text-violet-700" />}
      infoTooltip="So sánh tất cả kênh theo kỳ, chi nhánh, danh mục và loại đơn đang chọn. CR là tỷ lệ phiên có đơn ghi nhận doanh thu. Dấu — biểu thị kênh chưa có phiên."
      tableData={tableData}
      controls={
        <select
          aria-label="Chỉ số kênh UTM"
          value={metric}
          onChange={(event) => setMetric(event.target.value as Metric)}
          className="h-8 rounded-lg border border-surface-border bg-white px-2 text-xs font-semibold text-ink"
        >
          <option value="revenue">Doanh thu</option>
          <option value="orders">Số đơn</option>
          <option value="conversionRate">Tỷ lệ chuyển đổi</option>
        </select>
      }
    >
      {sorted.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu UTM"
          description="Thử đặt lại bộ lọc để xem hiệu quả tất cả nguồn truy cập."
        />
      ) : (
        <div className="space-y-3">
          <ChartContainer config={metricChartConfig} className="h-72">
            <BarChart
              data={plotData}
              layout="vertical"
              margin={{ top: 4, right: 18, left: 10, bottom: 4 }}
              onClick={(state) => {
                const idx = state?.activeTooltipIndex;
                const numericIdx =
                  typeof idx === 'number' ? idx : typeof idx === 'string' ? Number(idx) : NaN;
                const matched =
                  (!Number.isNaN(numericIdx) && sorted[numericIdx]) ||
                  sorted.find((item) => item.label === state?.activeLabel);
                if (matched) {
                  onSelectUtm(selectedUtm === matched.utmSource ? 'ALL' : matched.utmSource);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={metric !== 'orders'}
                tickFormatter={(v: number) => {
                  if (metric === 'conversionRate') return `${v}%`;
                  if (metric === 'orders' || v < 1000) return v.toLocaleString('vi-VN');
                  return v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`;
                }}
                tick={{ fontSize: 11 }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={118}
                tick={{ fill: '#27272A', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    valueFormatter={(val) => {
                      if (metric === 'conversionRate') return `${val}%`;
                      return metric === 'orders' ? `${Number(val).toLocaleString('vi-VN')} đơn` : formatCurrency(Number(val));
                    }}
                    renderFooter={(payload) => {
                      const item = payload[0]?.payload as UtmAttributionItem | undefined;
                      if (!item) return null;
                      const aov = item.orders > 0 ? Math.round(item.revenue / item.orders) : 0;
                      const revShare = Number(((item.revenue / totalRevenue) * 100).toFixed(1));
                      return (
                        <div className="space-y-0.5 text-[11px] tabular-nums">
                          <div className="flex items-center justify-between gap-4">
                            <span>
                              {item.convertedSessions ?? '—'} / {item.visits} phiên mua hàng
                            </span>
                            <span className="font-semibold text-primary">CR {formatRate(item)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-ink-muted">
                            <span>{item.orders} đơn · AOV {formatCurrency(aov)}</span>
                            <span>{formatCurrency(item.revenue)} · {revShare}%</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                }
              />
              <Bar dataKey="metricValue" radius={[0, 4, 4, 0]} barSize={22} isAnimationActive={!reducedMotion}>
                {sorted.map((entry) => {
                  const active = selectedUtm === entry.utmSource;
                  const dimmed = selectedUtm !== 'ALL' && !active;
                  const barColor = UTM_CHANNEL_COLORS[entry.utmSource]?.hex ?? '#475569';
                  return (
                    <Cell key={entry.utmSource} fill={barColor} fillOpacity={dimmed ? 0.25 : 0.92} />
                  );
                })}
              </Bar>
            </BarChart>
          </ChartContainer>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-2.5">
            <div
              role="group"
              aria-label="Chọn nhanh kênh UTM lọc chéo"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-1 text-[11px] font-medium text-ink-muted">Lọc kênh:</span>
              {sorted.map((item) => {
                const active = selectedUtm === item.utmSource;
                return (
                  <button
                    key={item.utmSource}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectUtm(active ? 'ALL' : item.utmSource)}
                    className={
                      active
                        ? 'rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer'
                        : 'rounded-md border border-surface-border bg-white px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:border-surface-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer'
                    }
                  >
                    {item.label} ({formatRate(item)})
                  </button>
                );
              })}
            </div>

            {isAdmin && filter && activeChannel && (
              <Link
                to={buildOrdersDrilldownUrl(filter, { revenueOnly: true, utmSource: activeChannel.utmSource })}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <span>Xem {activeChannel.orders} đơn</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      )}
    </ChartCard>
  );
}
