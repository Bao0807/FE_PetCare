import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@common/components';
import type { MonthlyRevenuePoint } from '@common/types';
import { formatCurrency } from '@common/utils';

interface RevenueTrendChartProps {
  data: MonthlyRevenuePoint[];
  selectedMonth?: string;
  onSelectMonth: (monthKey?: string) => void;
}

function formatMillion(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}tr`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(val);
}

export function RevenueTrendChart({
  data,
  selectedMonth,
  onSelectMonth,
}: RevenueTrendChartProps) {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-ink">
            Xu hướng Doanh thu &amp; Số lượng Đơn hàng
          </h2>
          <p className="text-xs text-ink-muted">
            Bấm trực tiếp vào cột tháng để lọc chéo (Cross-filter) toàn bộ Dashboard.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-ink" /> Doanh thu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" /> Số đơn
          </span>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            onClick={(state) => {
              const payload = (state as { activePayload?: Array<{ payload: MonthlyRevenuePoint }> } | null)
                ?.activePayload?.[0]?.payload;
              if (!payload) return;
              onSelectMonth(selectedMonth === payload.monthKey ? undefined : payload.monthKey);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#52525B', fontSize: 12 }} axisLine={{ stroke: '#E5E7EB' }} tickLine={false} />
            <YAxis
              yAxisId="rev"
              tickFormatter={formatMillion}
              tick={{ fill: '#52525B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <YAxis
              yAxisId="ord"
              orientation="right"
              tick={{ fill: '#52525B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={36}
            />
            <Tooltip
              cursor={{ fill: '#F7F7F8' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E5E7EB',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#111111',
                boxShadow: '0 8px 24px -6px rgba(0,0,0,0.12)',
              }}
              formatter={(value, name) => {
                const num = Number(value ?? 0);
                if (name === 'revenue') return [formatCurrency(num), 'Doanh thu'];
                if (name === 'orders') return [`${num} đơn`, 'Số đơn hợp lệ'];
                return [String(num), String(name)];
              }}
            />
            <Bar yAxisId="rev" dataKey="revenue" radius={[6, 6, 0, 0]} maxBarSize={42} className="cursor-pointer">
              {data.map((entry) => {
                const isSelected = selectedMonth === entry.monthKey;
                const fill = selectedMonth
                  ? isSelected
                    ? '#1A73E8'
                    : '#D4D4D8'
                  : '#111111';
                return <Cell key={entry.monthKey} fill={fill} />;
              })}
            </Bar>
            <Line
              yAxisId="ord"
              type="monotone"
              dataKey="orders"
              stroke="#1A73E8"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#1A73E8', strokeWidth: 2, stroke: '#FFFFFF' }}
              activeDot={{ r: 6 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
