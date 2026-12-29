import { Download, MapPin, RotateCcw, Share2, Tag, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import type {
  AdminAnalyticsOverview,
  AnalyticsFilter,
  AnalyticsRange,
  Branch,
  BranchDistributionItem,
  CategoryMixItem,
  CustomerRetentionPoint,
  FulfillmentMonthPoint,
  MonthlyChannelPoint,
  RevenuePeriodComparePoint,
  TopPerformerItem,
  WeekdayRevenuePoint,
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
import { CATEGORY_LABELS, getCategoryLabel } from '../utils/analyticsAugmenter';
import { exportCsvFile } from '../utils/csvExport';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '30d', label: '30 ngày' },
  { value: '90d', label: '90 ngày' },
  { value: '180d', label: '180 ngày' },
  { value: 'all', label: 'Tất cả' },
];

const UTM_OPTIONS = [
  { value: 'ALL', label: 'Tất cả kênh UTM' },
  { value: 'facebook', label: 'Facebook Ads' },
  { value: 'google_seo', label: 'Google SEO' },
  { value: 'tiktok', label: 'TikTok Video' },
  { value: 'affiliate', label: 'Affiliate CTV' },
  { value: 'email', label: 'Email Nhắc lịch' },
  { value: 'direct', label: 'Truy cập trực tiếp' },
];

const PRODUCT_CAT_KEYS = ['FOOD', 'ACCESSORY', 'HYGIENE', 'HEALTH', 'TOY'] as const;
const SERVICE_CAT_KEYS = ['SPA', 'GROOMING', 'VET_CHECKUP', 'VACCINATION', 'HOTEL'] as const;

interface FilterBarProps {
  filter: AnalyticsFilter;
  branches: Branch[];
  overview?: AdminAnalyticsOverview;
  slowProducts?: TopPerformerItem[];
  categoryMix?: CategoryMixItem[];
  branchDistribution?: BranchDistributionItem[];
  weekdayRevenue?: WeekdayRevenuePoint[];
  fulfillmentSla?: FulfillmentMonthPoint[];
  customerRetention?: CustomerRetentionPoint[];
  revenueComparison?: RevenuePeriodComparePoint[];
  monthlyChannelTrend?: MonthlyChannelPoint[];
  canFilterCategory?: boolean;
  onChange: (next: AnalyticsFilter) => void;
}

