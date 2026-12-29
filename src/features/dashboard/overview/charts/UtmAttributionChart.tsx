import { Share2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import type { UtmAttributionItem } from '@common/types';
import { formatCurrency } from '@common/utils';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  UTM_CHANNEL_COLORS,
  type ChartConfig,
} from '../../components/ui';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

interface UtmAttributionChartProps {
  data: UtmAttributionItem[];
  selectedUtm: string;
  onSelectUtm: (utmSource: string) => void;
}

const chartConfig = {
  revenue: {
    label: 'Doanh thu',
    color: '#4F46E5',
  },
} satisfies ChartConfig;

export function UtmAttributionChart({
  data,
  selectedUtm,
  onSelectUtm,
}: UtmAttributionChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const sorted = [...data].sort((a, b) => b.revenue - a.revenue);

  const tableData = {
    caption: 'Hiệu quả chuyển đổi và doanh thu theo kênh UTM',
    headers: ['Kênh UTM', 'Lượt truy cập', 'Đơn hàng', 'Tỷ lệ chuyển đổi', 'Doanh thu'],
    rows: sorted.map((item) => [
      item.label,
      item.visits.toLocaleString('vi-VN'),
      item.orders.toLocaleString('vi-VN'),
      `${item.conversionRate}%`,
      formatCurrency(item.revenue),
    ]),
  };

  return (
    <ChartCard
      title="Hiệu quả Kênh UTM & Giới thiệu"
      icon={<Share2 className="h-4 w-4 text-violet-700" />}
      infoTooltip="So sánh doanh thu, số đơn và tỷ lệ chuyển đổi (CR%) giữa các nguồn truy cập UTM và Affiliate CTV."
      tableData={tableData}
    >
      {sorted.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu UTM"
          description="Thử đặt lại bộ lọc để xem hiệu quả tất cả nguồn truy cập."
        />
      ) : (
        <div className="space-y-3">
          <ChartContainer config={chartConfig} className="h-72">
            <BarChart
              data={sorted}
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
                tickFormatter={(v: number) =>
                  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`
                }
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
                    valueFormatter={(val) => formatCurrency(Number(val))}
                    renderFooter={(payload) => {
                      const item = payload[0]?.payload as UtmAttributionItem | undefined;
                      if (!item) return null;
                      return (
                        <div className="flex items-center justify-between gap-4 tabular-nums">
                          <span>
                            {item.orders} / {item.visits} phiên
                          </span>
                          <span className="font-semibold text-primary">CR {item.conversionRate}%</span>
                        </div>
                      );
                    }}
                  />
                }
              />
              <Bar dataKey="revenue" radius={[0, 4, 4, 0]} barSize={22} isAnimationActive={!reducedMotion}>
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

          <div
            role="group"
            aria-label="Chọn nhanh kênh UTM lọc chéo"
            className="flex flex-wrap items-center gap-1.5 border-t border-surface-border pt-2.5"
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
                  {item.label} ({item.conversionRate}%)
                </button>
              );
            })}
          </div>
        </div>
      )}
    </ChartCard>
  );
}
