'use client';

import { useEffect, useRef, useState, type ReactNode, type SetStateAction } from 'react';
import { Link, useSearchParams } from '@lib/router-compat';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Gauge,
  Layers,
  LayoutGrid,
  Minus,
  PackageX,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AnalyticsFilter } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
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
import {
  WIDGET_TITLES,
  isTabLayoutCustomized,
  moveWidgetInOrder,
  nudgeWidgetInOrder,
  readDashboardLayout,
  resetTabLayoutInState,
  toggleWidgetSpanInMap,
  writeDashboardLayout,
  type BusinessWidgetId,
  type CustomizableDashboardTab,
  type DashboardLayoutState,
  type FunnelWidgetId,
  type WidgetSpan,
} from '../utils/dashboardLayout';
import { buildQueueUrl, buildStockUrl } from '../utils/drilldown';
import { readOverviewFilters, writeOverviewFilters } from '../utils/overviewFilters';
import { DraggableWidgetCard } from './DraggableWidgetCard';
import { FilterBar } from './FilterBar';
import { CategoryMixChart } from './charts/CategoryMixChart';
import { ClvSegmentChart } from './charts/ClvSegmentChart';
import { ConversionFunnelChart } from './charts/ConversionFunnelChart';
import { CrossSellChart } from './charts/CrossSellChart';
import { FulfillmentSlaChart } from './charts/FulfillmentSlaChart';
import { LazyBranchGeoChart } from './charts/LazyBranchGeoChart';
import { OperationalSafetySection } from './charts/OperationalSafetySection';
import { RevenueComparisonChart, type RevenueComparisonMode } from './charts/RevenueComparisonChart';
import type { ChartViewMode } from './ChartCard';
import { RevenueTrendChart } from './charts/RevenueTrendChart';
import { TimeSlotHeatmap } from './charts/TimeSlotHeatmap';
import { TopProductsCard, TopServicesCard } from './charts/TopPerformersSection';
import { UtmAttributionChart } from './charts/UtmAttributionChart';