export function FilterBar({
  filter,
  branches,
  overview,
  slowProducts = [],
  categoryMix = [],
  branchDistribution = [],
  weekdayRevenue = [],
  fulfillmentSla = [],
  customerRetention = [],
  revenueComparison = [],
  monthlyChannelTrend = [],
  canFilterCategory = true,
  onChange,
}: FilterBarProps) {
  const categoryValue = filter.category ?? 'ALL';
  const hasCrossFilter =
    filter.branchId !== 'ALL' ||
    filter.utmSource !== 'ALL' ||
    categoryValue !== 'ALL' ||
    Boolean(filter.selectedMonth);

  const selectedBranchName =
    branches.find((b) => b.id === filter.branchId)?.name ?? filter.branchId;
  const selectedUtmLabel =
    UTM_OPTIONS.find((u) => u.value === filter.utmSource)?.label ?? filter.utmSource;
  const selectedCategoryLabel = getCategoryLabel(categoryValue);

  const handleExportFullReport = () => {
    if (!overview) {
      toast.info('Dữ liệu đang tải, vui lòng thử lại sau giây lát.');
      return;
    }

    const rows: Array<Array<string | number>> = [
      ['KPI', 'Tổng doanh thu', '', overview.kpis.totalRevenue, 'VND'],
      ['KPI', 'Tăng trưởng doanh thu', '', overview.kpis.revenueGrowthPct, '%'],
      ['KPI', 'Tổng đơn hàng', '', overview.kpis.totalOrders, 'đơn'],
      ['KPI', 'Đơn hoàn tất', '', overview.kpis.completedOrders, 'đơn'],
      ['KPI', 'Tỷ lệ Cross-Sell', '', overview.kpis.crossSellRatePct, '%'],
      ['KPI', 'Công suất ghế TB', '', overview.kpis.avgUtilizationPct, '%'],
      ['KPI', 'CLV trung bình', '', overview.kpis.avgClv, 'VND'],
      ['An toàn', 'Tỷ lệ thanh toán lỗi', '', overview.safety.paymentFailRatePct, '%'],
      ['An toàn', 'Tỷ lệ hủy đơn', '', overview.safety.abnormalCancelRatePct, '%'],
      ['An toàn', 'Click nghi vấn bị chặn', '', overview.safety.blockedClicks, 'lượt'],
      ['An toàn', 'Cảnh báo xác thực', '', overview.safety.authAnomalies, 'sự kiện'],
    ];

    overview.funnel?.stages.forEach((stage) => {
      rows.push(['Phễu chuyển đổi', stage.key, `${stage.conversionPct}%`, stage.sessions, 'phiên']);
    });

    overview.monthlyTrend.forEach((m) => {
      rows.push([
        'Doanh thu tháng',
        m.monthKey,
        `${m.orders} đơn (${m.crossSellOrders} cross-sell)`,
        m.revenue,
        `AOV ${m.avgOrderValue}`,
      ]);
    });

    revenueComparison.forEach((r) => {
      rows.push([
        'So sánh Doanh thu',
        r.currentWindowLabel,
        `Kỳ trước (${r.previousWindowLabel}): ${r.previousRevenue}`,
        r.currentRevenue,
        `Chênh ${r.currentRevenue - r.previousRevenue}`,
      ]);
    });

    monthlyChannelTrend.forEach((c) => {
      rows.push([
        'Nguồn thu tháng',
        c.label,
        `Dịch vụ ${c.serviceRevenue}`,
        c.productRevenue,
        `${c.orders} đơn`,
      ]);
    });

    categoryMix.forEach((cat) => {
      rows.push([
        'Cơ cấu Danh mục',
        cat.label,
        `${cat.units} lượt/sp`,
        cat.revenue,
        `${cat.sharePct}%`,
      ]);
    });

    branchDistribution.forEach((br) => {
      rows.push([
        'Phân bố Chi nhánh',
        `${br.name} (${br.city})`,
        `${br.orders} đơn · công suất ${br.avgUtilizationPct}%`,
        br.revenue,
        `${br.sharePct}%`,
      ]);
    });

    weekdayRevenue.forEach((w) => {
      rows.push([
        'Doanh thu theo Thứ',
        w.dayLabel,
        `${w.orders} đơn (SP ${w.productRevenue} / DV ${w.serviceRevenue})`,
        w.productRevenue + w.serviceRevenue,
        `VNPay ${w.vnpayRevenue}`,
      ]);
    });

    fulfillmentSla.forEach((f) => {
      rows.push([
        'Fulfillment SLA',
        f.label,
        `${f.completedCount} đạt / ${f.pendingCount} chờ / ${f.cancelledCount} hủy`,
        f.total,
        `${f.slaPct}%`,
      ]);
    });

    customerRetention.forEach((r) => {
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

    slowProducts.forEach((p) => {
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
        `${u.visits} truy cập / ${u.orders} đơn`,
        u.revenue,
        `CR ${u.conversionRate}%`,
      ]);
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
      `petcare-bi-report-${filter.range}-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Nhóm chỉ số', 'Hạng mục', 'Ghi chú', 'Giá trị chính', 'Đơn vị / Phụ'],
      rows
    );
    toast.success('Đã xuất báo cáo BI tổng hợp ra tệp CSV.');
  };

  return (
    <div className="space-y-3 rounded-xl border border-surface-border bg-white p-4">
      <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Tabs
            value={filter.range}
            onValueChange={(val) =>
              onChange({
                ...filter,
                range: val as AnalyticsRange,
                selectedMonth: undefined,
              })
            }
          >
            <TabsList aria-label="Khoảng thời gian thống kê">
              {RANGE_OPTIONS.map((opt) => (
                <TabsTrigger key={opt.value} value={opt.value}>
                  {opt.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="w-full sm:w-48">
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
          </div>

          <div className="w-full sm:w-48">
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
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <Select
              value={filter.utmSource}
              onValueChange={(val) => onChange({ ...filter, utmSource: val })}
            >
              <SelectTrigger aria-label="Lọc theo kênh UTM">
                <span className="flex items-center gap-2 truncate">
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                  <SelectValue placeholder="Tất cả kênh UTM" />
                </span>
              </SelectTrigger>
              <SelectContent>
                {UTM_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasCrossFilter && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onChange({
                  range: filter.range,
                  branchId: 'ALL',
                  utmSource: 'ALL',
                  category: 'ALL',
                  selectedMonth: undefined,
                })
              }
              className="h-9 min-h-9 rounded-lg px-3 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Đặt lại lọc
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportFullReport}
            className="h-9 min-h-9 rounded-lg px-3.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Xuất CSV tổng hợp
          </Button>
        </div>
      </div>

      {hasCrossFilter && (
        <div className="flex flex-wrap items-center gap-2 border-t border-surface-border pt-2.5 text-xs">
          <span className="font-medium text-ink-muted">Đang lọc:</span>
          {filter.selectedMonth && (
            <button
              type="button"
              onClick={() => onChange({ ...filter, selectedMonth: undefined })}
              aria-label={`Xóa lọc tháng ${filter.selectedMonth}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <span>Tháng: {filter.selectedMonth}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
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
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        Đang xem dữ liệu {RANGE_OPTIONS.find((r) => r.value === filter.range)?.label},{' '}
        {selectedCategoryLabel},{' '}
        {filter.branchId === 'ALL' ? 'tất cả chi nhánh' : selectedBranchName},{' '}
        {filter.utmSource === 'ALL' ? 'tất cả kênh UTM' : selectedUtmLabel}
        {filter.selectedMonth ? `, tháng ${filter.selectedMonth}` : ''}.
      </p>
    </div>
  );
}
