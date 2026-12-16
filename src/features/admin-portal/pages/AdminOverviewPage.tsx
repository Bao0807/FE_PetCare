import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  ExternalLink,
  Filter,
  Layers,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { Button, Card, SeoHead, Skeleton } from '@common/components';
import type { AnalyticsFilter, AnalyticsRange } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { ClvSegmentChart } from '../components/charts/ClvSegmentChart';
import { CrossSellChart } from '../components/charts/CrossSellChart';
import { OperationalSafetySection } from '../components/charts/OperationalSafetySection';
import { RevenueTrendChart } from '../components/charts/RevenueTrendChart';
import { TimeSlotHeatmap } from '../components/charts/TimeSlotHeatmap';
import { UtmAttributionChart } from '../components/charts/UtmAttributionChart';

const DASHBOARD_URL = import.meta.env.VITE_DASHBOARD_URL || '';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '30d', label: '30 ngày' },
  { value: '90d', label: '3 tháng' },
  { value: '180d', label: '6 tháng' },
  { value: 'all', label: 'Tất cả' },
];

const UTM_OPTIONS = [
  { value: 'ALL', label: 'Tất cả kênh' },
  { value: 'facebook', label: 'Facebook Ads' },
  { value: 'google_seo', label: 'Google SEO' },
  { value: 'tiktok', label: 'TikTok Video' },
  { value: 'affiliate', label: 'Affiliate CTV' },
  { value: 'email', label: 'Email Nhắc lịch' },
  { value: 'direct', label: 'Truy cập trực tiếp' },
];

