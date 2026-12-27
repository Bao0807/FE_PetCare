import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BarChart3,
  Download,
  ExternalLink,
  Filter,
  TrendingUp,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button, Card, SeoHead, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import type { AnalyticsFilter, AnalyticsRange } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { useAuthStore } from '@stores/auth.store';
import { ClvSegmentChart } from '../components/charts/ClvSegmentChart';
import { ConversionFunnelChart, FUNNEL_STAGE_LABELS } from '../components/charts/ConversionFunnelChart';
import { CrossSellChart } from '../components/charts/CrossSellChart';
import { OperationalSafetySection } from '../components/charts/OperationalSafetySection';
import { RevenueTrendChart } from '../components/charts/RevenueTrendChart';
import { TimeSlotHeatmap } from '../components/charts/TimeSlotHeatmap';
import { TopPerformersSection } from '../components/charts/TopPerformersSection';
import { UtmAttributionChart } from '../components/charts/UtmAttributionChart';
import { downloadCsv } from '../utils/csvExport';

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
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN');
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

  const handleExportOverviewCsv = () => {
    if (!overview) return;
    const rows: Array<Array<string | number>> = [
      ...overview.monthlyTrend.map((m) => [
        'Xu hướng tháng',
        m.label,
        m.orders,
        m.revenue,
        `${m.crossSellOrders} đơn Cross-sell`,
      ]),
      ...(overview.funnel?.stages ?? []).map((stage) => [
        'Phễu chuyển đổi',
        FUNNEL_STAGE_LABELS[stage.key],
        stage.sessions,
        '',
        `${stage.conversionPct}% chuyển bước · ${stage.dropOffPct}% rời bỏ`,
      ]),
      ...overview.topProducts.map((p, i) => [
        'Top Sản phẩm',
        `#${i + 1} ${p.name}`,
        p.units,
        p.revenue,
        `${p.sharePct}% doanh thu SP`,
      ]),
      ...overview.topServices.map((s, i) => [
        'Top Dịch vụ',
        `#${i + 1} ${s.name}`,
        s.units,
        s.revenue,
        `${s.sharePct}% doanh thu DV`,
      ]),
    ];
    downloadCsv(
      `petcare-bao-cao-tong-quan-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Nhóm chỉ số', 'Hạng mục', 'Số lượng / Đơn', 'Doanh thu (VNĐ)', 'Ghi chú'],
      rows
    );
    toast.success('Đã xuất báo cáo tổng quan (.csv) chuẩn Excel tiếng Việt!');
  };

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
          <h1 className="inline-flex items-center gap-2.5 font-serif text-xl sm:text-[26px] font-semibold tracking-tight text-ink">
            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Phân tích Kinh doanh &amp; Vận hành O2O</span>
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            {biMode === 'native' && overview && (
              <Button variant="secondary" size="sm" onClick={handleExportOverviewCsv}>
                <Download className="w-3.5 h-3.5" /> Xuất CSV
              </Button>
            )}
            {DASHBOARD_URL && (
              <div className="inline-flex rounded-full border border-surface-strong bg-surface-subtle p-0.5">
                <button
                  type="button"
                  onClick={() => setBiMode('native')}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer',
                    biMode === 'native' ? 'bg-white text-primary shadow-sm' : 'text-ink-muted hover:text-ink'
                  )}
                >
                  BI Tích hợp
                </button>
                <button
                  type="button"
                  onClick={() => setBiMode('embed')}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer',
                    biMode === 'embed' ? 'bg-white text-primary shadow-sm' : 'text-ink-muted hover:text-ink'
                  )}
                >
                  Báo cáo BI SV3
                </button>
              </div>
            )}
            {DASHBOARD_URL && (
              <a
                href={DASHBOARD_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-surface-strong bg-white px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
              >
                Mở BI toàn màn hình <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {biMode === 'native' && (
          <div className="flex flex-wrap items-center gap-3 border-t border-surface-border pt-3.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Filter className="w-3.5 h-3.5 text-ink" /> Bộ lọc:
            </div>

            <div className="inline-flex w-full sm:w-auto overflow-x-auto no-scrollbar rounded-xl border border-surface-border bg-surface-subtle p-0.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter((f) => ({ ...f, range: opt.value, selectedMonth: undefined }))}
                  className={cn(
                    'flex-1 sm:flex-initial shrink-0 rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold transition-all duration-150 cursor-pointer',
                    filter.range === opt.value
                      ? 'bg-white text-primary shadow-sm'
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
              onChange={(e) => setFilter((f) => ({ ...f, branchId: e.target.value, selectedMonth: undefined }))}
              className="h-10 sm:h-9 w-full sm:w-auto rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-xs font-medium text-ink focus:border-ink focus:outline-none"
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
              onChange={(e) => setFilter((f) => ({ ...f, utmSource: e.target.value, selectedMonth: undefined }))}
              className="h-10 sm:h-9 w-full sm:w-auto rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-xs font-medium text-ink focus:border-ink focus:outline-none"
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
                    className="inline-flex items-center gap-1 rounded-full border border-primary bg-white px-2.5 py-1 text-xs font-semibold text-primary cursor-pointer"
                  >
                    Tháng {filter.selectedMonth} <X className="w-3 h-3" />
                  </button>
                )}
                {activeBranchName && (
                  <button
                    type="button"
                    onClick={() => setFilter((f) => ({ ...f, branchId: 'ALL' }))}
                    className="inline-flex items-center gap-1 rounded-full border border-primary bg-white px-2.5 py-1 text-xs font-semibold text-primary cursor-pointer"
                  >
                    {activeBranchName} <X className="w-3 h-3" />
                  </button>
                )}
                {filter.utmSource !== 'ALL' && activeUtmLabel && (
                  <button
                    type="button"
                    onClick={() => setFilter((f) => ({ ...f, utmSource: 'ALL' }))}
                    className="inline-flex items-center gap-1 rounded-full border border-primary bg-white px-2.5 py-1 text-xs font-semibold text-primary cursor-pointer"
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
            className="h-[520px] sm:h-[740px] w-full border-0"
          />
        </Card>
      ) : isLoading || !overview ? (
        <div className="space-y-6">
          <Skeleton className="h-32" />
          <Skeleton className="h-80" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : (
        <>
          {/* Stripe-style Unified KPI Metric Strip + Daily Action Drill-Down Bar */}
          <Card padded={false} className="overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-surface-border">
              <div className="bg-white p-3.5 sm:p-5 space-y-1 min-w-0">
                <div className="text-[11px] sm:text-xs font-medium text-ink-muted">Doanh thu hợp lệ</div>
                <div className="font-heading text-lg sm:text-2xl font-bold tracking-tight text-ink break-words">
                  {formatCurrency(overview.kpis.totalRevenue)}
                </div>
                <div className="text-[11px] sm:text-xs">
                  <span
                    className={cn(
                      'font-semibold',
                      overview.kpis.revenueGrowthPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                    )}
                  >
                    {overview.kpis.revenueGrowthPct >= 0 ? '+' : ''}
                    {overview.kpis.revenueGrowthPct}%
                  </span>{' '}
                  <span className="text-ink-muted">({overview.kpis.revenueGrowthLabel})</span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 space-y-1 min-w-0">
                <div className="text-[11px] sm:text-xs font-medium text-ink-muted">Tổng đơn hàng &amp; lịch hẹn</div>
                <div className="font-heading text-lg sm:text-2xl font-bold tracking-tight text-ink">
                  {overview.kpis.totalOrders}
                </div>
                <div className="text-[11px] sm:text-xs text-ink-muted">
                  <strong className="text-ink">{overview.kpis.completedOrders}</strong> đơn đã thanh toán / hoàn tất
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 space-y-1 min-w-0">
                <div className="text-[11px] sm:text-xs font-medium text-ink-muted">Tỷ lệ Cross-sell O2O</div>
                <div className="font-heading text-lg sm:text-2xl font-bold tracking-tight text-emerald-700">
                  {overview.kpis.crossSellRatePct}%
                </div>
                <div className="text-[11px] sm:text-xs text-ink-muted">
                  Giá trị đơn TB thay đổi{' '}
                  <strong className="text-ink">
                    {overview.kpis.crossSellAovLiftPct >= 0 ? '+' : ''}
                    {overview.kpis.crossSellAovLiftPct}%
                  </strong>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 space-y-1 min-w-0">
                <div className="text-[11px] sm:text-xs font-medium text-ink-muted">Công suất khung giờ TB</div>
                <div className="font-heading text-lg sm:text-2xl font-bold tracking-tight text-ink">
                  {overview.kpis.avgUtilizationPct}%
                </div>
                <div className="text-[11px] sm:text-xs text-ink-muted">
                  CLV TB: <strong className="text-ink">{formatCurrency(overview.kpis.avgClv)}</strong>
                </div>
              </div>
            </div>

            {/* Actionable Daily Checklist Strip (Drill-down links) */}
            {isAdmin && <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-surface-border bg-surface-subtle px-5 py-3 text-xs">
              <span className="font-semibold text-ink">Cần xử lý ngay:</span>

              <Link
                to={`${ROUTES.ADMIN_ORDERS}?status=PROCESSING`}
                className="inline-flex items-center gap-1.5 font-medium text-ink-body hover:text-primary transition-colors"
              >
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>
                  <strong className="text-ink">{overview.actionItems.processingOrders}</strong> đơn đang chuẩn bị
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted" />
              </Link>

              <Link
                to={`${ROUTES.ADMIN_ORDERS}?status=PENDING_PAYMENT`}
                className="inline-flex items-center gap-1.5 font-medium text-ink-body hover:text-primary transition-colors"
              >
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                <span>
                  <strong className="text-ink">{overview.actionItems.pendingOrders}</strong> đơn chờ thanh toán
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted" />
              </Link>

              <Link
                to={`${ROUTES.ADMIN_PRODUCTS}?stock=LOW`}
                className="inline-flex items-center gap-1.5 font-medium text-ink-body hover:text-primary transition-colors"
              >
                <span
                  className={cn(
                    'h-2 w-2 rounded-full shrink-0',
                    overview.actionItems.lowStockProducts > 0 ? 'bg-amber-500' : 'bg-zinc-300'
                  )}
                />
                <span>
                  <strong className="text-ink">{overview.actionItems.lowStockProducts}</strong> sản phẩm sắp hết kho
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted" />
              </Link>

              {overview.actionItems.outOfStockProducts > 0 && (
                <Link
                  to={`${ROUTES.ADMIN_PRODUCTS}?stock=OUT`}
                  className="inline-flex items-center gap-1.5 font-semibold text-red-600 hover:underline"
                >
                  <span className="h-2 w-2 rounded-full bg-red-600 shrink-0" />
                  <span>{overview.actionItems.outOfStockProducts} sản phẩm hết hàng</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>}
          </Card>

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
                onSelectUtmSource={(utmSource) =>
                  setFilter((f) => ({ ...f, utmSource, selectedMonth: undefined }))
                }
              />
            </div>
          </div>

          {/* Row 2: Time-Slot Utilization Heatmap */}
          <TimeSlotHeatmap
            branches={overview.heatmapBranches}
            slots={overview.heatmapSlots}
            cells={overview.heatmapCells}
            selectedBranchId={filter.branchId}
            onSelectBranch={(branchId) =>
              setFilter((f) => ({ ...f, branchId, selectedMonth: undefined }))
            }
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

          <ConversionFunnelChart funnel={overview.funnel} />

          {/* Row 4: Top 5 Products & Top 5 Services */}
          <TopPerformersSection
            topProducts={overview.topProducts}
            topServices={overview.topServices}
          />

          {/* Row 5: Operational Safety Monitoring */}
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
