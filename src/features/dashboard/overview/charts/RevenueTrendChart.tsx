import { useMemo, useState } from 'react';
import { SlidersHorizontal, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';
import type { MonthlyRevenuePoint } from '@common/types';
import { formatCurrency } from '@common/utils';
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

const STORAGE_TARGET_KEY = 'petcare_dashboard_monthly_target_vnd';

interface RevenueTrendChartProps {
  data: MonthlyRevenuePoint[];
  selectedMonth?: string;
  onSelectMonth: (monthKey?: string) => void;
}

const chartConfig = {
  revenue: {
    label: 'Doanh thu',
    color: '#0EA5E9',
  },
  orders: {
    label: 'Số đơn',
    color: '#10B981',
  },
} satisfies ChartConfig;

function readStoredTarget(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_TARGET_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return String(value);
}

export function RevenueTrendChart({
  data,
  selectedMonth,
  onSelectMonth,
}: RevenueTrendChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [customTarget, setCustomTarget] = useState<number | null>(() => readStoredTarget());
  const [editingTarget, setEditingTarget] = useState(false);
  const [draftMillions, setDraftMillions] = useState('');

  const selectedPoint = selectedMonth ? data.find((d) => d.monthKey === selectedMonth) : undefined;

  const autoTarget = useMemo(() => {
    const nonZero = data.filter((m) => m.revenue > 0);
    if (nonZero.length === 0) return 10_000_000;
    const avg = nonZero.reduce((s, m) => s + m.revenue, 0) / nonZero.length;
    const step = avg >= 20_000_000 ? 5_000_000 : 1_000_000;
    return Math.max(2_000_000, Math.ceil((avg * 1.15) / step) * step);
  }, [data]);

  const effectiveTarget = customTarget ?? autoTarget;
  const scopedRows = selectedPoint ? [selectedPoint] : data;
  const totalReality = scopedRows.reduce((s, r) => s + r.revenue, 0);
  const totalTarget = scopedRows.length * effectiveTarget;
  const attainmentPct =
    totalTarget > 0 ? Number(((totalReality / totalTarget) * 100).toFixed(1)) : 0;

  const openEditor = () => {
    setDraftMillions(String(Math.round((effectiveTarget / 1_000_000) * 10) / 10));
    setEditingTarget((prev) => !prev);
  };

  const handleSaveTarget = () => {
    const parsedMillions = Number(draftMillions.replace(',', '.'));
    if (!Number.isFinite(parsedMillions) || parsedMillions <= 0) return;
    const vnd = Math.round(parsedMillions * 1_000_000);
    setCustomTarget(vnd);
    try {
      localStorage.setItem(STORAGE_TARGET_KEY, String(vnd));
    } catch {
      // ignore storage errors
    }
    setEditingTarget(false);
  };

  const handleResetAuto = () => {
    setCustomTarget(null);
    try {
      localStorage.removeItem(STORAGE_TARGET_KEY);
    } catch {
      // ignore storage errors
    }
    setEditingTarget(false);
  };

  const controls = (
    <button
      type="button"
      onClick={openEditor}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-surface-border bg-white px-2.5 text-xs font-medium text-ink-body hover:border-surface-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer tabular-nums"
    >
      <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
      <span>Mục tiêu: {formatCompactVnd(effectiveTarget)}/thg</span>
    </button>
  );

  const tableData = {
    caption: 'Xu hướng doanh thu, số đơn và mức đạt mục tiêu theo tháng',
    headers: ['Tháng', 'Doanh thu', 'Mục tiêu', 'Đạt KPI', 'Số đơn', 'AOV'],
    rows: scopedRows.map((d) => [
      d.label,
      formatCurrency(d.revenue),
      formatCurrency(effectiveTarget),
      `${effectiveTarget > 0 ? Number(((d.revenue / effectiveTarget) * 100).toFixed(1)) : 0}%`,
      d.orders.toLocaleString('vi-VN'),
      formatCurrency(d.avgOrderValue),
    ]),
  };

  return (
    <ChartCard
      title="Xu hướng & Mục tiêu Doanh thu"
      icon={<TrendingUp className="h-4 w-4 text-indigo-600" />}
      infoTooltip="Theo dõi xu hướng doanh thu, số lượng đơn hàng theo tháng và đối chiếu trực tiếp với đường mục tiêu KPI (có thể bấm chỉnh mức mục tiêu ở góc phải)."
      controls={controls}
      tableData={tableData}
    >
      {data.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu doanh thu"
          description="Thử mở rộng khoảng thời gian hoặc đặt lại bộ lọc chi nhánh."
        />
      ) : (
        <div className="space-y-3">
          {editingTarget && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-border bg-surface-subtle/60 px-3 py-2 text-xs">
              <label htmlFor="trend-target-millions" className="font-medium text-ink-body">
                Mục tiêu tháng (triệu đ):
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="trend-target-millions"
                  type="number"
                  min={1}
                  step={0.5}
                  value={draftMillions}
                  onChange={(e) => setDraftMillions(e.target.value)}
                  className="h-7 w-24 rounded-md border border-surface-border bg-white px-2 text-xs font-semibold text-ink tabular-nums focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveTarget}
                  className="h-7 rounded-md bg-ink px-2.5 text-xs font-medium text-white hover:bg-ink/90 cursor-pointer"
                >
                  Lưu
                </button>
                {customTarget !== null && (
                  <button
                    type="button"
                    onClick={handleResetAuto}
                    className="h-7 rounded-md border border-surface-border bg-white px-2 text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Tự động
                  </button>
                )}
              </div>
            </div>
          )}

          <ChartContainer config={chartConfig} className="h-64">
            <AreaChart
              data={data}
              margin={{ top: 14, right: 12, left: 0, bottom: 0 }}
              onClick={(state) => {
                const idx = state?.activeTooltipIndex;
                const numericIdx =
                  typeof idx === 'number' ? idx : typeof idx === 'string' ? Number(idx) : NaN;
                const matched =
                  (!Number.isNaN(numericIdx) && data[numericIdx]) ||
                  data.find((item) => item.label === state?.activeLabel);
                if (matched) {
                  onSelectMonth(
                    selectedMonth === matched.monthKey ? undefined : matched.monthKey
                  );
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <defs>
                <linearGradient id="trendRevenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="trendOrdersFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-orders)" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="var(--color-orders)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12 }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                domain={[
                  0,
                  (dataMax: number) => Math.max(dataMax, Math.round(effectiveTarget * 1.08)),
                ]}
                tickFormatter={formatCompactVnd}
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                allowDecimals={false}
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={36}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    valueFormatter={(val, _name, item) =>
                      item.dataKey === 'revenue'
                        ? formatCurrency(Number(val))
                        : `${Number(val).toLocaleString('vi-VN')} đơn`
                    }
                    renderFooter={(payload) => {
                      const pt = payload[0]?.payload as MonthlyRevenuePoint | undefined;
                      if (!pt) return null;
                      const pctTarget =
                        effectiveTarget > 0
                          ? Number(((pt.revenue / effectiveTarget) * 100).toFixed(1))
                          : 0;
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-3 tabular-nums">
                          <span>Đạt {pctTarget}% mục tiêu</span>
                          <span>AOV: {formatCurrency(pt.avgOrderValue)}</span>
                        </div>
                      );
                    }}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <ReferenceLine
                yAxisId="left"
                y={effectiveTarget}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                strokeWidth={1.75}
                label={{
                  value: `Mục tiêu ${formatCompactVnd(effectiveTarget)}`,
                  position: 'insideTopRight',
                  fill: '#B45309',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
              {selectedPoint && (
                <ReferenceLine
                  yAxisId="left"
                  x={selectedPoint.label}
                  stroke="#3730A3"
                  strokeDasharray="3 3"
                  strokeWidth={1.75}
                />
              )}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                stroke="var(--color-revenue)"
                strokeWidth={2.5}
                fill="url(#trendRevenueFill)"
                dot={{ r: 3.5, fill: 'var(--color-revenue)', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                activeDot={{
                  r: 5.5,
                  fill: 'var(--color-revenue)',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={!reducedMotion}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="orders"
                stroke="var(--color-orders)"
                strokeWidth={2.25}
                fill="url(#trendOrdersFill)"
                dot={{ r: 3.5, fill: 'var(--color-orders)', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                activeDot={{
                  r: 5.5,
                  fill: 'var(--color-orders)',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={!reducedMotion}
              />
            </AreaChart>
          </ChartContainer>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-2.5">
            <div
              role="group"
              aria-label="Chọn nhanh tháng lọc chéo"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-1 text-[11px] font-medium text-ink-muted">Lọc tháng:</span>
              {data.map((entry) => {
                const active = selectedMonth === entry.monthKey;
                return (
                  <button
                    key={entry.monthKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectMonth(active ? undefined : entry.monthKey)}
                    className={
                      active
                        ? 'rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer'
                        : 'rounded-md border border-surface-border bg-white px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:border-surface-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer'
                    }
                  >
                    {entry.label}
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-medium text-ink-muted tabular-nums">
              Đạt KPI: <strong className="text-ink">{attainmentPct}%</strong> (
              {formatCurrency(totalReality)})
            </span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}
