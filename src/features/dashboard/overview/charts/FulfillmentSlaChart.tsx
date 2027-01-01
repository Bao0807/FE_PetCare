'use client';

import { Link } from '@lib/router-compat';
import { ArrowUpRight, CheckCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import type { AnalyticsFilter, FulfillmentMonthPoint } from '@common/types';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  type ChartConfig,
} from '../../components/ui';
import { buildOrdersDrilldownUrl } from '../../utils/drilldown';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

interface FulfillmentSlaChartProps {
  data: FulfillmentMonthPoint[];
  hasDetailData: boolean;
  selectedMonth?: string;
  filter?: AnalyticsFilter;
  isAdmin?: boolean;
  onSelectMonth?: (monthKey?: string) => void;
}

const chartConfig = {
  completedCount: {
    label: 'Hoàn tất',
    color: '#059669',
  },
  pendingCount: {
    label: 'Đang xử lý',
    color: '#D97706',
  },
  cancelledCount: {
    label: 'Hủy / Lỗi',
    color: '#E11D48',
  },
} satisfies ChartConfig;

export function FulfillmentSlaChart({
  data,
  hasDetailData,
  selectedMonth,
  filter,
  isAdmin = false,
  onSelectMonth,
}: FulfillmentSlaChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const scopedData = selectedMonth ? data.filter((m) => m.monthKey === selectedMonth) : data;

  const tableData = {
    caption: 'Tỷ lệ hoàn tất và xử lý đơn hàng theo kỳ lọc',
    headers: ['Mốc thời gian', 'Hoàn tất', 'Chờ / Đang xử lý', 'Hủy / Lỗi', 'Tỷ lệ đạt SLA'],
    rows: scopedData.map((m) => [
      m.label,
      m.completedCount,
      m.pendingCount,
      m.cancelledCount,
      `${m.slaPct}%`,
    ]),
  };

  return (
    <ChartCard
      title="Tỷ lệ Hoàn tất & Xử lý Đơn (Fulfillment)"
      icon={<CheckCheck className="h-4 w-4 text-emerald-700" />}
      infoTooltip="Chỉ đơn đã hoàn tất được tính vào tỷ lệ hoàn tất. Đơn đã thanh toán nhưng chưa hoàn tất vẫn thuộc nhóm chờ xử lý."
      tableData={hasDetailData ? tableData : undefined}
    >
      {!hasDetailData || data.length === 0 ? (
        <EmptyState
          title={hasDetailData ? 'Chưa có dữ liệu đơn hàng' : 'Cần quyền ADMIN để xem SLA đơn hàng'}
          description={
            hasDetailData
              ? 'Thử mở rộng phạm vi thời gian để xem lịch sử xử lý đơn.'
              : 'Chế độ chỉ xem BI hiển thị tổng quan; chi tiết tiến độ xử lý từng đơn dành cho Quản trị.'
          }
          className="py-8"
        />
      ) : (
        <div className="space-y-3">
          <ChartContainer config={chartConfig} className="h-64">
            <BarChart
              data={data}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              onClick={(state) => {
                const idx = state?.activeTooltipIndex;
                const numericIdx =
                  typeof idx === 'number' ? idx : typeof idx === 'string' ? Number(idx) : NaN;
                const matched =
                  (!Number.isNaN(numericIdx) && data[numericIdx]) ||
                  data.find((d) => d.label === state?.activeLabel);
                if (matched && onSelectMonth) {
                  onSelectMonth(
                    selectedMonth === matched.monthKey ? undefined : matched.monthKey
                  );
                }
              }}
              style={{ cursor: onSelectMonth ? 'pointer' : 'default' }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="label"
                minTickGap={16}
                tick={{ fontSize: 12 }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={34}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    valueFormatter={(val) => `${Number(val).toLocaleString('vi-VN')} đơn`}
                    renderFooter={(payload) => {
                      const pt = payload[0]?.payload as FulfillmentMonthPoint | undefined;
                      if (!pt) return null;
                      const cancelPct =
                        pt.total > 0 ? Number(((pt.cancelledCount / pt.total) * 100).toFixed(1)) : 0;
                      return (
                        <div className="space-y-0.5 text-[11px] tabular-nums">
                          <div className="flex items-center justify-between gap-3">
                            <span>Tổng: {pt.total} đơn</span>
                            <span className="font-semibold text-emerald-700">Đạt SLA: {pt.slaPct}%</span>
                          </div>
                          <p className="text-ink-muted">Tỷ lệ hủy/lỗi: {cancelPct}%</p>
                        </div>
                      );
                    }}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="completedCount"
                stackId="sla"
                fill="var(--color-completedCount)"
                maxBarSize={38}
                isAnimationActive={!reducedMotion}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.monthKey}
                    fill="var(--color-completedCount)"
                    fillOpacity={selectedMonth && entry.monthKey !== selectedMonth ? 0.28 : 1}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="pendingCount"
                stackId="sla"
                fill="var(--color-pendingCount)"
                maxBarSize={38}
                isAnimationActive={!reducedMotion}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.monthKey}
                    fill="var(--color-pendingCount)"
                    fillOpacity={selectedMonth && entry.monthKey !== selectedMonth ? 0.28 : 1}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="cancelledCount"
                stackId="sla"
                fill="var(--color-cancelledCount)"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
                isAnimationActive={!reducedMotion}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.monthKey}
                    fill="var(--color-cancelledCount)"
                    fillOpacity={selectedMonth && entry.monthKey !== selectedMonth ? 0.28 : 1}
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>

          {isAdmin && filter && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-2.5 text-[11px]">
              <span className="font-medium text-ink-muted">Tra cứu đơn:</span>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={buildOrdersDrilldownUrl(filter, { status: 'COMPLETED' })}
                  className="inline-flex items-center gap-1 rounded-md border border-surface-border bg-white px-2 py-0.5 font-medium text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50"
                >
                  Hoàn tất <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </Link>
                <Link
                  to={buildOrdersDrilldownUrl(filter, { status: 'PROCESSING' })}
                  className="inline-flex items-center gap-1 rounded-md border border-surface-border bg-white px-2 py-0.5 font-medium text-amber-700 hover:border-amber-300 hover:bg-amber-50"
                >
                  Đang xử lý <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </Link>
                <Link
                  to={buildOrdersDrilldownUrl(filter, { status: 'CANCELLED' })}
                  className="inline-flex items-center gap-1 rounded-md border border-surface-border bg-white px-2 py-0.5 font-medium text-rose-700 hover:border-rose-300 hover:bg-rose-50"
                >
                  Đơn hủy <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </ChartCard>
  );
}
