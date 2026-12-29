import { CheckCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import type { FulfillmentMonthPoint } from '@common/types';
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

interface FulfillmentSlaChartProps {
  data: FulfillmentMonthPoint[];
  hasDetailData: boolean;
  selectedMonth?: string;
  onSelectMonth: (monthKey?: string) => void;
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
  onSelectMonth,
}: FulfillmentSlaChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const scopedData = selectedMonth ? data.filter((m) => m.monthKey === selectedMonth) : data;

  const tableData = {
    caption: 'Tỷ lệ hoàn tất và xử lý đơn hàng theo tháng',
    headers: ['Tháng', 'Hoàn tất / Đã thu', 'Chờ / Đang xử lý', 'Hủy / Lỗi', 'Tỷ lệ đạt SLA'],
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
      infoTooltip="So sánh số đơn hoàn tất/đã thu tiền với đơn đang chờ xử lý và đơn hủy/thất bại để giám sát chất lượng vận hành."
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
              if (matched) {
                onSelectMonth(
                  selectedMonth === matched.monthKey ? undefined : matched.monthKey
                );
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
            <XAxis
              dataKey="label"
              tickFormatter={(v: string) => v.replace(/\/\d{2}$/, '')}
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
                    return pt ? (
                      <span className="font-semibold text-emerald-700 tabular-nums">
                        Tỷ lệ đạt SLA: {pt.slaPct}%
                      </span>
                    ) : null;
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
      )}
    </ChartCard>
  );
}
