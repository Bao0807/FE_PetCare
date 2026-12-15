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
import type { UtmAttributionItem } from '@common/types';
import { formatCurrency } from '@common/utils';

interface UtmAttributionChartProps {
  data: UtmAttributionItem[];
  selectedUtmSource: string;
  onSelectUtmSource: (utmSource: string) => void;
}

export function UtmAttributionChart({
  data,
  selectedUtmSource,
  onSelectUtmSource,
}: UtmAttributionChartProps) {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-ink">
            Hiệu quả Kênh Tiếp thị số (UTM &amp; Affiliate Attribution)
          </h2>
          <p className="text-xs text-ink-muted">
            Bấm vào từng thanh kênh để lọc chéo (Cross-filter) doanh thu, Heatmap và CLV theo nguồn traffic.
          </p>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
            onClick={(state) => {
              const payload = (state as { activePayload?: Array<{ payload: UtmAttributionItem }> } | null)
                ?.activePayload?.[0]?.payload;
              if (!payload) return;
              onSelectUtmSource(selectedUtmSource === payload.utmSource ? 'ALL' : payload.utmSource);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(v) => `${(Number(v) / 1_000_000).toFixed(0)}tr`}
              tick={{ fill: '#52525B', fontSize: 12 }}
              axisLine={{ stroke: '#E5E7EB' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              tick={{ fill: '#111111', fontSize: 12, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
              width={132}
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
              formatter={(value, _name, item) => {
                const row = item?.payload as UtmAttributionItem | undefined;
                return [
                  `${formatCurrency(Number(value ?? 0))} (${row?.orders ?? 0} đơn · CR ${row?.conversionRate ?? 0}%)`,
                  'Doanh thu kênh',
                ];
              }}
            />
            <Bar dataKey="revenue" radius={[0, 6, 6, 0]} maxBarSize={26} className="cursor-pointer">
              {data.map((entry) => {
                const isSelected = selectedUtmSource === entry.utmSource;
                const fill =
                  selectedUtmSource === 'ALL'
                    ? '#1A73E8'
                    : isSelected
                      ? '#1A73E8'
                      : '#D4D4D8';
                return <Cell key={entry.utmSource} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
