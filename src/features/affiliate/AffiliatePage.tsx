'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, MousePointerClick, Share2, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, SeoHead, Skeleton } from '@common/components';
import { ORDER_STATUS_META } from '@common/constants';
import { formatCurrency, formatDateTimeVi } from '@common/utils';
import { affiliateService } from '@services/affiliate.service';
import { useAuthStore } from '@stores/auth.store';

export default function AffiliatePage() {
  const user = useAuthStore((s) => s.user);
  const [copied, setCopied] = useState(false);
  const { data: summary, isLoading } = useQuery({
    queryKey: ['affiliate-summary', user?.referralCode],
    queryFn: () => affiliateService.getSummary(user?.referralCode),
    enabled: Boolean(user),
  });

  const handleCopy = async () => {
    if (!summary) return;
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(summary.referralUrl);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = summary.referralUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      toast.success('Đã sao chép liên kết giới thiệu của bạn!');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      toast.error('Không thể tự động sao chép — vui lòng bôi đen và copy đường dẫn.');
    }
  };

  return (
    <div className="space-y-5">
      <SeoHead
        title="Hoa hồng Cộng tác viên"
        description="Theo dõi liên kết giới thiệu và hoa hồng Cộng tác viên Beokie PetCare."
        noIndex
      />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <h1 className="font-serif text-xl font-semibold text-ink">Hoa hồng Cộng tác viên</h1>
          </div>
          {summary && (
            <span className="rounded-full border border-surface-border bg-surface-subtle px-3 py-1 font-mono text-xs font-semibold text-ink">
              Mã: {summary.referralCode}
            </span>
          )}
        </div>

        {isLoading || !summary ? (
          <Skeleton className="h-11" />
        ) : (
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="affiliate-referral-url"
              name="referralUrl"
              readOnly
              value={summary.referralUrl}
              aria-label="Liên kết giới thiệu cộng tác viên"
              className="flex-1 rounded-xl border border-surface-strong bg-surface-subtle px-4 py-2.5 font-mono text-xs sm:text-sm text-ink"
            />
            <Button variant="cta" onClick={handleCopy} className="shrink-0">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
            </Button>
          </div>
        )}
      </Card>

      {isLoading || !summary ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-56" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Card className="space-y-1">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-ink-muted">
                <MousePointerClick className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink shrink-0" /> Lượt truy cập hợp lệ
              </div>
              <div className="font-heading text-xl sm:text-2xl font-bold text-ink">{summary.validClicks}</div>
              <div className="text-[11px] sm:text-xs text-ink-muted">Tổng {summary.totalClicks} lượt bấm</div>
            </Card>
            <Card className="space-y-1">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-ink-muted">
                <ShieldCheck
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                    summary.suspiciousClicks > 0 ? 'text-amber-600' : 'text-ink'
                  }`}
                />
                Đã lọc trùng lặp
              </div>
              <div
                className={`font-heading text-xl sm:text-2xl font-bold ${
                  summary.suspiciousClicks > 0 ? 'text-amber-600' : 'text-ink'
                }`}
              >
                {summary.suspiciousClicks}
              </div>
              <div className="text-[11px] sm:text-xs text-ink-muted">Chống spam lượt bấm</div>
            </Card>
            <Card className="space-y-1">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-ink-muted">
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink shrink-0" /> Đơn chuyển đổi
              </div>
              <div className="font-heading text-xl sm:text-2xl font-bold text-ink">{summary.convertedOrders}</div>
              <div className="text-[11px] sm:text-xs text-emerald-700 font-semibold">Tỷ lệ: {summary.conversionRate}%</div>
            </Card>
            <Card className="space-y-1">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-ink-muted">
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 shrink-0" /> Hoa hồng tạm tính
              </div>
              <div className="font-heading text-lg sm:text-2xl font-bold text-emerald-700 break-words">
                {formatCurrency(summary.estimatedCommission)}
              </div>
              <div className="text-[11px] sm:text-xs text-ink-muted">
                Tỷ lệ {(summary.commissionRate * 100).toFixed(0)}% / đơn
              </div>
            </Card>
          </div>

          <section className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
            <header className="flex items-center justify-between gap-2 border-b border-surface-border px-4 py-3.5 sm:px-6">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Đơn hàng chuyển đổi gần đây
              </h2>
              <span className="text-xs text-ink-muted tabular-nums">
                {summary.recentConversions.length} đơn
              </span>
            </header>
            <div className="max-h-[24rem] overflow-auto petcare-scrollbar px-4 sm:px-6">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-surface-border bg-white text-xs text-ink-muted">
                  <tr>
                    <th className="py-2.5 pr-3">Mã đơn</th>
                    <th className="py-2.5 pr-3">Thời gian</th>
                    <th className="py-2.5 pr-3">Giá trị đơn</th>
                    <th className="py-2.5 pr-3">Hoa hồng</th>
                    <th className="py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {summary.recentConversions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-ink-muted">
                        Chưa có đơn hàng chuyển đổi nào từ liên kết giới thiệu của bạn. Chia sẻ link ở trên để bắt đầu nhận hoa hồng.
                      </td>
                    </tr>
                  ) : (
                    summary.recentConversions.map((row) => (
                      <tr key={row.orderCode}>
                        <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-ink">
                          #{row.orderCode}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-ink-muted tabular-nums">
                          {formatDateTimeVi(row.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">{formatCurrency(row.orderAmount)}</td>
                        <td className="py-2.5 pr-3 font-bold text-emerald-700 tabular-nums">
                          +{formatCurrency(row.commission)}
                        </td>
                        <td className="py-2.5">
                          <Badge variant={ORDER_STATUS_META[row.status].variant}>
                            {ORDER_STATUS_META[row.status].label}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
