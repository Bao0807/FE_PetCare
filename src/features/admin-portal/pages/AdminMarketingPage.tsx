import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Copy, Link2, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, Input, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { formatDateTimeVi } from '@common/utils';
import { adminService } from '@services/admin.service';

const PRESET_CAMPAIGNS = [
  { channel: 'Facebook Ads', query: '?utm_source=facebook&utm_medium=cpc&utm_campaign=combo_spa_thang_12' },
  { channel: 'TikTok Video', query: '?utm_source=tiktok&utm_medium=social&utm_campaign=combo_spa_thang_12' },
  { channel: 'Email Nhắc lịch', query: '?utm_source=email&utm_medium=retention&utm_campaign=pet_care_reminder' },
  { channel: 'Affiliate Cộng tác viên', query: '?ref=PET_MINH99&utm_source=affiliate&utm_medium=referral' },
];

export default function AdminMarketingPage() {
  const queryClient = useQueryClient();
  const [eventFilter, setEventFilter] = useState('ALL');
  const [utmFilter, setUtmFilter] = useState('ALL');

  const {
    data: events = [],
    isLoading: isLoadingEvents,
    isFetching: isRefreshingEvents,
    refetch: refetchEvents,
  } = useQuery({
    queryKey: ['admin-tracking-events'],
    queryFn: () => adminService.getTrackingEvents({ limit: 100 }),
  });

  const clearMutation = useMutation({
    mutationFn: () => adminService.clearTrackingEvents(),
    onSuccess: () => {
      queryClient.setQueryData(['admin-tracking-events'], []);
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      toast.info('Đã xóa nhật ký sự kiện hành vi trên hệ thống.');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa nhật ký sự kiện.');
    },
  });

  // Custom UTM builder state
  const [landingPath, setLandingPath] = useState<string>(ROUTES.CAMPAIGN_COMBO);
  const [utmSource, setUtmSource] = useState('facebook');
  const [utmMedium, setUtmMedium] = useState('cpc');
  const [utmCampaign, setUtmCampaign] = useState('noel_petcare_2026');
  const [refCode, setRefCode] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fe-pet-care.vercel.app';

  const generatedUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set('utm_source', utmSource.trim());
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    if (utmCampaign.trim()) params.set('utm_campaign', utmCampaign.trim());
    if (refCode.trim()) params.set('ref', refCode.trim().toUpperCase());
    const q = params.toString();
    return `${origin}${landingPath}${q ? `?${q}` : ''}`;
  }, [landingPath, origin, refCode, utmCampaign, utmMedium, utmSource]);

  const copyText = async (url: string) => {
    await navigator.clipboard.writeText(url);
    toast.success('Đã sao chép liên kết chiến dịch UTM!');
  };

  const uniqueEventNames = useMemo(
    () => [...new Set(events.map((e) => e.eventName))],
    [events]
  );

  const uniqueUtms = useMemo(
    () => [...new Set(events.map((e) => e.utmSource))],
    [events]
  );

  const filteredEvents = useMemo(
    () =>
      events.filter((evt) => {
        if (eventFilter !== 'ALL' && evt.eventName !== eventFilter) return false;
        if (utmFilter !== 'ALL' && evt.utmSource !== utmFilter) return false;
        return true;
      }),
    [eventFilter, events, utmFilter]
  );

  const handleClearLogs = () => {
    clearMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <SeoHead title="Marketing UTM & Nhật ký Sự kiện — PetCare Admin" description="Quản lý UTM và tracking." noIndex />

      {/* Custom UTM Builder */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Link2 className="w-5 h-5 text-ink" />
          <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
            Trình tạo liên kết Chiến dịch UTM &amp; Affiliate
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <label htmlFor="utm-landing-path" className="block text-xs font-semibold text-ink">Trang đích</label>
            <select
              id="utm-landing-path"
              name="landingPath"
              value={landingPath}
              onChange={(e) => setLandingPath(e.target.value)}
              className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm text-ink focus:border-ink focus:outline-none"
            >
              <option value={ROUTES.CAMPAIGN_COMBO}>Landing Combo Ưu đãi</option>
              <option value={ROUTES.BOOKING}>Trang Đặt lịch Spa</option>
              <option value={ROUTES.PRODUCTS}>Cửa hàng Sản phẩm</option>
              <option value={ROUTES.HOME}>Trang chủ PetCare</option>
            </select>
          </div>
          <Input id="utm-source" name="utmSource" label="utm_source" value={utmSource} onChange={(e) => setUtmSource(e.target.value)} />
          <Input id="utm-medium" name="utmMedium" label="utm_medium" value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} />
          <Input id="utm-campaign" name="utmCampaign" label="utm_campaign" value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} />
          <Input
            id="utm-ref"
            name="refCode"
            label="Mã CTV (ref)"
            placeholder="VD: PET_MINH99"
            value={refCode}
            onChange={(e) => setRefCode(e.target.value)}
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-surface-border bg-surface-subtle p-3">
          <code className="flex-1 break-all sm:truncate font-mono text-xs text-ink">{generatedUrl}</code>
          <Button variant="cta" size="sm" onClick={() => copyText(generatedUrl)} className="shrink-0">
            <Copy className="w-3.5 h-3.5" /> Sao chép URL
          </Button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 pt-1">
          {PRESET_CAMPAIGNS.map((item) => (
            <div
              key={item.channel}
              className="flex items-center justify-between gap-2 rounded-xl border border-surface-border bg-white p-3 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-ink">{item.channel}</div>
                <code className="block truncate text-ink-muted">{item.query}</code>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyText(`${origin}${ROUTES.CAMPAIGN_COMBO}${item.query}`)}
                className="shrink-0"
              >
                <Copy className="w-3.5 h-3.5" /> Sao chép
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Realtime Event Logs */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-5 h-5 text-ink" />
            <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
              Nhật ký Sự kiện Hành vi (Realtime Event Logs)
            </h2>
            <Badge variant="neutral">{filteredEvents.length} sự kiện</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="marketing-event-filter"
              name="eventFilter"
              aria-label="Lọc theo tên sự kiện"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="h-9 rounded-xl border border-surface-strong bg-white px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
            >
              <option value="ALL">Mọi sự kiện</option>
              {uniqueEventNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              id="marketing-utm-filter"
              name="utmFilter"
              aria-label="Lọc theo nguồn UTM"
              value={utmFilter}
              onChange={(e) => setUtmFilter(e.target.value)}
              className="h-9 rounded-xl border border-surface-strong bg-white px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
            >
              <option value="ALL">Mọi nguồn UTM</option>
              {uniqueUtms.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refetchEvents()}
              disabled={isRefreshingEvents}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingEvents ? 'animate-spin' : ''}`} /> Làm mới
            </Button>
            {events.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearLogs}
                disabled={clearMutation.isPending}
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa log
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {isLoadingEvents ? (
            <div className="py-8 text-center text-sm text-ink-muted">
              Đang tải nhật ký sự kiện từ máy chủ...
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="py-8 text-center text-sm text-ink-muted">
              Chưa có sự kiện nào được ghi nhận. Hãy thao tác duyệt sản phẩm/đặt lịch ngoài cửa hàng để xem log realtime.
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-surface-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Sự kiện</th>
                  <th className="py-2 pr-3">Trang</th>
                  <th className="py-2 pr-3">Nguồn UTM</th>
                  <th className="py-2 pr-3">Mã CTV</th>
                  <th className="py-2">Thiết bị</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredEvents.slice(0, 30).map((evt) => (
                  <tr key={evt.eventId}>
                    <td className="py-2 pr-3 whitespace-nowrap text-ink-muted">
                      {formatDateTimeVi(evt.timestamp)}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant="neutral">{evt.eventName}</Badge>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs">{evt.pagePath}</td>
                    <td className="py-2 pr-3">{evt.utmSource}</td>
                    <td className="py-2 pr-3">{evt.refCode ?? '—'}</td>
                    <td className="py-2">{evt.deviceType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
