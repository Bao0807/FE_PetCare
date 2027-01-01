'use client';

import { useState } from 'react';
import { Link } from '@lib/router-compat';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BellRing,
  Info,
  MousePointerClick,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ROUTES } from '@common/constants';
import type { AdminAnalyticsOverview, SafetyAlertItem, SafetyMonthlyPoint } from '@common/types';
import { formatDateTimeVi } from '@common/utils';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  EmptyState,
  StatusBadge,
  Tabs,
  TabsList,
  TabsTrigger,
  type ChartConfig,
} from '../../components/ui';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

interface OperationalSafetySectionProps {
  safety: AdminAnalyticsOverview['safety'];
  isAdmin: boolean;
}

type AlertCategoryFilter = 'ALL' | SafetyAlertItem['category'];

const SAFETY_CHART_CONFIG = {
  failedPayments: {
    label: 'Thanh toán lỗi',
    color: '#E11D48',
  },
  cancelledOrders: {
    label: 'Đơn hủy',
    color: '#D97706',
  },
  suspiciousClicks: {
    label: 'Click nghi vấn',
    color: '#0EA5E9',
  },
  authAlerts: {
    label: 'Cảnh báo xác thực',
    color: '#7C3AED',
  },
} satisfies ChartConfig;

const ALERT_FILTER_TABS: Array<{ value: AlertCategoryFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PAYMENT', label: 'Thanh toán' },
  { value: 'CANCEL', label: 'Hủy đơn' },
  { value: 'CLICK_FRAUD', label: 'Click nghi vấn' },
  { value: 'AUTH', label: 'Xác thực' },
];

