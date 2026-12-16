import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@common/components';
import type { CrossSellBreakdownItem } from '@common/types';
import { formatCurrency } from '@common/utils';

interface CrossSellChartProps {
  data: CrossSellBreakdownItem[];
  aovLiftPct: number;
}

const SEGMENT_COLORS: Record<CrossSellBreakdownItem['segment'], string> = {
  CROSS_SELL: '#047857',
  BOOKING_ONLY: '#1A73E8',
  PRODUCT_ONLY: '#111111',
};

export function CrossSellChart({ data, aovLiftPct }: CrossSellChartProps) {
  return (
    <Card className="space-y-4 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-ink">
            Phân tích Cross-sell (Dịch vụ + Phụ kiện)
          </h2>
          <p className="text-xs text-ink-muted">
            So sánh giá trị đơn trung bình (AOV) giữa khách đặt kèm phụ kiện và mua lẻ.
          </p>
        </div>
        {aovLiftPct > 0 && (
          <span className="rounded-md bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white">
            AOV +{aovLiftPct}%
          </span>
        )}
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
            <XAxis
              dataKey="label"
              interval={0}
              tickFormatter={(v: string) =>
                v.includes('Cross-sell') ? 'Cross-sell' : v.includes('dịch vụ') ? 'Chỉ dịch vụ' : 'Chỉ sản phẩm'
              }
              tick={{ fill: '#52525B', fontSize: 11 }}
              axisLine={{ stroke: '#E5E7EB' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
              tick={{ fill: '#52525B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={46}
            />
            <Tooltip
              cursor={{ fill: '#F7F7F8' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E5E7EB',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#111111',
              }}
              formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Giá trị đơn TB (AOV)']}
            />
            <Bar dataKey="avgOrderValue" radius={[6, 6, 0, 0]} maxBarSize={54}>
              {data.map((entry) => (
                <Cell key={entry.segment} fill={SEGMENT_COLORS[entry.segment]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-surface-border pt-3 text-xs">
        {data.map((item) => (
          <div key={item.segment} className="rounded-xl bg-surface-subtle p-2.5 space-y-0.5">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ background: SEGMENT_COLORS[item.segment] }} />
              <span className="truncate">{item.sharePct}% đơn</span>
            </div>
            <div className="text-ink-muted">{item.orders} đơn · {formatCurrency(item.avgOrderValue)}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
