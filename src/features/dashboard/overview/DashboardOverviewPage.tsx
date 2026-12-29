import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Gauge,
  Layers,
  PackageX,
  ShieldAlert,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ROUTES } from '@common/constants';
import type { AnalyticsFilter } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { USE_MOCK } from '@lib/apiClient';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import {
  ChartSkeleton,
  ErrorState,
  KpiStripSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui';
import { augmentAnalyticsOverview } from '../utils/analyticsAugmenter';
import { FilterBar } from './FilterBar';
import { BranchGeoChart } from './charts/BranchGeoChart';
import { CategoryMixChart } from './charts/CategoryMixChart';
import { ClvSegmentChart } from './charts/ClvSegmentChart';
import { ConversionFunnelChart } from './charts/ConversionFunnelChart';
import { CrossSellChart } from './charts/CrossSellChart';
import { FulfillmentSlaChart } from './charts/FulfillmentSlaChart';
import { OperationalSafetySection } from './charts/OperationalSafetySection';
import { RevenueComparisonChart } from './charts/RevenueComparisonChart';
import { RevenueTrendChart } from './charts/RevenueTrendChart';
import { TimeSlotHeatmap } from './charts/TimeSlotHeatmap';
import { TopPerformersSection } from './charts/TopPerformersSection';
import { UtmAttributionChart } from './charts/UtmAttributionChart';

export default function DashboardOverviewPage() {
  const userRole = useAuthStore((s) => s.user?.role);
  const isAdmin = userRole === 'ADMIN';
  const canUseDetailData = isAdmin || USE_MOCK;

  const [activeTab, setActiveTab] = useState<'business' | 'funnel' | 'safety'>('business');
  const [filter, setFilter] = useState<AnalyticsFilter>({
    range: '180d',
    branchId: 'ALL',
    utmSource: 'ALL',
    category: 'ALL',
  });

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    staleTime: 5 * 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: [
      'admin-analytics',
      {
        range: filter.range,
        branchId: filter.branchId,
        utmSource: filter.utmSource,
        selectedMonth: filter.selectedMonth,
      },
    ],
    queryFn: () => adminService.getAnalyticsOverview(filter),
  });

  const productsQuery = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => adminService.getProducts(),
    staleTime: 60_000,
  });

  const servicesQuery = useQuery({
    queryKey: ['admin-services'],
    queryFn: () => catalogService.getServices(),
    staleTime: 60_000,
  });

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', {}],
    queryFn: () => adminService.getOrders({}),
    enabled: canUseDetailData,
    staleTime: 60_000,
  });

  const rawOverview = overviewQuery.data;
  const branches = branchesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const services = servicesQuery.data ?? [];
  const orders = ordersQuery.data ?? [];

  const augmented = useMemo(() => {
    if (!rawOverview) return null;
    return augmentAnalyticsOverview({
      overview: rawOverview,
      orders,
      products,
      services,
      branches,
      filter,
      hasOrderDetailAccess: canUseDetailData && !ordersQuery.isError,
    });
  }, [rawOverview, orders, products, services, branches, filter, canUseDetailData, ordersQuery.isError]);

  const overview = augmented?.overview ?? rawOverview;
  const slowProducts = augmented?.slowProducts ?? [];
  const slowServices = augmented?.slowServices ?? [];
  const categoryMix = augmented?.categoryMix ?? [];
  const branchDistribution = augmented?.branchDistribution ?? [];
  const weekdayRevenue = augmented?.weekdayRevenue ?? [];
  const fulfillmentSla = augmented?.fulfillmentSla ?? [];
  const customerRetention = augmented?.customerRetention ?? [];
  const revenueComparison = augmented?.revenueComparison ?? {
    points: [],
    periodTabLabel: 'Kỳ này vs Kỳ trước',
    currentSeriesLabel: 'Kỳ hiện tại',
    previousSeriesLabel: 'Kỳ liền trước',
  };
  const monthlyChannelTrend = augmented?.monthlyChannelTrend ?? [];
  const hasDetailData = augmented?.hasDetailData ?? false;

  if (overviewQuery.isError) {
    return (
      <div className="space-y-6">
        <FilterBar
          filter={filter}
          branches={branches}
          canFilterCategory={canUseDetailData}
          onChange={setFilter}
        />
        <ErrorState
          title="Không thể tải phân tích BI"
          message={
            overviewQuery.error instanceof Error
              ? overviewQuery.error.message
              : 'Lỗi kết nối khi lấy dữ liệu thống kê.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <FilterBar
        filter={filter}
        branches={branches}
        overview={overview}
        slowProducts={slowProducts}
        categoryMix={categoryMix}
        branchDistribution={branchDistribution}
        weekdayRevenue={weekdayRevenue}
        fulfillmentSla={fulfillmentSla}
        customerRetention={customerRetention}
        revenueComparison={revenueComparison.points}
        monthlyChannelTrend={monthlyChannelTrend}
        canFilterCategory={canUseDetailData}
        onChange={setFilter}
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'business' | 'funnel' | 'safety')}
      >
        <TabsList variant="underline" aria-label="Nhóm chỉ số phân tích BI">
          <TabsTrigger variant="underline" value="business">
            <BarChart3 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Kinh doanh</span>
          </TabsTrigger>
          <TabsTrigger variant="underline" value="funnel">
            <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Phễu &amp; Tăng trưởng</span>
          </TabsTrigger>
          <TabsTrigger variant="underline" value="safety">
            <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />
            <span>An toàn &amp; Rủi ro</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="business" className="space-y-6">
          {overviewQuery.isLoading ||
          (canUseDetailData && ordersQuery.isLoading && !ordersQuery.isError) ||
          !overview ? (
            <>
              <KpiStripSkeleton count={4} />
              <div className="grid gap-6 xl:grid-cols-2">
                <ChartSkeleton />
                <ChartSkeleton />
              </div>
            </>
          ) : (
            <>
              {/* 4-KPI Hairline Strip */}
              <section
                aria-label="Chỉ số kinh doanh trọng tâm"
                className="grid divide-y divide-surface-border rounded-xl border border-surface-border bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0"
              >
                <div className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">Doanh thu ghi nhận</p>
                    <Wallet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {formatCurrency(overview.kpis.totalRevenue)}
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                    {overview.kpis.revenueGrowthPct > 0 ? (
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    ) : overview.kpis.revenueGrowthPct < 0 ? (
                      <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                    )}
                    {overview.kpis.revenueGrowthPct !== 0 && (
                      <span
                        className={cn(
                          'font-semibold',
                          overview.kpis.revenueGrowthPct > 0 ? 'text-emerald-700' : 'text-rose-700'
                        )}
                      >
                        {overview.kpis.revenueGrowthPct > 0 ? '+' : ''}
                        {overview.kpis.revenueGrowthPct}%
                      </span>
                    )}
                    <span>{overview.kpis.revenueGrowthLabel}</span>
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">Tổng đơn hàng</p>
                    <ShoppingBag className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {overview.kpis.totalOrders.toLocaleString('vi-VN')} đơn
                  </p>
                  <p className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    {overview.kpis.completedOrders.toLocaleString('vi-VN')} đơn đã hoàn tất
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">Tỷ lệ Bán chéo O2O</p>
                    <Layers className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {overview.kpis.crossSellRatePct}%
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                    <TrendingUp className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
                    <span>Tăng AOV +{overview.kpis.crossSellAovLiftPct}%</span>
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">Công suất &amp; CLV TB</p>
                    <Gauge className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {overview.kpis.avgUtilizationPct}%
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    CLV trung bình: {formatCurrency(overview.kpis.avgClv)}
                  </p>
                </div>
              </section>

              {/* ADMIN-only Operational Action Bar */}
              {isAdmin && (
                <section
                  aria-label="Việc cần xử lý vận hành"
                  className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
                >
                  <Link
                    to={`${ROUTES.ADMIN_ORDERS}?status=PENDING_PAYMENT`}
                    className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 text-sm transition-colors hover:border-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <span className="flex items-center gap-2 font-medium text-ink-body">
                      <CalendarClock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                      Đơn chờ thanh toán
                    </span>
                    <span className="font-mono text-sm font-bold text-ink tabular-nums">
                      {overview.actionItems.pendingOrders}
                    </span>
                  </Link>

                  <Link
                    to={`${ROUTES.ADMIN_ORDERS}?status=PROCESSING`}
                    className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 text-sm transition-colors hover:border-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <span className="flex items-center gap-2 font-medium text-ink-body">
                      <CheckCircle2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                      Đơn đang chuẩn bị
                    </span>
                    <span className="font-mono text-sm font-bold text-ink tabular-nums">
                      {overview.actionItems.processingOrders}
                    </span>
                  </Link>

                  <Link
                    to={`${ROUTES.ADMIN_PRODUCTS}?filter=low_stock`}
                    className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 text-sm transition-colors hover:border-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <span className="flex items-center gap-2 font-medium text-ink-body">
                      <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                      Sản phẩm sắp hết kho
                    </span>
                    <span
                      className={cn(
                        'font-mono text-sm font-bold tabular-nums',
                        overview.actionItems.lowStockProducts > 0 ? 'text-amber-700' : 'text-ink'
                      )}
                    >
                      {overview.actionItems.lowStockProducts}
                    </span>
                  </Link>

                  <Link
                    to={`${ROUTES.ADMIN_PRODUCTS}?filter=out_of_stock`}
                    className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 text-sm transition-colors hover:border-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <span className="flex items-center gap-2 font-medium text-ink-body">
                      <PackageX className="h-4 w-4 text-rose-600" aria-hidden="true" />
                      Sản phẩm hết hàng
                    </span>
                    <span
                      className={cn(
                        'font-mono text-sm font-bold tabular-nums',
                        overview.actionItems.outOfStockProducts > 0 ? 'text-rose-700' : 'text-ink'
                      )}
                    >
                      {overview.actionItems.outOfStockProducts}
                    </span>
                  </Link>
                </section>
              )}

              <div className="grid gap-6 xl:grid-cols-2">
                <RevenueTrendChart
                  data={overview.monthlyTrend}
                  selectedMonth={filter.selectedMonth}
                  onSelectMonth={(monthKey) => setFilter((prev) => ({ ...prev, selectedMonth: monthKey }))}
                />
                <RevenueComparisonChart
                  comparison={revenueComparison}
                  channelData={monthlyChannelTrend}
                  weekdayData={weekdayRevenue}
                  hasDetailData={hasDetailData}
                  selectedMonth={filter.selectedMonth}
                />
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <CategoryMixChart
                  data={categoryMix}
                  selectedCategory={filter.category ?? 'ALL'}
                  hasDetailData={hasDetailData}
                  onSelectCategory={(category) => setFilter((prev) => ({ ...prev, category }))}
                />
                <BranchGeoChart
                  data={branchDistribution}
                  selectedBranchId={filter.branchId}
                  onSelectBranch={(branchId) => setFilter((prev) => ({ ...prev, branchId }))}
                />
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <TimeSlotHeatmap
                  slots={overview.heatmapSlots}
                  branches={overview.heatmapBranches}
                  cells={overview.heatmapCells}
                  selectedBranchId={filter.branchId}
                  onSelectBranch={(branchId) => setFilter((prev) => ({ ...prev, branchId }))}
                />
                <FulfillmentSlaChart
                  data={fulfillmentSla}
                  hasDetailData={hasDetailData}
                  selectedMonth={filter.selectedMonth}
                  onSelectMonth={(monthKey) =>
                    setFilter((prev) => ({ ...prev, selectedMonth: monthKey }))
                  }
                />
              </div>

              <TopPerformersSection
                topProducts={overview.topProducts}
                slowProducts={slowProducts}
                topServices={overview.topServices}
                slowServices={slowServices}
                hasDetailData={hasDetailData}
                isAdmin={isAdmin}
              />
            </>
          )}
        </TabsContent>

        <TabsContent value="funnel" className="space-y-6">
          {overviewQuery.isLoading ||
          (canUseDetailData && ordersQuery.isLoading && !ordersQuery.isError) ||
          !overview ? (
            <div className="grid gap-6 xl:grid-cols-2">
              <ChartSkeleton />
              <ChartSkeleton />
              <ChartSkeleton />
              <ChartSkeleton />
            </div>
          ) : (
            <>
              <div className="grid gap-6 xl:grid-cols-2">
                <ConversionFunnelChart funnel={overview.funnel} />
                <UtmAttributionChart
                  data={overview.utmAttribution}
                  selectedUtm={filter.utmSource}
                  onSelectUtm={(utmSource) => setFilter((prev) => ({ ...prev, utmSource }))}
                />
              </div>
              <div className="grid gap-6 xl:grid-cols-2">
                <CrossSellChart data={overview.crossSell} />
                <ClvSegmentChart
                  data={overview.clvSegments}
                  retentionData={customerRetention}
                  hasDetailData={hasDetailData}
                  selectedMonth={filter.selectedMonth}
                />
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="safety" className="space-y-6">
          {overviewQuery.isLoading ||
          (canUseDetailData && ordersQuery.isLoading && !ordersQuery.isError) ||
          !overview ? (
            <div className="space-y-6">
              <KpiStripSkeleton count={4} />
              <ChartSkeleton />
            </div>
          ) : (
            <OperationalSafetySection
              safety={overview.safety}
              isAdmin={isAdmin}
              selectedMonth={filter.selectedMonth}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