function renderSeverityBadge(severity: SafetyAlertItem['severity']) {
  if (severity === 'danger') {
    return (
      <StatusBadge tone="rose" icon={<AlertOctagon className="h-3 w-3" aria-hidden="true" />}>
        Khẩn cấp
      </StatusBadge>
    );
  }
  if (severity === 'warning') {
    return (
      <StatusBadge tone="amber" icon={<AlertTriangle className="h-3 w-3" aria-hidden="true" />}>
        Cảnh báo
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="sky" icon={<Info className="h-3 w-3" aria-hidden="true" />}>
      Theo dõi
    </StatusBadge>
  );
}

export function OperationalSafetySection({
  safety,
  isAdmin,
}: OperationalSafetySectionProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [category, setCategory] = useState<AlertCategoryFilter>('ALL');

  const filteredAlerts =
    category === 'ALL'
      ? safety.recentAlerts
      : safety.recentAlerts.filter((a) => a.category === category);

  const tableData = {
    caption: 'Biến động sự cố vận hành và bảo mật',
    headers: ['Mốc thời gian', 'Thanh toán lỗi', 'Đơn hủy', 'Click nghi vấn', 'Cảnh báo xác thực'],
    rows: safety.monthlyTrend.map((m) => [
      m.label,
      m.failedPayments,
      m.cancelledOrders,
      m.suspiciousClicks,
      m.authAlerts,
    ]),
  };

  return (
    <div className="space-y-6">
      <div className="grid divide-y divide-surface-border rounded-xl border border-surface-border bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
            <span>Tỷ lệ đơn thanh toán lỗi</span>
            <AlertOctagon className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="font-serif text-2xl font-bold text-ink tabular-nums">
            {safety.totalOrders ? `${safety.paymentFailRatePct}%` : '—'}
          </p>
          <p className="text-xs text-ink-muted">
            {safety.totalOrders
              ? `${safety.failedOrders}/${safety.totalOrders} đơn · ${safety.paymentFailRatePct > 5 ? 'Vượt ngưỡng 5%' : 'Trong ngưỡng 5%'}`
              : 'Chưa có đơn trong kỳ'}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
            <span>Tỷ lệ hủy đơn</span>
            <XCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="font-serif text-2xl font-bold text-ink tabular-nums">
            {safety.totalOrders ? `${safety.abnormalCancelRatePct}%` : '—'}
          </p>
          <p className={safety.cancellationSpike ? 'text-xs font-semibold text-rose-700' : 'text-xs text-ink-muted'}>
            {safety.totalOrders ? `${safety.cancelledOrders}/${safety.totalOrders} đơn · ` : 'Chưa có đơn trong kỳ'}
            {safety.totalOrders > 0 && (safety.previousCancelRatePct === null
              ? 'Chưa có kỳ đối chiếu'
              : `${safety.cancellationSpike ? 'Tăng bất thường · ' : ''}Kỳ trước ${safety.previousCancelRatePct}%`)}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
            <span>Click nghi vấn</span>
            <MousePointerClick className="h-4 w-4 text-sky-700" aria-hidden="true" />
          </div>
          <p className="font-serif text-2xl font-bold text-ink tabular-nums">
            {safety.blockedClicks.toLocaleString('vi-VN')}
          </p>
          <p className="text-xs text-ink-muted">Lượt được đánh dấu trong kỳ</p>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
            <span>Cảnh báo xác thực</span>
            <ShieldAlert className="h-4 w-4 text-violet-700" aria-hidden="true" />
          </div>
          <p className="font-serif text-2xl font-bold text-ink tabular-nums">
            {safety.authAnomalies.toLocaleString('vi-VN')}
          </p>
          {isAdmin ? (
            <Link
              to={ROUTES.ADMIN_AUDIT_LOGS}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
            >
              Mở Nhật ký bảo mật
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          ) : (
            <p className="text-xs text-ink-muted">Tính trên toàn hệ thống trong kỳ</p>
          )}
        </div>
      </div>

      <ChartCard
        title="Biến động Sự cố Thanh toán, Hủy đơn & Bảo mật"
        icon={<Activity className="h-4 w-4 text-rose-600" />}
        infoTooltip="Tỷ lệ lỗi và hủy tính trên tổng đơn tạo trong kỳ. Cảnh báo hủy khi có ít nhất 3 đơn hủy và tỷ lệ tăng từ 10 điểm phần trăm so với kỳ trước. Nhật ký bảo mật theo thời gian trên toàn hệ thống."
        tableData={tableData}
      >
        <p className="mb-2 text-xs text-ink-muted">
          Cảnh báo khi có từ 3 đơn hủy và tỷ lệ hủy tăng ít nhất 10 điểm phần trăm so với kỳ trước.
          Nhật ký bảo mật áp dụng cho toàn hệ thống trong kỳ.
        </p>
        {safety.monthlyTrend.length === 0 ? (
          <EmptyState
            title="Chưa ghi nhận sự cố"
            description="Không có chuỗi dữ liệu bất thường trong phạm vi lọc này."
          />
        ) : (
          <ChartContainer config={SAFETY_CHART_CONFIG} className="h-72">
            <AreaChart
              data={safety.monthlyTrend}
              margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="safetyFailFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-failedPayments)" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="var(--color-failedPayments)" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="safetyCancelFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-cancelledOrders)" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="var(--color-cancelledOrders)" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="safetyClickFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-suspiciousClicks)" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="var(--color-suspiciousClicks)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="label"
                minTickGap={16}
                tick={{ fontSize: 12 }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={36}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    valueFormatter={(val) => `${Number(val).toLocaleString('vi-VN')} sự kiện`}
                    renderFooter={(payload) => {
                      const pt = payload[0]?.payload as SafetyMonthlyPoint | undefined;
                      if (!pt) return null;
                      const totalIncidents =
                        pt.failedPayments +
                        pt.cancelledOrders +
                        pt.suspiciousClicks +
                        pt.authAlerts;
                      return (
                        <span className="font-semibold text-ink tabular-nums">
                          Tổng sự cố: {totalIncidents.toLocaleString('vi-VN')}
                        </span>
                      );
                    }}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Area
                type="monotone"
                dataKey="failedPayments"
                stroke="var(--color-failedPayments)"
                strokeWidth={2.25}
                fill="url(#safetyFailFill)"
                dot={{
                  r: 3.5,
                  fill: 'var(--color-failedPayments)',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
                activeDot={{
                  r: 5.5,
                  fill: 'var(--color-failedPayments)',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={!reducedMotion}
              />
              <Area
                type="monotone"
                dataKey="cancelledOrders"
                stroke="var(--color-cancelledOrders)"
                strokeWidth={2.25}
                fill="url(#safetyCancelFill)"
                dot={{
                  r: 3.5,
                  fill: 'var(--color-cancelledOrders)',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
                activeDot={{
                  r: 5.5,
                  fill: 'var(--color-cancelledOrders)',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={!reducedMotion}
              />
              <Area
                type="monotone"
                dataKey="suspiciousClicks"
                stroke="var(--color-suspiciousClicks)"
                strokeWidth={2}
                fill="url(#safetyClickFill)"
                dot={{
                  r: 3.5,
                  fill: 'var(--color-suspiciousClicks)',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
                activeDot={{
                  r: 5.5,
                  fill: 'var(--color-suspiciousClicks)',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={!reducedMotion}
              />
              <Area
                type="monotone"
                dataKey="authAlerts"
                stroke="var(--color-authAlerts)"
                strokeWidth={2}
                fill="transparent"
                dot={{
                  r: 3.5,
                  fill: 'var(--color-authAlerts)',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
                activeDot={{
                  r: 5.5,
                  fill: 'var(--color-authAlerts)',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={!reducedMotion}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </ChartCard>

      <section
        aria-label="Cảnh báo an toàn gần đây"
        className="rounded-xl border border-surface-border bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-serif text-base sm:text-lg font-semibold text-ink">
            <BellRing className="h-4 w-4 text-amber-700" aria-hidden="true" />
            Cảnh báo vận hành gần đây
          </h2>

          <Tabs
            value={category}
            onValueChange={(v) => setCategory(v as AlertCategoryFilter)}
          >
            <TabsList aria-label="Lọc loại cảnh báo">
              {ALERT_FILTER_TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {!isAdmin ? (
          <p className="text-sm text-ink-muted">Chỉ quản trị viên được xem chi tiết cảnh báo.</p>
        ) : filteredAlerts.length === 0 ? (
          <EmptyState
            title="Chưa có cảnh báo trong danh sách này"
            description="Đối chiếu các chỉ số trong kỳ hoặc mở nhật ký để xem thêm."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-surface-border">
            {filteredAlerts.map((alert) => (
              <li
                key={alert.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {renderSeverityBadge(alert.severity)}
                    <span className="text-sm font-semibold text-ink">{alert.title}</span>
                  </div>
                  <p className="text-xs text-ink-muted">{alert.detail}</p>
                </div>
                <span className="shrink-0 text-xs text-ink-subtle tabular-nums">
                  {['payment-rate', 'cancel-spike', 'flagged-clicks'].includes(alert.id)
                    ? 'Tổng hợp trong kỳ'
                    : formatDateTimeVi(alert.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
