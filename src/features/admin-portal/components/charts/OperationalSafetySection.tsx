import { AlertTriangle, Ban, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Card } from '@common/components';
import type { AdminAnalyticsOverview } from '@common/types';
import { formatDateTimeVi } from '@common/utils';

interface OperationalSafetySectionProps {
  safety: AdminAnalyticsOverview['safety'];
}

const CATEGORY_LABELS = {
  PAYMENT: 'Thanh toán',
  CANCEL: 'Hủy đơn',
  CLICK_FRAUD: 'Click ảo',
  AUTH: 'Đăng nhập',
} as const;

export function OperationalSafetySection({ safety }: OperationalSafetySectionProps) {
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-ink">
            Giám sát An toàn Vận hành &amp; Chống gian lận
          </h2>
          <p className="text-xs text-ink-muted">
            Theo dõi tỷ lệ lỗi thanh toán VNPay, đơn hủy bất thường, click Affiliate trùng lặp và cảnh báo bảo mật đăng nhập.
          </p>
        </div>
        <Badge variant="success">
          <ShieldCheck className="w-3.5 h-3.5" /> Hệ thống bảo vệ đang bật
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Tỷ lệ lỗi thanh toán
          </div>
          <div className="font-heading text-2xl font-bold text-red-600">{safety.paymentFailRatePct}%</div>
          <div className="text-[11px] text-ink-muted">Ngưỡng an toàn &lt; 8%</div>
        </div>
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <Ban className="w-3.5 h-3.5 text-ink" /> Tỷ lệ hủy đơn / lịch
          </div>
          <div className="font-heading text-2xl font-bold text-ink">{safety.abnormalCancelRatePct}%</div>
          <div className="text-[11px] text-ink-muted">Tự hoàn trả slot trống khi hủy</div>
        </div>
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> Click Affiliate ảo đã chặn
          </div>
          <div className="font-heading text-2xl font-bold text-amber-600">{safety.blockedClicks}</div>
          <div className="text-[11px] text-ink-muted">Lọc theo IP &amp; chu kỳ 60 giây</div>
        </div>
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> Cảnh báo đăng nhập
          </div>
          <div className="font-heading text-2xl font-bold text-amber-600">{safety.authAnomalies}</div>
          <div className="text-[11px] text-ink-muted">Khóa tạm khi sai mật khẩu 5 lần</div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-ink">Xu hướng sự cố vận hành theo tháng</div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-xs bg-amber-600" /> Click ảo</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-xs bg-red-600" /> Lỗi TT</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-xs bg-zinc-600" /> Đơn hủy</span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={safety.monthlyTrend} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tickFormatter={(v: string) => v.replace('Thg ', 'T').replace('/26', '')}
                  tick={{ fill: '#52525B', fontSize: 11 }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#52525B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F7F7F8' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E7EB',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#111111',
                  }}
                />
                <Bar dataKey="suspiciousClicks" name="Click ảo chặn" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="failedPayments" name="Lỗi thanh toán" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="cancelledOrders" name="Đơn hủy" fill="#52525B" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-2">
          <div className="text-xs font-semibold text-ink">Nhật ký cảnh báo an toàn gần đây</div>
          <div className="divide-y divide-surface-border rounded-xl border border-surface-border bg-white">
            {safety.recentAlerts.map((alert) => (
              <div key={alert.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 p-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={alert.severity}>{CATEGORY_LABELS[alert.category]}</Badge>
                    <span className="font-semibold text-ink">{alert.title}</span>
                  </div>
                  <p className="text-ink-muted leading-relaxed">{alert.detail}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                  {formatDateTimeVi(alert.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
