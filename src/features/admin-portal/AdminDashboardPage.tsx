import { useState } from 'react';
import { Activity, BarChart3, Copy, ExternalLink, Link2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, Container, SeoHead } from '@common/components';
import { ROUTES, STORAGE_KEYS } from '@common/constants';
import type { TrackingEventPayload } from '@common/types';
import { formatDateTimeVi } from '@common/utils';

const DASHBOARD_URL = import.meta.env.VITE_DASHBOARD_URL || '';

const CAMPAIGN_UTM_LINKS = [
  { channel: 'Facebook Ads', query: '?utm_source=facebook&utm_medium=cpc&utm_campaign=combo_spa_thang_12' },
  { channel: 'TikTok Video', query: '?utm_source=tiktok&utm_medium=social&utm_campaign=combo_spa_thang_12' },
  { channel: 'Email Nhắc lịch', query: '?utm_source=email&utm_medium=retention&utm_campaign=pet_care_reminder' },
  { channel: 'Affiliate Cộng tác viên', query: '?ref=PET_MINH99&utm_source=affiliate&utm_medium=referral' },
];

function loadLocalEvents(): TrackingEventPayload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOCK_EVENTS);
    return raw ? (JSON.parse(raw) as TrackingEventPayload[]) : [];
  } catch {
    return [];
  }
}

export default function AdminDashboardPage() {
  const [events, setEvents] = useState<TrackingEventPayload[]>(loadLocalEvents);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://petcare-o2o.vercel.app';

  const copyLink = async (query: string) => {
    await navigator.clipboard.writeText(`${origin}${ROUTES.CAMPAIGN_COMBO}${query}`);
    toast.success('Đã sao chép liên kết chiến dịch UTM!');
  };

  return (
    <>
      <SeoHead title="Quản trị & Phân tích Hệ thống" description="Bảng điều khiển quản trị và giám sát sự kiện PetCare." noIndex />
      <Container className="py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Bảng điều khiển Quản trị &amp; Phân tích
            </h1>
            <p className="text-sm text-ink-muted">
              Theo dõi hiệu quả kinh doanh, tỷ lệ lấp đầy khung giờ, chiến dịch tiếp thị và nhật ký hành vi hệ thống.
            </p>
          </div>
          {DASHBOARD_URL && (
            <a href={DASHBOARD_URL} target="_blank" rel="noreferrer">
              <Button variant="primary" size="sm">
                Mở toàn màn hình <ExternalLink className="w-4 h-4" />
              </Button>
            </a>
          )}
        </div>

        <Card>
          {DASHBOARD_URL ? (
            <iframe
              src={DASHBOARD_URL}
              title="PetCare Analytics Dashboard"
              className="h-[680px] w-full rounded-xl border border-surface-border"
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center space-y-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-surface-border bg-surface-subtle text-ink">
                <BarChart3 className="w-7 h-7" />
              </div>
              <h2 className="font-heading text-lg font-bold text-ink">
                Chưa kết nối liên kết Báo cáo Phân tích (BI)
              </h2>
              <p className="max-w-lg text-sm text-ink-muted">
                Cấu hình biến môi trường <code>VITE_DASHBOARD_URL</code> để hiển thị trực tiếp hệ thống biểu đồ tương tác tại khu vực quản trị này.
              </p>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-ink" />
            <h2 className="font-heading text-lg font-bold text-ink">
              Liên kết Chiến dịch gắn UTM (Nội bộ Marketing)
            </h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {CAMPAIGN_UTM_LINKS.map((item) => (
              <div key={item.channel} className="flex items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-subtle p-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-ink">{item.channel}</div>
                  <code className="block truncate text-ink-muted">{item.query}</code>
                </div>
                <Button variant="secondary" size="sm" onClick={() => copyLink(item.query)} className="shrink-0">
                  <Copy className="w-3.5 h-3.5" /> Sao chép
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Activity className="w-5 h-5 text-ink" />
              <h2 className="font-heading text-lg font-bold text-ink">
                Nhật ký Sự kiện Hành vi (Realtime)
              </h2>
              <Badge variant="dark">{events.length} sự kiện gần nhất</Badge>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setEvents(loadLocalEvents())}>
              <RefreshCw className="w-4 h-4" /> Làm mới
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-surface-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Sự kiện</th>
                  <th className="py-2 pr-3">Trang</th>
                  <th className="py-2 pr-3">Nguồn UTM</th>
                  <th className="py-2 pr-3">Mã giới thiệu</th>
                  <th className="py-2">Thiết bị</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {events.slice(0, 15).map((evt) => (
                  <tr key={evt.eventId}>
                    <td className="py-2 pr-3 whitespace-nowrap text-ink-muted">{formatDateTimeVi(evt.timestamp)}</td>
                    <td className="py-2 pr-3"><Badge variant="neutral">{evt.eventName}</Badge></td>
                    <td className="py-2 pr-3 font-mono text-xs">{evt.pagePath}</td>
                    <td className="py-2 pr-3">{evt.utmSource}</td>
                    <td className="py-2 pr-3">{evt.refCode ?? '—'}</td>
                    <td className="py-2">{evt.deviceType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </Container>
    </>
  );
}