export default function DashboardOverviewPage() {
  const userRole = useAuthStore((s) => s.user?.role);
  const isAdmin = userRole === 'ADMIN';

  const [activeTab, setActiveTab] = useState<'business' | 'funnel' | 'safety'>('business');
  const [comparisonMode, setComparisonMode] = useState<RevenueComparisonMode>('channel');
  const [comparisonView, setComparisonView] = useState<ChartViewMode>('chart');
  const [layoutState, setLayoutState] = useState<DashboardLayoutState>(() => readDashboardLayout());
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = readOverviewFilters(searchParams);
  const setFilter = (update: SetStateAction<AnalyticsFilter>) => {
    const next = typeof update === 'function' ? update(filter) : update;
    setSearchParams(writeOverviewFilters(searchParams, next), { replace: true });
  };

  useEffect(() => {
    writeDashboardLayout(layoutState);
  }, [layoutState]);

  const clearDragState = () => {
    draggingIdRef.current = null;
    setDraggingId(null);
    setOverId(null);
  };

  const handleDragStartWidget = (id: string) => {
    draggingIdRef.current = id;
    setDraggingId(id);
    setOverId(null);
  };

  const handleDragEnterWidget = (id: string) => {
    const active = draggingIdRef.current;
    if (!active || active === id) return;
    setOverId((prev) => (prev === id ? prev : id));
  };

  const handleDragLeaveWidget = (id: string) => {
    setOverId((prev) => (prev === id ? null : prev));
  };

  const handleDropWidget = (tab: CustomizableDashboardTab, targetId: string) => {
    const sourceId = draggingIdRef.current;
    clearDragState();
    if (!sourceId || sourceId === targetId) return;
    setLayoutState((prev) =>
      tab === 'business'
        ? {
            ...prev,
            business: {
              ...prev.business,
              order: moveWidgetInOrder(
                prev.business.order,
                sourceId as BusinessWidgetId,
                targetId as BusinessWidgetId
              ),
            },
          }
        : {
            ...prev,
            funnel: {
              ...prev.funnel,
              order: moveWidgetInOrder(
                prev.funnel.order,
                sourceId as FunnelWidgetId,
                targetId as FunnelWidgetId
              ),
            },
          }
    );
  };

  const handleNudgeWidget = (tab: CustomizableDashboardTab, id: string, delta: -1 | 1) => {
    setLayoutState((prev) =>
      tab === 'business'
        ? {
            ...prev,
            business: {
              ...prev.business,
              order: nudgeWidgetInOrder(prev.business.order, id as BusinessWidgetId, delta),
            },
          }
        : {
            ...prev,
            funnel: {
              ...prev.funnel,
              order: nudgeWidgetInOrder(prev.funnel.order, id as FunnelWidgetId, delta),
            },
          }
    );
  };

  const handleToggleSpanWidget = (tab: CustomizableDashboardTab, id: string) => {
    setLayoutState((prev) =>
      tab === 'business'
        ? {
            ...prev,
            business: {
              ...prev.business,
              spans: toggleWidgetSpanInMap(prev.business.spans, id as BusinessWidgetId),
            },
          }
        : {
            ...prev,
            funnel: {
              ...prev.funnel,
              spans: toggleWidgetSpanInMap(prev.funnel.spans, id as FunnelWidgetId),
            },
          }
    );
  };

  const handleResetTabLayout = (tab: CustomizableDashboardTab) => {
    setLayoutState((prev) => resetTabLayoutInState(prev, tab));
    toast.success('Đã khôi phục bố cục biểu đồ mặc định.');
  };

  const customizableTab: CustomizableDashboardTab | null =
    activeTab === 'business' || activeTab === 'funnel' ? activeTab : null;
  const isCurrentTabCustomized = customizableTab
    ? isTabLayoutCustomized(layoutState, customizableTab)
    : false;

  const renderCustomizableGrid = <T extends BusinessWidgetId | FunnelWidgetId>(
    tab: CustomizableDashboardTab,
    order: readonly T[],
    spans: Partial<Record<T, WidgetSpan>>,
    widgets: Record<T, ReactNode>
  ) => (
    <div className="space-y-4">
      {isCustomizing && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs text-ink"
        >
          <span>
            <strong>Đang tùy chỉnh bố cục:</strong> Kéo thả biểu đồ tới vị trí mong muốn, dùng mũi
            tên lên/xuống hoặc chuyển độ rộng 1–2 cột. Thứ tự tự động lưu trên trình duyệt.
          </span>
          <div className="flex items-center gap-2">
            {isTabLayoutCustomized(layoutState, tab) && (
              <button
                type="button"
                onClick={() => handleResetTabLayout(tab)}
                className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-white px-2.5 py-1 font-medium text-ink-body hover:bg-surface-subtle cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Khôi phục mặc định
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsCustomizing(false)}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 font-semibold text-white hover:bg-primary/90 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Hoàn tất
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {order.map((widgetId, idx) => (
          <DraggableWidgetCard
            key={widgetId}
            id={widgetId}
            title={WIDGET_TITLES[widgetId]}
            index={idx}
            total={order.length}
            span={spans[widgetId] ?? 1}
            isCustomizing={isCustomizing}
            isDragging={draggingId === widgetId}
            isDropTarget={Boolean(draggingId && draggingId !== widgetId && overId === widgetId)}
            onDragStartWidget={handleDragStartWidget}
            onDragEnterWidget={handleDragEnterWidget}
            onDragLeaveWidget={handleDragLeaveWidget}
            onDropOnWidget={(targetId) => handleDropWidget(tab, targetId)}
            onDragEndWidget={clearDragState}
            onNudgeWidget={(id, delta) => handleNudgeWidget(tab, id, delta)}
            onToggleSpanWidget={(id) => handleToggleSpanWidget(tab, id)}
          >
            {widgets[widgetId]}
          </DraggableWidgetCard>
        ))}
      </div>
    </div>
  );

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    staleTime: 5 * 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: [
      'admin-analytics',
      {
        periodType: filter.periodType,
        anchorDate: filter.anchorDate,
        startDate: filter.startDate,
        endDate: filter.endDate,
        granularity: filter.granularity,
        branchId: filter.branchId,
        utmSource: filter.utmSource,
        category: filter.category ?? 'ALL',
        segment: filter.segment ?? 'ALL',
      },
    ],
    queryFn: () => adminService.getAnalyticsOverview(filter),
  });

  const overview = overviewQuery.data;
  const revenueSeries = overview?.revenueSeries ?? [];
  const branches = branchesQuery.data ?? [];
  const slowProducts = overview?.slowProducts ?? [];
  const slowServices = overview?.slowServices ?? [];
  const categoryMix = overview?.categoryMix ?? [];
  const branchDistribution = overview?.branchDistribution ?? [];
  const fulfillmentSla = overview?.fulfillmentSla ?? [];
  const customerRetention = overview?.customerRetention ?? [];

  if (overviewQuery.isError && !overview) {
    return (
      <div className="space-y-6">
        <FilterBar
          filter={filter}
          branches={branches}
          canFilterCategory={true}
          isAdmin={isAdmin}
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

  const lowStockUrl = buildStockUrl(filter.category, 'low_stock');
  const noStockUrl = buildStockUrl(filter.category, 'out_of_stock');
  const growthPct = overview?.kpis.revenueGrowthPct ?? null;

  return (
    <div className="space-y-6">
      <FilterBar
        filter={filter}
        branches={branches}
        overview={overview}
        canFilterCategory={true}
        isAdmin={isAdmin}
        onChange={setFilter}
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          clearDragState();
          setActiveTab(v as 'business' | 'funnel' | 'safety');
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border">
          <TabsList
            variant="underline"
            aria-label="Nhóm chỉ số phân tích BI"
            className="w-auto max-w-full flex-wrap gap-x-4 gap-y-0 border-b-0 sm:gap-6"
          >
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

          {customizableTab && (
            <div className="flex items-center gap-2 pb-1.5 sm:pb-0">
              {isCurrentTabCustomized && (
                <button
                  type="button"
                  onClick={() => handleResetTabLayout(customizableTab)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-surface-border bg-white px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đặt lại</span>
                </button>
              )}
              <button
                type="button"
                aria-pressed={isCustomizing}
                onClick={() => setIsCustomizing((v) => !v)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                  isCustomizing
                    ? 'border-primary bg-primary text-white hover:bg-primary/90'
                    : 'border-surface-border bg-white text-ink-body hover:bg-surface-subtle'
                )}
              >
                {isCustomizing ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hoàn tất bố cục</span>
                  </>
                ) : (
                  <>
                    <LayoutGrid className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                    <span>Tùy chỉnh bố cục</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <TabsContent value="business" className="space-y-6">
          {overview?.legacyBackendDetected && (
            <div
              role="status"
              className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Backend đang chạy bản cũ (chưa trả về dữ liệu <code>revenueSeries</code> theo kỳ động).
                </p>
                <p className="text-amber-800 mt-0.5">
                  Vui lòng khởi động lại server <code>BE_PetCare</code> (port 8080) để kích hoạt bộ lọc
                  Ngày / Tuần / Tháng / Năm và so sánh Sản phẩm &amp; Dịch vụ chuẩn từ máy chủ.
                </p>
              </div>
            </div>
          )}
          {!overview ? (
            <>
              <KpiStripSkeleton count={4} />
              <div className="grid gap-6 xl:grid-cols-2">
                <ChartSkeleton />
                <ChartSkeleton />
              </div>
            </>
          ) : (
            <div className={cn('space-y-6 transition-opacity duration-200', overviewQuery.isFetching && 'opacity-80')}>
              {/* 4-KPI Hairline Strip */}
              <section
                aria-label="Chỉ số kinh doanh trọng tâm"
                className="grid divide-y divide-surface-border rounded-xl border border-surface-border bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0"
              >
                <div className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">Doanh thu đã thanh toán</p>
                    <Wallet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {formatCurrency(overview.kpis.totalRevenue)}
                  </p>
                  <p className="inline-flex flex-wrap items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                    {growthPct === null ? (
                      <>
                        <Minus className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                        <span className="font-medium text-ink-muted">Chưa có dữ liệu kỳ trước</span>
                      </>
                    ) : growthPct > 0 ? (
                      <>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span className="font-semibold text-emerald-700">+{growthPct}%</span>
                      </>
                    ) : growthPct < 0 ? (
                      <>
                        <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
                        <span className="font-semibold text-rose-700">{growthPct}%</span>
                      </>
                    ) : (
                      <>
                        <Minus className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                        <span className="font-semibold text-ink-muted">0%</span>
                      </>
                    )}
                    <span>{overview.kpis.revenueGrowthLabel}</span>
                  </p>
                  {overview.kpis.processingOrderValue !== null && (
                    <p className="text-xs text-ink-muted tabular-nums">
                      Đang xử lý, chưa thu <strong>{formatCurrency(overview.kpis.processingOrderValue)}</strong>
                    </p>
                  )}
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
                    <p className="text-xs font-medium text-ink-muted">Khách dịch vụ mua kèm phụ kiện</p>
                    <Layers className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {overview.kpis.bookingCustomers ? overview.kpis.crossSellRatePct.toLocaleString('vi-VN') + '%' : '—'}
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                    <TrendingUp className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
                    <span title="Khách có lịch còn hiệu lực và mua phụ kiện trong cùng đơn đã thu. So sánh mọi loại đơn trước khi lọc loại O2O.">
                      {overview.kpis.bookingCustomers
                        ? (overview.kpis.accessoryCustomers + ' / ' + overview.kpis.bookingCustomers + ' khách đặt dịch vụ')
                        : 'Chưa có khách đặt dịch vụ'}
                    </span>
                  </p>
                  <p className="text-xs text-ink-muted">Mọi sản phẩm · {overview.kpis.mixedCustomers ?? 0} khách</p>
                </div>

                <div className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">Công suất theo ngày phục vụ</p>
                    <Gauge className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink tabular-nums">
                    {overview.kpis.slotCapacity ? overview.kpis.avgUtilizationPct.toLocaleString('vi-VN') + '%' : '—'}
                    <span className="ml-2 font-sans text-xs font-normal text-ink-muted">
                      {overview.kpis.slotCapacity ? overview.kpis.bookedSlots + '/' + overview.kpis.slotCapacity + ' chỗ' : 'Chưa mở lịch'}
                    </span>
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    <span title="Tổng giá trị các đơn đã thu từ trước đến hết kỳ, tính bình quân trên khách được chọn">CLV tích lũy TB {formatCurrency(overview.kpis.avgClv)}</span>
                  </p>
                </div>
              </section>

              {/* ADMIN-only Operational Action Bar (Real-time Current Snapshot) */}
              {isAdmin && (
                <section aria-label="Việc cần xử lý vận hành hiện tại">
                  <div className={cn('grid gap-3 sm:grid-cols-2', lowStockUrl && 'xl:grid-cols-4')}>
                    <Link
                      to={buildQueueUrl(filter, 'PENDING_PAYMENT')}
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
                      to={buildQueueUrl(filter, 'PROCESSING')}
                      className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 text-sm transition-colors hover:border-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <span className="flex items-center gap-2 font-medium text-ink-body">
                        <CheckCircle2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                        Đơn đang xử lý
                      </span>
                      <span className="font-mono text-sm font-bold text-ink tabular-nums">
                        {overview.actionItems.processingOrders}
                      </span>
                    </Link>

                    {lowStockUrl && (
                      <Link
                        to={lowStockUrl}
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
                    )}

                    {noStockUrl && (
                      <Link
                        to={noStockUrl}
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
                    )}
                  </div>
                </section>
              )}

              {renderCustomizableGrid(
                'business',
                layoutState.business.order,
                layoutState.business.spans,
                {
                  'revenue-trend': (
                    <RevenueTrendChart
                      isAdmin={isAdmin}
                      series={revenueSeries}
                      filter={filter}
                      totalRevenue={overview.kpis.totalRevenue}
                      onChangeGranularity={(granularity) =>
                        setFilter((prev) => ({ ...prev, granularity }))
                      }
                    />
                  ),
                  'revenue-comparison': (
                    <RevenueComparisonChart
                      series={revenueSeries}
                      mode={comparisonMode}
                      onModeChange={setComparisonMode}
                      viewMode={comparisonView}
                      onViewModeChange={setComparisonView}
                    />
                  ),
                  'category-mix': (
                    <CategoryMixChart
                      data={categoryMix}
                      selectedCategory={filter.category ?? 'ALL'}
                      hasDetailData={true}
                      isAdmin={isAdmin}
                      onSelectCategory={(category) => setFilter((prev) => ({ ...prev, category }))}
                    />
                  ),
                  'branch-geo': (
                    <LazyBranchGeoChart
                      data={branchDistribution}
                      selectedBranchId={filter.branchId}
                      filter={filter}
                      isAdmin={isAdmin}
                      onSelectBranch={(branchId) => setFilter((prev) => ({ ...prev, branchId }))}
                    />
                  ),
                  'timeslot-heatmap': (
                    <TimeSlotHeatmap
                      slots={overview.heatmapSlots}
                      branches={overview.heatmapBranches}
                      cells={overview.heatmapCells}
                      selectedBranchId={filter.branchId}
                      onSelectBranch={(branchId) => setFilter((prev) => ({ ...prev, branchId }))}
                    />
                  ),
                  'fulfillment-sla': (
                    <FulfillmentSlaChart
                      data={fulfillmentSla}
                      hasDetailData={true}
                      filter={filter}
                      isAdmin={isAdmin}
                    />
                  ),
                  'top-products': (
                    <TopProductsCard
                      topProducts={overview.topProducts}
                      slowProducts={slowProducts}
                      hasDetailData={true}
                      isAdmin={isAdmin}
                    />
                  ),
                  'top-services': (
                    <TopServicesCard
                      topServices={overview.topServices}
                      slowServices={slowServices}
                      hasDetailData={true}
                      isAdmin={isAdmin}
                    />
                  ),
                }
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="funnel" className="space-y-6">
          {!overview ? (
            <div className="grid gap-6 xl:grid-cols-2">
              <ChartSkeleton />
              <ChartSkeleton />
              <ChartSkeleton />
              <ChartSkeleton />
            </div>
          ) : (
            <div className={cn('space-y-6 transition-opacity duration-200', overviewQuery.isFetching && 'opacity-80')}>
              {renderCustomizableGrid(
                'funnel',
                layoutState.funnel.order,
                layoutState.funnel.spans,
                {
                  'conversion-funnel': <ConversionFunnelChart funnel={overview.funnel} />,
                  'utm-attribution': (
                    <UtmAttributionChart
                      data={overview.utmAttribution}
                      selectedUtm={filter.utmSource}
                      filter={filter}
                      isAdmin={isAdmin}
                      onSelectUtm={(utmSource) => setFilter((prev) => ({ ...prev, utmSource }))}
                    />
                  ),
                  'cross-sell': (
                    <CrossSellChart
                      data={overview.crossSell}
                      selectedSegment={filter.segment ?? 'ALL'}
                      filter={filter}
                      isAdmin={isAdmin}
                      onSelectSegment={(segment) => setFilter((prev) => ({ ...prev, segment }))}
                    />
                  ),
                  'clv-segment': (
                    <ClvSegmentChart
                      data={overview.clvSegments}
                      retentionData={customerRetention}
                      hasDetailData={true}
                    />
                  ),
                }
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="safety" className="space-y-6">
          {!overview ? (
            <div className="space-y-6">
              <KpiStripSkeleton count={4} />
              <ChartSkeleton />
            </div>
          ) : (
            <OperationalSafetySection
              safety={overview.safety}
              isAdmin={isAdmin}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
