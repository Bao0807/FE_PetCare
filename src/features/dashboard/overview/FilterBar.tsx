'use client';

import { Link } from '@lib/router-compat';
import { ArrowUpRight, Layers, MapPin, RotateCcw, Share2, Tag, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import type {
  AdminAnalyticsOverview,
  AnalyticsFilter,
  AnalyticsOrderSegment,
  Branch,
  PeriodType,
} from '@common/types';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
} from '../components/ui';
import { ExportMenu } from '../components/ExportMenu';
import { exportCsvFile } from '../utils/csvExport';
import { buildOrdersDrilldownUrl, UNASSIGNED_BRANCH, UNASSIGNED_BRANCH_LABEL } from '../utils/drilldown';
import { CATEGORY_LABELS, getCategoryLabel } from '../utils/timeAnalytics';
import {
  createDefaultTimeFilter,
  formatPeriodLabel,
  PERIOD_OPTIONS,
  switchPeriodType,
} from '../utils/timeFilter';
import { PeriodNavigatorPopover } from './PeriodNavigatorPopover';

const UTM_OPTIONS = [
  { value: 'ALL', label: 'Tất cả kênh UTM' },
  { value: 'facebook', label: 'Facebook Ads' },
  { value: 'google_seo', label: 'Google SEO' },
  { value: 'tiktok', label: 'TikTok Video' },
  { value: 'affiliate', label: 'Affiliate CTV' },
  { value: 'email', label: 'Email Nhắc lịch' },
  { value: 'direct', label: 'Truy cập trực tiếp' },
];

const SEGMENT_OPTIONS: Array<{ value: AnalyticsOrderSegment; label: string }> = [
  { value: 'ALL', label: 'Tất cả loại đơn O2O' },
  { value: 'CROSS_SELL', label: 'Cross-sell (SP + Dịch vụ)' },
  { value: 'BOOKING_ONLY', label: 'Chỉ đặt lịch dịch vụ' },
  { value: 'PRODUCT_ONLY', label: 'Chỉ mua sản phẩm' },
];

const PRODUCT_CAT_KEYS = ['FOOD', 'ACCESSORY', 'HYGIENE', 'HEALTH', 'TOY'] as const;
const SERVICE_CAT_KEYS = ['SPA', 'GROOMING', 'VET_CHECKUP', 'VACCINATION', 'HOTEL'] as const;

interface FilterBarProps {
  filter: AnalyticsFilter;
  branches: Branch[];
  overview?: AdminAnalyticsOverview;
  canFilterCategory?: boolean;
  isAdmin?: boolean;
  onChange: (next: AnalyticsFilter) => void;
}

