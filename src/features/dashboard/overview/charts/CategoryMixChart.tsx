import { PieChart as PieChartIcon } from 'lucide-react';
import { Cell, Pie, PieChart } from 'recharts';
import type { CategoryMixItem } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  type ChartConfig,
} from '../../components/ui';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

const CATEGORY_COLORS: Record<string, string> = {
  FOOD: '#059669',
  SPA: '#4F46E5',
  GROOMING: '#7C3AED',
  VET_CHECKUP: '#0284C7',
  VACCINATION: '#0D9488',
  HYGIENE: '#D97706',
  ACCESSORY: '#EA580C',
  HEALTH: '#E11D48',
  TOY: '#DB2777',
  HOTEL: '#475569',
};

const chartConfig = {
  FOOD: { label: 'Thức ăn dinh dưỡng', color: '#059669' },
  SPA: { label: 'Tắm & Thư giãn Spa', color: '#4F46E5' },
  GROOMING: { label: 'Cắt tỉa Tạo kiểu', color: '#7C3AED' },
  VET_CHECKUP: { label: 'Khám Thú y định kỳ', color: '#0284C7' },
  VACCINATION: { label: 'Tiêm phòng Vaccine', color: '#0D9488' },
  HYGIENE: { label: 'Vệ sinh & Chăm sóc', color: '#D97706' },
  ACCESSORY: { label: 'Phụ kiện', color: '#EA580C' },
  HEALTH: { label: 'Sức khỏe thú y', color: '#E11D48' },
  TOY: { label: 'Đồ chơi', color: '#DB2777' },
  HOTEL: { label: 'Khách sạn Thú cưng', color: '#475569' },
} satisfies ChartConfig;

interface CategoryMixChartProps {
  data: CategoryMixItem[];
  selectedCategory: string;
  hasDetailData: boolean;
  onSelectCategory: (categoryKey: string) => void;
}

export function CategoryMixChart({
  data,
  selectedCategory,
  hasDetailData,
  onSelectCategory,
}: CategoryMixChartProps) {
  const reducedMotion = usePrefersReducedMotion();

  const tableData = {
    caption: 'Cơ cấu doanh thu theo danh mục sản phẩm và dịch vụ',
    headers: ['Danh mục', 'Nhóm', 'Số lượng', 'Doanh thu', 'Tỷ trọng'],
    rows: data.map((item) => [
      item.label,
      item.kind === 'PRODUCT' ? 'Sản phẩm' : 'Dịch vụ',
      item.units.toLocaleString('vi-VN'),
      formatCurrency(item.revenue),
      `${item.sharePct}%`,
    ]),
  };

  return (
    <ChartCard
      title="Cơ cấu Doanh thu theo Danh mục"
      icon={<PieChartIcon className="h-4 w-4 text-emerald-700" />}
      infoTooltip="Tổng hợp tỷ trọng doanh thu giữa các nhóm sản phẩm bán lẻ và dịch vụ Spa/Thú y từ các đơn hợp lệ."
      tableData={tableData}
    >
      {!hasDetailData || data.length === 0 ? (
        <EmptyState
          title={hasDetailData ? 'Chưa có dữ liệu danh mục' : 'Cần quyền ADMIN để phân rã danh mục'}
          description={
            hasDetailData
              ? 'Thử mở rộng khoảng thời gian hoặc đặt lại bộ lọc.'
              : 'Chế độ chỉ xem BI dùng số liệu tổng hợp; chi tiết đơn theo danh mục hiển thị ở quyền Quản trị.'
          }
          className="py-8"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-5 sm:items-center">
          <div className="sm:col-span-2">
            <ChartContainer config={chartConfig} className="h-56">
              <PieChart>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      nameKey="categoryKey"
                      hideLabel
                      valueFormatter={(val) => formatCurrency(Number(val))}
                      renderFooter={(payload) => {
                        const item = payload[0]?.payload as CategoryMixItem | undefined;
                        return item ? (
                          <span className="tabular-nums">
                            {item.units} lượt/sp · Tỷ trọng {item.sharePct}%
                          </span>
                        ) : null;
                      }}
                    />
                  }
                />
                <Pie
                  data={data}
                  dataKey="revenue"
                  nameKey="categoryKey"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={82}
                  paddingAngle={2}
                  isAnimationActive={!reducedMotion}
                  onClick={(_sectorData, index) => {
                    const matched = data[index];
                    if (matched) {
                      onSelectCategory(
                        selectedCategory === matched.categoryKey ? 'ALL' : matched.categoryKey
                      );
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {data.map((entry) => {
                    const active = selectedCategory === entry.categoryKey;
                    const dimmed = selectedCategory !== 'ALL' && !active;
                    return (
                      <Cell
                        key={entry.categoryKey}
                        fill={CATEGORY_COLORS[entry.categoryKey] ?? '#64748B'}
                        fillOpacity={dimmed ? 0.28 : 0.92}
                        stroke={active ? '#111111' : '#FFFFFF'}
                        strokeWidth={active ? 2 : 1}
                      />
                    );
                  })}
                </Pie>
              </PieChart>
            </ChartContainer>
          </div>

          <ul className="space-y-1.5 sm:col-span-3">
            {data.map((item) => {
              const active = selectedCategory === item.categoryKey;
              const color = CATEGORY_COLORS[item.categoryKey] ?? '#64748B';
              return (
                <li key={item.categoryKey}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectCategory(active ? 'ALL' : item.categoryKey)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                      active
                        ? 'bg-primary/10 font-semibold text-ink'
                        : 'hover:bg-surface-subtle text-ink-body'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 font-medium text-ink tabular-nums">
                      {item.sharePct}% · {formatCurrency(item.revenue)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
