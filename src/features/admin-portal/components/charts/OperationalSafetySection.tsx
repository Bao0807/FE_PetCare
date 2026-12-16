import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@common/components';
import type { AdminAnalyticsOverview, SafetyAlertItem } from '@common/types';
import { cn, formatDateTimeVi } from '@common/utils';

interface OperationalSafetySectionProps {
  safety: AdminAnalyticsOverview['safety'];
}

const CATEGORY_LABELS: Record<SafetyAlertItem['category'], string> = {
  PAYMENT: 'Thanh toán',
  CANCEL: 'Hủy lịch',
  CLICK_FRAUD: 'Chống spam',
  AUTH: 'Bảo mật',
};

type ChartSeriesFilter = 'ALL' | 'failedPayments' | 'cancelledOrders' | 'suspiciousClicks';
type AlertTab = 'ALL' | 'ACTION' | 'AUTO';

const PAYMENT_FAIL_THRESHOLD = 8;
const CANCEL_THRESHOLD = 8;

export function OperationalSafetySection({ safety }: OperationalSafetySectionProps) {
  const [seriesFilter, setSeriesFilter] = useState<ChartSeriesFilter>('ALL');
  const [alertTab, setAlertTab] = useState<AlertTab>('ALL');

  const paymentBreached = safety.paymentFailRatePct >= PAYMENT_FAIL_THRESHOLD;
  const cancelBreached = safety.abnormalCancelRatePct >= CANCEL_THRESHOLD;
  const breachedCount = (paymentBreached ? 1 : 0) + (cancelBreached ? 1 : 0);

  const actionAlerts = useMemo(
    () => safety.recentAlerts.filter((a) => a.severity === 'danger' || a.severity === 'warning'),
    [safety.recentAlerts]
  );

  const visibleAlerts = useMemo(() => {
    if (alertTab === 'ACTION') return actionAlerts;
    if (alertTab === 'AUTO') return safety.recentAlerts.filter((a) => a.severity === 'neutral');
    return safety.recentAlerts;
  }, [actionAlerts, alertTab, safety.recentAlerts]);

  return (
    <Card className="space-y-6">
      {/* Clean Header — Single subtle status dot instead of loud green pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
          An toàn Vận hành &amp; Kiểm soát Rủi ro
        </h2>

        <div className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-white px-3 py-1 text-xs font-medium text-ink">
          <span
            className={cn(
              'h-2 w-2 rounded-full shrink-0',
              breachedCount > 0 ? 'bg-red-600' : 'bg-emerald-700'
            )}
            aria-hidden="true"
          />
          <span>
            {breachedCount > 0
              ? `${breachedCount} chỉ số vượt ngưỡng an toàn`
              : `Ổn định · ${actionAlerts.length} mục lưu ý`}
          </span>
        </div>
      </div>

      {/* Monochrome Metric Strip (Hairline dividers, color ONLY when threshold breached) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-surface-border divide-y lg:divide-y-0 lg:divide-x divide-surface-border">
        <div className="py-3.5 pr-4 space-y-1">
          <div className="text-xs font-medium text-ink-muted">Lỗi thanh toán VNPay</div>
          <div
            className={cn(
              'font-heading text-2xl font-bold tracking-tight',
              paymentBreached ? 'text-red-600' : 'text-ink'
            )}
          >
            {safety.paymentFailRatePct}%
          </div>
          <div className={cn('text-[11px]', paymentBreached ? 'font-semibold text-red-600' : 'text-ink-muted')}>
            {paymentBreached
              ? `Vượt ngưỡng cho phép (>= ${PAYMENT_FAIL_THRESHOLD}%)`
              : `Trong ngưỡng an toàn (< ${PAYMENT_FAIL_THRESHOLD}%)`}
          </div>
        </div>

        <div className="py-3.5 pl-4 lg:px-5 space-y-1">
          <div className="text-xs font-medium text-ink-muted">Tỷ lệ hủy đơn / lịch</div>
          <div
            className={cn(
              'font-heading text-2xl font-bold tracking-tight',
              cancelBreached ? 'text-red-600' : 'text-ink'
            )}
          >
            {safety.abnormalCancelRatePct}%
          </div>
          <div className={cn('text-[11px]', cancelBreached ? 'font-semibold text-red-600' : 'text-ink-muted')}>
            {cancelBreached ? 'Hủy tăng cao bất thường' : 'Trong ngưỡng · Đã tự hoàn slot'}
          </div>
        </div>

        <div className="py-3.5 pr-4 lg:px-5 space-y-1">
          <div className="text-xs font-medium text-ink-muted">Click Affiliate spam</div>
          <div className="font-heading text-2xl font-bold tracking-tight text-ink">
            {safety.blockedClicks}
          </div>
          <div className="text-[11px] text-ink-muted">Đã tự chặn, không tính hoa hồng</div>
        </div>

        <div className="py-3.5 pl-4 lg:pl-5 space-y-1">
          <div className="text-xs font-medium text-ink-muted">Tạm khóa đăng nhập sai</div>
          <div className="font-heading text-2xl font-bold tracking-tight text-ink">
            {safety.authAnomalies}
          </div>
          <div className="text-[11px] text-ink-muted">Tự khóa 15 phút khi sai 5 lần</div>
        </div>
      </div>

      {/* Bottom Split: Minimalist Trend Line + Clean Audit Log */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-ink">Biến động sự cố theo tháng</div>
            <div className="inline-flex flex-wrap gap-1">
              {(
                [
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'failedPayments', label: 'Lỗi TT' },
                  { id: 'cancelledOrders', label: 'Hủy' },
                  { id: 'suspiciousClicks', label: 'Spam' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSeriesFilter(opt.id)}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer',
                    seriesFilter === opt.id
                      ? 'border-primary bg-white text-primary shadow-sm'
                      : 'border-transparent text-ink-muted hover:bg-surface-subtle hover:text-ink'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={safety.monthlyTrend} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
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
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E7EB',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#111111',
                    boxShadow: '0 8px 20px -6px rgba(0,0,0,0.1)',
                  }}
                />
                {(seriesFilter === 'ALL' || seriesFilter === 'failedPayments') && (
                  <Line
                    type="monotone"
                    dataKey="failedPayments"
                    name="Lỗi thanh toán"
                    stroke="#DC2626"
                    strokeWidth={2.25}
                    dot={{ r: 3, fill: '#DC2626', strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                )}
                {(seriesFilter === 'ALL' || seriesFilter === 'cancelledOrders') && (
                  <Line
                    type="monotone"
                    dataKey="cancelledOrders"
                    name="Đơn / lịch hủy"
                    stroke="#71717A"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#71717A', strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                )}
                {(seriesFilter === 'ALL' || seriesFilter === 'suspiciousClicks') && (
                  <Line
                    type="monotone"
                    dataKey="suspiciousClicks"
                    name="Click spam đã chặn"
                    stroke="#111111"
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                    dot={{ r: 2.5, fill: '#111111', strokeWidth: 0 }}
                    activeDot={{ r: 4.5 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-red-600 inline-block" /> Lỗi thanh toán
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-zinc-500 inline-block" /> Đơn / lịch hủy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 border-t-2 border-dashed border-ink inline-block" /> Click spam đã chặn
            </span>
          </div>
        </div>

        {/* Plain-Language Owner Audit Log (Subtle status dots, neutral outlined tags) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-ink">Diễn biến vận hành gần đây</div>
            <div className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: 'ALL', label: `Tất cả (${safety.recentAlerts.length})` },
                  { id: 'ACTION', label: `Cần chú ý (${actionAlerts.length})` },
                  {
                    id: 'AUTO',
                    label: `Đã tự xử lý (${safety.recentAlerts.length - actionAlerts.length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAlertTab(tab.id)}
                  className={cn(
                    'rounded-md px-2.5 py-1 transition-colors cursor-pointer',
                    alertTab === tab.id ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-surface-border border-t border-surface-border">
            {visibleAlerts.map((alert) => {
              const dotClass =
                alert.severity === 'danger'
                  ? 'bg-red-600'
                  : alert.severity === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-zinc-300';
              const statusText =
                alert.severity === 'danger'
                  ? 'Cần kiểm tra'
                  : alert.severity === 'warning'
                    ? 'Lưu ý'
                    : 'Đã tự xử lý';

              return (
                <div
                  key={alert.id}
                  className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 py-3 text-xs"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={cn('mt-1.5 h-2 w-2 rounded-full shrink-0', dotClass)}
                      aria-hidden="true"
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{alert.title}</span>
                        <span className="rounded border border-surface-border bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                          {CATEGORY_LABELS[alert.category]}
                        </span>
                        <span
                          className={cn(
                            'text-[11px] font-medium',
                            alert.severity === 'danger'
                              ? 'text-red-600'
                              : alert.severity === 'warning'
                                ? 'text-amber-600'
                                : 'text-ink-muted'
                          )}
                        >
                          · {statusText}
                        </span>
                      </div>
                      <p className="text-ink-muted leading-relaxed">{alert.detail}</p>
                    </div>
                  </div>
                  <span className="shrink-0 pl-[18px] sm:pl-0 font-mono text-[11px] text-ink-muted">
                    {formatDateTimeVi(alert.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}
