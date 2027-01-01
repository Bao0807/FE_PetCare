'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Monitor,
  QrCode,
  RefreshCw,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import { ROUTES } from '@common/constants';
import type { TrackingEventPayload } from '@common/types';
import { formatCurrency, formatDateTimeVi } from '@common/utils';
import { adminService } from '@services/admin.service';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  DataTable,
  EmptyState,
  ErrorState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
  TableSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type DashboardColumnDef,
} from '../components/ui';

const TARGET_PATHS = [
  { value: ROUTES.CAMPAIGN_COMBO, label: 'Landing Combo Spa Tiết kiệm' },
  { value: ROUTES.HOME, label: 'Trang chủ PetCare' },
  { value: ROUTES.PRODUCTS, label: 'Cửa hàng Sản phẩm' },
  { value: ROUTES.SERVICES, label: 'Danh mục Dịch vụ' },
  { value: ROUTES.BOOKING, label: 'Đặt lịch Spa & Khám' },
];

const CHANNEL_PRESETS = [
  { label: 'Facebook Ads', source: 'facebook', medium: 'cpc', campaign: 'spa_combo_dec' },
  { label: 'TikTok Video', source: 'tiktok', medium: 'short_video', campaign: 'grooming_viral' },
  { label: 'Google SEO', source: 'google_seo', medium: 'organic', campaign: 'pet_spa_hcm' },
  { label: 'Email Nhắc lịch', source: 'email', medium: 'crm_reminder', campaign: 'vaccine_cycle' },
  { label: 'Affiliate CTV', source: 'affiliate', medium: 'referral', campaign: 'ctv_partner' },
];

const EVENT_OPTIONS = [
  { value: 'ALL', label: 'Tất cả sự kiện' },
  { value: 'page_view', label: 'page_view' },
  { value: 'product_view', label: 'product_view' },
  { value: 'service_view', label: 'service_view' },
  { value: 'branch_locate', label: 'branch_locate' },
  { value: 'select_timeslot', label: 'select_timeslot' },
  { value: 'click_cross_sell', label: 'click_cross_sell' },
  { value: 'add_to_cart', label: 'add_to_cart' },
  { value: 'apply_voucher', label: 'apply_voucher' },
  { value: 'begin_checkout', label: 'begin_checkout' },
  { value: 'purchase', label: 'purchase' },
  { value: 'affiliate_click', label: 'affiliate_click' },
];

