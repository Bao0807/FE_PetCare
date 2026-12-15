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
import type { ClvSegmentItem } from '@common/types';
import { formatCurrency } from '@common/utils';

interface ClvSegmentChartProps {
  data: ClvSegmentItem[];
  avgClv: number;
}

const TIER_COLORS = ['#D4D4D8', '#71717A', '#1A73E8', '#111111'];

export function ClvSegmentChart({ data, avgClv }: ClvSegmentChartProps) {
  return (
    <Card className="space-y-4 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-ink">
            Giá trị Vòng đời Khách hàng (CLV)
          </h2>
          <p className="text-xs text-ink-muted">
            Phân tích mức chi tiêu trọn đời theo tần suất quay lại đặt lịch &amp; mua phụ kiện.
          </p>
        </div>
        <span className="rounded-md bg-ink px-2.5 py-0.5 text-xs font-semibold text-white">
          CLV TB: {formatCurrency(avgClv)}
        </span>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
            <XAxis
              dataKey="tier"
              interval={0}
              tickFormatter={(v: string) => v.replace(' đơn', '')}
              tick={{ fill: '#52525B', fontSize: 11 }}
              axisLine={{ stroke: '#E5E7EB' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => `${(Number(v) / 1_000_000).toFixed(1)}tr`}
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
              formatter={(value) => [formatCurrency(Number(value ?? 0)), 'CLV trung bình']}
            />
            <Bar dataKey="avgClv" radius={[6, 6, 0, 0]} maxBarSize={50}>
              {data.map((entry, idx) => (
                <Cell key={entry.tier} fill={TIER_COLORS[idx % TIER_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-surface-border pt-3 text-xs">
        {data.map((seg) => (
          <div key={seg.tier} className="rounded-xl bg-surface-subtle p-2.5 space-y-0.5">
            <div className="font-semibold text-ink">{seg.tier}</div>
            <div className="text-ink-muted">{seg.customers} khách · {seg.revenueSharePct}% doanh thu</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