export function FilterBar({
  filter,
  branches,
  overview,
  canFilterCategory = true,
  isAdmin = false,
  onChange,
}: FilterBarProps) {
  const defaultPeriod = createDefaultTimeFilter();
  const categoryValue = filter.category ?? 'ALL';
  const segmentValue: AnalyticsOrderSegment = filter.segment ?? 'ALL';

  const isPeriodDirty =
    filter.periodType !== defaultPeriod.periodType ||
    filter.anchorDate !== defaultPeriod.anchorDate ||
    filter.startDate !== defaultPeriod.startDate ||
    filter.endDate !== defaultPeriod.endDate ||
    filter.granularity !== defaultPeriod.granularity;

  const hasAnyFilter =
    isPeriodDirty ||
    filter.branchId !== 'ALL' ||
    filter.utmSource !== 'ALL' ||
    categoryValue !== 'ALL' ||
    segmentValue !== 'ALL';

  const selectedBranchName = filter.branchId === UNASSIGNED_BRANCH
    ? UNASSIGNED_BRANCH_LABEL
    : branches.find((b) => b.id === filter.branchId)?.name ?? filter.branchId;
  const utmOptions = new Map(UTM_OPTIONS.map((option) => [option.value, option.label]));
  overview?.utmAttribution.forEach((channel) => utmOptions.set(channel.utmSource, channel.label));
  const selectedUtmLabel = utmOptions.get(filter.utmSource) ?? filter.utmSource;
  utmOptions.set(filter.utmSource, selectedUtmLabel);
  const selectedCategoryLabel = getCategoryLabel(categoryValue);
  const selectedSegmentLabel = SEGMENT_OPTIONS.find((s) => s.value === segmentValue)?.label ?? segmentValue;

  const ordersDrilldownUrl = buildOrdersDrilldownUrl(filter);

  const handleExportFullReport = () => {
    if (!overview) {
      toast.info('Dữ liệu đang tải, vui lòng thử lại sau giây lát.');
      return;
    }

    const growthDisplay =
      overview.kpis.revenueGrowthPct === null ? 'Chưa có kỳ trước' : overview.kpis.revenueGrowthPct;

    const rows: Array<Array<string | number>> = [
      ['Kỳ báo cáo', formatPeriodLabel(filter), `${filter.startDate} → ${filter.endDate}`, overview.resolvedGranularity ?? filter.granularity, ''],
      ['Bộ lọc', 'Danh mục', '', selectedCategoryLabel, ''],
      ['Bộ lọc', 'Chi nhánh', '', filter.branchId === 'ALL' ? 'Tất cả' : selectedBranchName, ''],
      ['Bộ lọc', 'Kênh UTM', '', selectedUtmLabel, ''],
      ['Bộ lọc', 'Loại đơn O2O', '', selectedSegmentLabel, ''],
      ['Phạm vi', 'Cơ cấu danh mục', 'So sánh tất cả danh mục theo các điều kiện lọc khác', '', ''],
      ['Phạm vi', 'Phân bố chi nhánh', 'So sánh tất cả chi nhánh và nhóm chưa gắn chi nhánh theo các điều kiện lọc khác', '', ''],
      ['Phạm vi', 'Hiệu quả UTM', 'So sánh tất cả các kênh theo các điều kiện lọc khác', '', ''],
      ['Phạm vi', 'Bán chéo O2O', 'So sánh tất cả loại đơn theo các điều kiện lọc khác', '', ''],
      ['Phạm vi', 'Cảnh báo xác thực', 'Toàn hệ thống trong kỳ báo cáo', '', ''],
      ['KPI', 'Doanh thu đã thanh toán', '', overview.kpis.totalRevenue, 'VND'],
      ['KPI', 'Giá trị đơn đang xử lý, chưa thu', '', overview.kpis.processingOrderValue ?? '', 'VND'],
      ['KPI', 'Doanh thu kỳ trước', overview.kpis.revenueGrowthLabel, overview.kpis.previousRevenue, 'VND'],
      ['KPI', 'Tăng trưởng doanh thu', overview.kpis.revenueGrowthLabel, growthDisplay, '%'],
      ['KPI', 'Tổng đơn hàng', '', overview.kpis.totalOrders, 'đơn'],
      ['KPI', 'Đơn hoàn tất', '', overview.kpis.completedOrders, 'đơn'],
      ['KPI', 'Khách dịch vụ mua kèm phụ kiện (mọi loại đơn)', '', overview.kpis.bookingCustomers ? overview.kpis.crossSellRatePct : '—', '%'],
      ['KPI', 'Khách mua phụ kiện / khách dịch vụ', '', overview.kpis.accessoryCustomers ?? 0, 'trên ' + (overview.kpis.bookingCustomers ?? 0)],
      ['KPI', 'Khách dịch vụ mua kèm mọi sản phẩm', '', overview.kpis.mixedCustomers ?? 0, 'khách'],
      ['KPI', 'Tỷ trọng đơn hỗn hợp', '', overview.kpis.mixedOrderSharePct ?? 0, '%'],
      ['KPI', 'Chi tiêu bình quân trong kỳ', '', overview.kpis.avgPeriodSpend ?? 0, 'VND'],
      ['KPI', 'Công suất theo ngày phục vụ', '', overview.kpis.slotCapacity ? overview.kpis.avgUtilizationPct : '—', '%'],
      ['KPI', 'CLV lịch sử bình quân', '', overview.kpis.avgClv, 'VND'],
      ['An toàn', 'Tỷ lệ đơn thanh toán lỗi', '', overview.safety.paymentFailRatePct, '%'],
      ['An toàn', 'Tỷ lệ hủy đơn', '', overview.safety.abnormalCancelRatePct, '%'],
      ['An toàn', 'Click nghi vấn', '', overview.safety.blockedClicks, 'lượt'],
      ['An toàn', 'Cảnh báo xác thực', '', overview.safety.authAnomalies, 'sự kiện'],
    ];

    overview.funnel?.stages.forEach((stage) => {
      rows.push(['Phễu chuyển đổi', stage.key, `${stage.conversionPct}%`, stage.sessions, 'phiên']);
    });

    (overview.revenueSeries ?? []).forEach((pt) => {
      rows.push([
        'Xu hướng & Kênh bán',
        pt.fullLabel || pt.label,
        pt.orders === null ? 'Chưa diễn ra' : `${pt.orders} đơn · SP ${pt.productRevenue ?? 0} · DV ${pt.serviceRevenue ?? 0}`,
        pt.revenue ?? 0,
        pt.avgOrderValue === null ? '-' : `AOV ${pt.avgOrderValue}`,
      ]);
    });

    (overview.categoryMix ?? []).forEach((cat) => {
      rows.push([
        'Cơ cấu Danh mục',
        cat.label,
        `${cat.units} lượt/sp`,
        cat.revenue,
        `${cat.sharePct}%`,
      ]);
    });

    (overview.branchDistribution ?? []).forEach((br) => {
      rows.push([
        'Phân bố Chi nhánh',
        br.city ? `${br.name} (${br.city})` : br.name,
        br.branchId === UNASSIGNED_BRANCH
          ? `${br.orders} đơn đã thu`
          : `${br.orders} đơn đã thu · công suất ${br.avgUtilizationPct}%`,
        br.revenue,
        `${br.sharePct}%`,
      ]);
    });

    (overview.fulfillmentSla ?? []).forEach((f) => {
      rows.push([
        'Fulfillment SLA',
        f.label,
        `${f.completedCount} đạt / ${f.pendingCount} chờ / ${f.cancelledCount} hủy`,
        f.total,
        `${f.slaPct}%`,
      ]);
    });

    (overview.customerRetention ?? []).forEach((r) => {
      rows.push([
        'Retention Khách hàng',
        r.label,
        `${r.newCustomers} mới / ${r.returningCustomers} quay lại`,
        r.uniqueCustomers,
        `${r.repeatRatePct}%`,
      ]);
    });

    overview.topProducts.forEach((p) => {
      rows.push(['Top Sản phẩm', p.name, `${p.units} sản phẩm`, p.revenue, `${p.sharePct}%`]);
    });

    (overview.slowProducts ?? []).forEach((p) => {
      rows.push([
        'Sản phẩm bán chậm',
        p.name,
        `${p.units} sp · tồn ${p.stock ?? 0}`,
        p.revenue,
        `${p.sharePct}%`,
      ]);
    });

    overview.topServices.forEach((s) => {
      rows.push(['Top Dịch vụ', s.name, `${s.units} lượt`, s.revenue, `${s.sharePct}%`]);
    });

    overview.utmAttribution.forEach((u) => {
      rows.push([
        'Hiệu quả UTM',
        u.label,
        `${u.convertedSessions ?? '—'}/${u.visits} phiên mua hàng · ${u.orders} đơn`,
        u.revenue,
        u.visits ? `CR ${u.conversionRate}%` : 'Chưa có phiên',
      ]);
    });

    (overview.crossSell ?? []).forEach((item) => {
      rows.push(['Bán chéo O2O', item.label, `${item.orders} đơn đã thu`, item.revenue, `${item.sharePct}% số đơn đã thu`]);
    });

    overview.clvSegments.forEach((c) => {
      rows.push([
        'Phân khúc CLV',
        c.tier,
        `${c.customers} khách (${c.revenueSharePct}%)`,
        c.totalRevenue,
        `CLV TB ${c.avgClv}`,
      ]);
    });

    exportCsvFile(
      `petcare-bi-report-${filter.startDate}-to-${filter.endDate}.csv`,
      ['Nhóm chỉ số', 'Hạng mục', 'Ghi chú', 'Giá trị chính', 'Đơn vị / Phụ'],
      rows
    );
    toast.success('Đã xuất báo cáo BI tổng hợp ra tệp CSV.');
  };

  const hasCrossChips =
    categoryValue !== 'ALL' ||
    filter.utmSource !== 'ALL' ||
    filter.branchId !== 'ALL' ||
    segmentValue !== 'ALL';

  return (
    <div className="space-y-3 rounded-xl border border-surface-border bg-white p-4">
      {/* Row 1: Period Type Segmented Control + Period Navigator + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Tabs
            value={filter.periodType}
            onValueChange={(val) => onChange({ ...filter, ...switchPeriodType(filter, val as PeriodType) })}
          >
            <TabsList aria-label="Kỳ báo cáo thống kê">
              {PERIOD_OPTIONS.map((opt) => (
                <TabsTrigger key={opt.value} value={opt.value}>
                  {opt.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <PeriodNavigatorPopover
            filter={filter}
            onChange={(nextTime) => onChange({ ...filter, ...nextTime })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && overview && (
            <Link
              to={ordersDrilldownUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 tabular-nums"
            >
              <span>Xem {overview.kpis.totalOrders.toLocaleString('vi-VN')} đơn</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          {hasAnyFilter && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onChange({
                  ...createDefaultTimeFilter(),
                  branchId: 'ALL',
                  utmSource: 'ALL',
                  category: 'ALL',
                  segment: 'ALL',
                })
              }
              className="h-9 min-h-9 rounded-lg px-3 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Đặt lại
            </Button>
          )}
          <ExportMenu
            disabled={!overview}
            onCsv={handleExportFullReport}
            onExcel={async () => {
              if (!overview) return;
              const { exportOverview } = await import('../utils/excelExport');
              const dimensions = [
                selectedCategoryLabel, filter.branchId === 'ALL' ? 'Tất cả chi nhánh' : selectedBranchName,
                selectedUtmLabel, selectedSegmentLabel,
              ].join('   •   ');
              await exportOverview(overview, formatPeriodLabel(filter), dimensions,
                `beokie-doanh-thu-${filter.startDate}-${filter.endDate}`);
            }}
          />
        </div>
      </div>

      {/* Row 2: 4 Analytical Dimension Filters */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          value={categoryValue}
          disabled={!canFilterCategory}
          onValueChange={(val) => onChange({ ...filter, category: val })}
        >
          <SelectTrigger aria-label="Lọc theo danh mục sản phẩm và dịch vụ">
            <span className="flex items-center gap-2 truncate">
              <Tag className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <SelectValue placeholder="Tất cả danh mục" />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả danh mục</SelectItem>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Sản phẩm</SelectLabel>
              {PRODUCT_CAT_KEYS.map((key) => (
                <SelectItem key={key} value={key}>
                  {CATEGORY_LABELS[key]}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Dịch vụ Spa &amp; Thú y</SelectLabel>
              {SERVICE_CAT_KEYS.map((key) => (
                <SelectItem key={key} value={key}>
                  {CATEGORY_LABELS[key]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <Select
          value={filter.utmSource}
          onValueChange={(val) => onChange({ ...filter, utmSource: val })}
        >
          <SelectTrigger aria-label="Lọc theo kênh Marketing UTM">
            <span className="flex items-center gap-2 truncate">
              <Share2 className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <SelectValue placeholder="Tất cả kênh UTM" />
            </span>
          </SelectTrigger>
          <SelectContent>
            {[...utmOptions].map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filter.branchId}
          onValueChange={(val) => onChange({ ...filter, branchId: val })}
        >
          <SelectTrigger aria-label="Lọc theo chi nhánh">
            <span className="flex items-center gap-2 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <SelectValue placeholder="Tất cả chi nhánh" />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả chi nhánh</SelectItem>
            <SelectItem value={UNASSIGNED_BRANCH}>{UNASSIGNED_BRANCH_LABEL}</SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>
                {branch.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={segmentValue}
          disabled={!canFilterCategory}
          onValueChange={(val) => onChange({ ...filter, segment: val as AnalyticsOrderSegment })}
        >
          <SelectTrigger aria-label="Lọc theo loại đơn O2O">
            <span className="flex items-center gap-2 truncate">
              <Layers className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <SelectValue placeholder="Tất cả loại đơn O2O" />
            </span>
          </SelectTrigger>
          <SelectContent>
            {SEGMENT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Row 3: Active Cross-Filter Pills */}
      {hasCrossChips && (
        <div className="flex flex-wrap items-center gap-2 border-t border-surface-border pt-2.5 text-xs">
          <span className="font-medium text-ink-muted">Đang lọc chéo:</span>
          {categoryValue !== 'ALL' && (
            <button
              type="button"
              onClick={() => onChange({ ...filter, category: 'ALL' })}
              aria-label={`Xóa lọc danh mục ${selectedCategoryLabel}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <span>Danh mục: {selectedCategoryLabel}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {filter.utmSource !== 'ALL' && (
            <button
              type="button"
              onClick={() => onChange({ ...filter, utmSource: 'ALL' })}
              aria-label={`Xóa lọc kênh ${selectedUtmLabel}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <span>Kênh: {selectedUtmLabel}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {filter.branchId !== 'ALL' && (
            <button
              type="button"
              onClick={() => onChange({ ...filter, branchId: 'ALL' })}
              aria-label={`Xóa lọc chi nhánh ${selectedBranchName}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <span>Chi nhánh: {selectedBranchName}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {segmentValue !== 'ALL' && (
            <button
              type="button"
              onClick={() => onChange({ ...filter, segment: 'ALL' })}
              aria-label={`Xóa lọc loại đơn ${selectedSegmentLabel}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <span>Loại đơn: {selectedSegmentLabel}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        Đang xem dữ liệu {formatPeriodLabel(filter)}, {selectedCategoryLabel},{' '}
        {filter.branchId === 'ALL' ? 'tất cả chi nhánh' : selectedBranchName},{' '}
        {filter.utmSource === 'ALL' ? 'tất cả kênh UTM' : selectedUtmLabel},{' '}
        {selectedSegmentLabel}.
      </p>
    </div>
  );
}