export default function AdminOverviewPage() {
  const [biMode, setBiMode] = useState<'native' | 'embed'>('native');
  const [filter, setFilter] = useState<AnalyticsFilter>({
    range: '180d',
    branchId: 'ALL',
    utmSource: 'ALL',
    selectedMonth: undefined,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
  });

  const { data: overview, isLoading } = useQuery({
    queryKey: ['admin-analytics', filter],
    queryFn: () => adminService.getAnalyticsOverview(filter),
  });

  const hasCrossFilter =
    filter.branchId !== 'ALL' || filter.utmSource !== 'ALL' || Boolean(filter.selectedMonth);

  const resetFilters = () =>
    setFilter({ range: '180d', branchId: 'ALL', utmSource: 'ALL', selectedMonth: undefined });

  const activeBranchName = branches.find((b) => b.id === filter.branchId)?.district;
  const activeUtmLabel = UTM_OPTIONS.find((u) => u.value === filter.utmSource)?.label;

  return (
    <div className="space-y-6">
      <SeoHead
        title="Tổng quan & BI Dashboard — PetCare Admin"
        description="Bảng điều khiển quản trị và trực quan hóa dữ liệu O2O PetCare."
        noIndex
      />

      {/* Mode Switcher & Dynamic Filter Bar */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-ink">
              Phân tích Kinh doanh &amp; Vận hành O2O
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted">
              Tổng hợp dữ liệu giao dịch 6 tháng kết hợp đơn hàng thực tế và nhật ký hành vi khách hàng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {DASHBOARD_URL && (
              <div className="inline-flex rounded-full border border-surface-strong bg-surface-subtle p-0.5">
                <button
                  type="button"
                  onClick={() => setBiMode('native')}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    biMode === 'native' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
                  )}
                >
                  BI Tích hợp
                </button>
                <button
                  type="button"
                  onClick={() => setBiMode('embed')}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    biMode === 'embed' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
                  )}
                >
                  Báo cáo BI SV3
                </button>
              </div>
            )}
            {DASHBOARD_URL && (
              <a href={DASHBOARD_URL} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm">
                  Mở BI toàn màn hình <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </a>
            )}
          </div>
        </div>

        {biMode === 'native' && (
          <div className="flex flex-wrap items-center gap-3 border-t border-surface-border pt-3.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Filter className="w-3.5 h-3.5 text-ink" /> Bộ lọc:
            </div>

            <div className="inline-flex rounded-xl border border-surface-border bg-surface-subtle p-0.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter((f) => ({ ...f, range: opt.value, selectedMonth: undefined }))}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    filter.range === opt.value
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              id="admin-overview-branch"
              name="branchId"
              aria-label="Lọc theo chi nhánh"
              value={filter.branchId}
              onChange={(e) => setFilter((f) => ({ ...f, branchId: e.target.value }))}
              className="h-9 rounded-xl border border-surface-strong bg-white px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
            >
              <option value="ALL">Tất cả chi nhánh (4)</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              id="admin-overview-utm"
              name="utmSource"
              aria-label="Lọc theo kênh tiếp thị"
              value={filter.utmSource}
              onChange={(e) => setFilter((f) => ({ ...f, utmSource: e.target.value }))}
              className="h-9 rounded-xl border border-surface-strong bg-white px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
            >
              {UTM_OPTIONS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>

            {hasCrossFilter && (
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {filter.selectedMonth && (
                  <button
                    type="button"
                    onClick={() => setFilter((f) => ({ ...f, selectedMonth: undefined }))}
                    className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    Tháng {filter.selectedMonth} <X className="w-3 h-3" />
                  </button>
                )}
                {activeBranchName && (
                  <button
                    type="button"
                    onClick={() => setFilter((f) => ({ ...f, branchId: 'ALL' }))}
                    className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    {activeBranchName} <X className="w-3 h-3" />
                  </button>
                )}
                {filter.utmSource !== 'ALL' && activeUtmLabel && (
                  <button
                    type="button"
                    onClick={() => setFilter((f) => ({ ...f, utmSource: 'ALL' }))}
                    className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    {activeUtmLabel} <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-ink-muted underline hover:text-ink cursor-pointer px-1"
                >
                  Xóa lọc
                </button>
              </div>
            )}
          </div>
        )}
      </Card>

      {biMode === 'embed' && DASHBOARD_URL ? (
        <Card padded={false} className="overflow-hidden">
          <iframe
            src={DASHBOARD_URL}
            title="PetCare External BI Dashboard (SV3)"
            className="h-[740px] w-full border-0"
          />
        </Card>
      ) : isLoading || !overview ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-80" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                <span>Doanh thu hợp lệ</span>
                <Wallet className="w-4 h-4 text-ink" />
              </div>
              <div className="font-heading text-2xl font-bold text-ink">
                {formatCurrency(overview.kpis.totalRevenue)}
              </div>
              <div
                className={cn(
                  'text-xs font-semibold',
                  overview.kpis.revenueGrowthPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                )}
              >
                {overview.kpis.revenueGrowthPct >= 0 ? '+' : ''}
                {overview.kpis.revenueGrowthPct}% so với tháng trước
              </div>
            </Card>

            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                <span>Tổng đơn hàng &amp; lịch hẹn</span>
                <BarChart3 className="w-4 h-4 text-ink" />
              </div>
              <div className="font-heading text-2xl font-bold text-ink">
                {overview.kpis.totalOrders}
              </div>
              <div className="text-xs text-ink-muted">
                <strong className="text-emerald-700">{overview.kpis.completedOrders}</strong> đơn đã thanh toán / hoàn tất
              </div>
            </Card>

            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                <span>Tỷ lệ Cross-sell O2O</span>
                <Layers className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="font-heading text-2xl font-bold text-emerald-700">
                {overview.kpis.crossSellRatePct}%
              </div>
              <div className="text-xs text-ink-muted">
                AOV cao hơn <strong className="text-ink">+{overview.kpis.crossSellAovLiftPct}%</strong> so với đặt lẻ
              </div>
            </Card>

            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                <span>Công suất khung giờ TB</span>
                <Activity className="w-4 h-4 text-primary" />
              </div>
              <div className="font-heading text-2xl font-bold text-ink">
                {overview.kpis.avgUtilizationPct}%
              </div>
              <div className="text-xs text-ink-muted">
                CLV trung bình: <strong className="text-ink">{formatCurrency(overview.kpis.avgClv)}</strong>
              </div>
            </Card>
          </div>

          {/* Row 1: Revenue Trend + UTM Attribution */}
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <RevenueTrendChart
                data={overview.monthlyTrend}
                selectedMonth={filter.selectedMonth}
                onSelectMonth={(monthKey) => setFilter((f) => ({ ...f, selectedMonth: monthKey }))}
              />
            </div>
            <div className="xl:col-span-5">
              <UtmAttributionChart
                data={overview.utmAttribution}
                selectedUtmSource={filter.utmSource}
                onSelectUtmSource={(utmSource) => setFilter((f) => ({ ...f, utmSource }))}
              />
            </div>
          </div>

          {/* Row 2: Time-Slot Utilization Heatmap */}
          <TimeSlotHeatmap
            branches={overview.heatmapBranches}
            slots={overview.heatmapSlots}
            cells={overview.heatmapCells}
            selectedBranchId={filter.branchId}
            onSelectBranch={(branchId) => setFilter((f) => ({ ...f, branchId }))}
          />

          {/* Row 3: Cross-sell & CLV */}
          <div className="grid gap-6 lg:grid-cols-2">
            <CrossSellChart
              data={overview.crossSell}
              aovLiftPct={overview.kpis.crossSellAovLiftPct}
            />
            <ClvSegmentChart
              data={overview.clvSegments}
              avgClv={overview.kpis.avgClv}
            />
          </div>

          {/* Row 4: Operational Safety Monitoring */}
          <OperationalSafetySection safety={overview.safety} />

          {/* Optional SV3 Embed Hint */}
          {!DASHBOARD_URL && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-surface-border bg-white px-5 py-3.5 text-xs text-ink-muted">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-ink shrink-0" />
                <span>
                  Hỗ trợ nhúng song song báo cáo BI riêng của SV3 (Power BI / Looker / Streamlit): chỉ cần điền biến môi trường{' '}
                  <code className="font-mono font-semibold text-ink">VITE_DASHBOARD_URL</code> để kích hoạt nút chuyển tab.
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