export default function MarketingPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'builder' | 'logs'>('builder');

  // UTM Builder state
  const [landingPath, setLandingPath] = useState<string>(ROUTES.CAMPAIGN_COMBO);
  const [utmSource, setUtmSource] = useState('facebook');
  const [utmMedium, setUtmMedium] = useState('cpc');
  const [utmCampaign, setUtmCampaign] = useState('spa_combo_dec');
  const [refCode, setRefCode] = useState('');
  const [copied, setCopied] = useState(false);

  // Tracking Log filter state
  const [eventName, setEventName] = useState('ALL');
  const [logUtmSource, setLogUtmSource] = useState('ALL');
  const [limit, setLimit] = useState<number>(100);

  const generatedUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://petcare.example.com';
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set('utm_source', utmSource.trim());
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    if (utmCampaign.trim()) params.set('utm_campaign', utmCampaign.trim());
    if (refCode.trim()) params.set('ref', refCode.trim().toUpperCase());
    const qs = params.toString();
    return qs ? `${origin}${landingPath}?${qs}` : `${origin}${landingPath}`;
  }, [landingPath, utmSource, utmMedium, utmCampaign, refCode]);

  const eventsQuery = useQuery({
    queryKey: ['admin-tracking-events', eventName, logUtmSource, limit],
    queryFn: () =>
      adminService.getTrackingEvents({
        eventName: eventName === 'ALL' ? undefined : eventName,
        utmSource: logUtmSource === 'ALL' ? undefined : logUtmSource,
        limit,
      }),
    enabled: activeTab === 'logs',
  });

  const clearMutation = useMutation({
    mutationFn: () => adminService.clearTrackingEvents(),
    onSuccess: () => {
      toast.success('Đã xóa toàn bộ nhật ký tracking.');
      void queryClient.invalidateQueries({ queryKey: ['admin-tracking-events'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa nhật ký.'),
  });

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      toast.success('Đã sao chép đường dẫn chiến dịch UTM.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Trình duyệt không hỗ trợ sao chép tự động.');
    }
  };

  const columns: DashboardColumnDef<TrackingEventPayload>[] = [
    {
      accessorKey: 'timestamp',
      header: 'Thời gian',
      cell: ({ row }) => (
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">
          {formatDateTimeVi(row.original.timestamp)}
        </span>
      ),
    },
    {
      accessorKey: 'eventName',
      header: 'Sự kiện',
      cell: ({ row }) => {
        const evt = row.original;
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-semibold text-ink">{evt.eventName}</span>
              {evt.isSuspicious && (
                <StatusBadge
                  tone="rose"
                  icon={<AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                >
                  Nghi vấn click ảo
                </StatusBadge>
              )}
            </div>
            <p className="font-mono text-[11px] text-ink-subtle truncate max-w-[180px]">
              Phiên: {evt.sessionId}
            </p>
          </div>
        );
      },
    },
    {
      accessorKey: 'pagePath',
      header: 'Trang đích',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-ink-body">{row.original.pagePath}</span>
      ),
    },
    {
      accessorKey: 'utmSource',
      header: 'UTM / CTV',
      cell: ({ row }) => {
        const evt = row.original;
        return (
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-ink">
              {evt.utmSource || 'direct'}
              {evt.utmMedium ? ` / ${evt.utmMedium}` : ''}
            </p>
            {(evt.utmCampaign || evt.refCode) && (
              <p className="text-ink-muted">
                {evt.utmCampaign} {evt.refCode ? `· Ref: ${evt.refCode}` : ''}
              </p>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'deviceType',
      header: 'Thiết bị',
      cell: ({ row }) => {
        const dev = row.original.deviceType;
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-body">
            {dev === 'mobile' ? (
              <Smartphone className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            ) : dev === 'tablet' ? (
              <Tablet className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            ) : (
              <Monitor className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            )}
            <span>{dev}</span>
          </span>
        );
      },
    },
    {
      accessorKey: 'value',
      header: 'Giá trị',
      meta: { align: 'right' },
      cell: ({ row }) =>
        row.original.value ? (
          <span className="font-semibold text-ink tabular-nums">
            {formatCurrency(row.original.value)}
          </span>
        ) : (
          <span className="text-xs text-ink-subtle">—</span>
        ),
    },
  ];

  const events = eventsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'builder' | 'logs')}>
        <TabsList variant="underline" aria-label="Công cụ chiến dịch và nhật ký tracking">
          <TabsTrigger variant="underline" value="builder">
            <QrCode className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Tạo Link UTM &amp; QR</span>
          </TabsTrigger>
          <TabsTrigger variant="underline" value="logs">
            <Activity className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Nhật ký Sự kiện Tracking</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="builder" className="grid gap-6 lg:grid-cols-5">
          <section
            aria-label="Cấu hình tham số UTM"
            className="lg:col-span-3 rounded-xl border border-surface-border bg-white p-5 space-y-5"
          >
            <div className="space-y-2">
              <h2 className="font-serif text-base sm:text-lg font-semibold text-ink">
                Mẫu cấu hình nhanh theo kênh
              </h2>
              <div className="flex flex-wrap gap-2">
                {CHANNEL_PRESETS.map((preset) => (
                  <button
                    key={preset.source}
                    type="button"
                    onClick={() => {
                      setUtmSource(preset.source);
                      setUtmMedium(preset.medium);
                      setUtmCampaign(preset.campaign);
                    }}
                    className="rounded-lg border border-surface-border bg-surface-subtle/60 px-3 py-1.5 text-xs font-medium text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Trang đích (Landing URL)</span>
                <Select value={landingPath} onValueChange={setLandingPath}>
                  <SelectTrigger aria-label="Chọn trang đích chiến dịch">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TARGET_PATHS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label} ({p.value})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="utm-source" className="text-xs font-semibold text-ink-body">
                    utm_source *
                  </label>
                  <input
                    id="utm-source"
                    value={utmSource}
                    onChange={(e) => setUtmSource(e.target.value)}
                    placeholder="facebook, tiktok, google_seo..."
                    className="h-9 w-full rounded-lg border border-surface-border px-3 font-mono text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="utm-medium" className="text-xs font-semibold text-ink-body">
                    utm_medium
                  </label>
                  <input
                    id="utm-medium"
                    value={utmMedium}
                    onChange={(e) => setUtmMedium(e.target.value)}
                    placeholder="cpc, referral, organic..."
                    className="h-9 w-full rounded-lg border border-surface-border px-3 font-mono text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="utm-campaign" className="text-xs font-semibold text-ink-body">
                    utm_campaign
                  </label>
                  <input
                    id="utm-campaign"
                    value={utmCampaign}
                    onChange={(e) => setUtmCampaign(e.target.value)}
                    placeholder="spa_combo_dec"
                    className="h-9 w-full rounded-lg border border-surface-border px-3 font-mono text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="utm-ref" className="text-xs font-semibold text-ink-body">
                    Mã giới thiệu CTV (ref)
                  </label>
                  <input
                    id="utm-ref"
                    value={refCode}
                    onChange={(e) => setRefCode(e.target.value)}
                    placeholder="VD: PET_MINH"
                    className="h-9 w-full rounded-lg border border-surface-border px-3 font-mono text-sm uppercase focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
            </div>
          </section>

          <section
            aria-label="Kết quả đường dẫn và mã QR"
            className="lg:col-span-2 flex flex-col justify-between rounded-xl border border-surface-border bg-white p-5 space-y-5"
          >
            <div className="space-y-4">
              <h2 className="flex items-center gap-2 font-serif text-base sm:text-lg font-semibold text-ink">
                <Link2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Đường dẫn &amp; Mã QR Chiến dịch
              </h2>
              <div className="flex justify-center rounded-xl border border-surface-border bg-surface-subtle/40 p-5">
                <QRCodeSVG
                  value={generatedUrl}
                  size={156}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#111111"
                  title="Mã QR liên kết chiến dịch UTM PetCare"
                />
              </div>
              <div className="rounded-lg border border-surface-border bg-surface-subtle p-3">
                <p className="break-all font-mono text-xs text-ink-body">{generatedUrl}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="cta"
                size="sm"
                onClick={() => void handleCopyUrl()}
                className="flex-1 rounded-lg"
              >
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? 'Đã sao chép' : 'Sao chép link UTM'}
              </Button>

              <a
                href={generatedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Mở thử
              </a>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="logs" className="space-y-5">
          <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <Select value={eventName} onValueChange={setEventName}>
                <SelectTrigger aria-label="Lọc theo tên sự kiện">
                  <SelectValue placeholder="Tất cả sự kiện" />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_OPTIONS.map((evt) => (
                    <SelectItem key={evt.value} value={evt.value}>
                      {evt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={logUtmSource} onValueChange={setLogUtmSource}>
                <SelectTrigger aria-label="Lọc theo nguồn UTM">
                  <SelectValue placeholder="Tất cả nguồn UTM" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả nguồn UTM</SelectItem>
                  <SelectItem value="facebook">facebook</SelectItem>
                  <SelectItem value="google_seo">google_seo</SelectItem>
                  <SelectItem value="tiktok">tiktok</SelectItem>
                  <SelectItem value="affiliate">affiliate</SelectItem>
                  <SelectItem value="email">email</SelectItem>
                  <SelectItem value="direct">direct</SelectItem>
                </SelectContent>
              </Select>

              <Select value={String(limit)} onValueChange={(v) => setLimit(Number(v))}>
                <SelectTrigger aria-label="Giới hạn dòng hiển thị">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="50">50 sự kiện gần nhất</SelectItem>
                  <SelectItem value="100">100 sự kiện gần nhất</SelectItem>
                  <SelectItem value="200">200 sự kiện gần nhất</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void eventsQuery.refetch()}
                isLoading={eventsQuery.isFetching}
                className="h-9 min-h-9 rounded-lg px-3.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Làm mới
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={events.length === 0 || clearMutation.isPending}
                    className="h-9 min-h-9 rounded-lg px-3.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Xóa nhật ký
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Xác nhận xóa nhật ký sự kiện</AlertDialogTitle>
                    <AlertDialogDescription>
                      Toàn bộ dữ liệu event tracking thu thập sẽ bị xóa khỏi hệ thống lưu trữ tạm.
                      Thao tác này không thể hoàn tác.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Hủy bỏ</AlertDialogCancel>
                    <AlertDialogAction onClick={() => clearMutation.mutate()}>
                      Xác nhận xóa
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          {eventsQuery.isError ? (
            <ErrorState
              title="Không thể tải nhật ký tracking"
              message={
                eventsQuery.error instanceof Error
                  ? eventsQuery.error.message
                  : 'Lỗi kết nối máy chủ.'
              }
              onRetry={() => void eventsQuery.refetch()}
            />
          ) : eventsQuery.isLoading ? (
            <TableSkeleton rows={8} />
          ) : (
            <DataTable
              data={events}
              columns={columns}
              caption="Nhật ký sự kiện hành vi và nguồn UTM"
              getRowId={(e, i) => e.eventId || `${e.sessionId}_${i}`}
              emptyState={
                <EmptyState
                  title="Chưa ghi nhận sự kiện tracking"
                  description="Thử tương tác trên cửa hàng hoặc điều chỉnh bộ lọc sự kiện."
                />
              }
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
