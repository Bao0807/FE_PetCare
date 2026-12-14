import { useQuery } from '@tanstack/react-query';
import { Copy, MousePointerClick, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Breadcrumb, Button, Card, Container, SeoHead } from '@common/components';
import { ORDER_STATUS_META, ROUTES } from '@common/constants';
import { formatCurrency, formatDateTimeVi } from '@common/utils';
import { affiliateService } from '@services/affiliate.service';
import { useAuthStore } from '@stores/auth.store';

export default function AffiliatePage() {
  const user = useAuthStore((s) => s.user);
  const { data: summary } = useQuery({
    queryKey: ['affiliate-summary', user?.referralCode],
    queryFn: () => affiliateService.getSummary(user!.referralCode),
    enabled: Boolean(user),
  });

  const handleCopy = async () => {
    if (!summary) return;
    await navigator.clipboard.writeText(summary.referralUrl);
    toast.success('Đã sao chép liên kết giới thiệu của bạn!');
  };

  return (
    <>
      <SeoHead
        title="Chương trình Cộng tác viên PetCare — Chia sẻ & Nhận hoa hồng 5%"
        description="Giới thiệu bạn bè trải nghiệm Spa thú cưng và mua sắm tại PetCare để nhận hoa hồng 5% minh bạch trên mỗi đơn hàng thành công."
        canonicalPath={ROUTES.AFFILIATE}
      />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Chương trình Cộng tác viên' }]} />
        <div className="space-y-1">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Chương trình Cộng tác viên PetCare
          </h1>
          <p className="text-sm text-ink-muted">
            Chia sẻ liên kết giới thiệu đến bạn bè yêu thú cưng và nhận hoa hồng 5% cho mỗi đơn hàng hoặc lịch Spa thành công trong vòng 30 ngày.
          </p>
        </div>

        {!user ? (
          <Card className="space-y-6">
            <div className="grid gap-5 md:grid-cols-3">
              <div className="rounded-xl border border-surface-border bg-white p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-bold text-white">01</span>
                <h2 className="font-heading text-base font-bold text-ink">Lấy liên kết riêng</h2>
                <p className="text-sm text-ink-muted">Mỗi tài khoản PetCare được cấp sẵn mã và liên kết giới thiệu cá nhân miễn phí.</p>
              </div>
              <div className="rounded-xl border border-surface-border bg-white p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-bold text-white">02</span>
                <h2 className="font-heading text-base font-bold text-ink">Chia sẻ tới bạn bè</h2>
                <p className="text-sm text-ink-muted">Gửi qua tin nhắn, mạng xã hội hoặc hội nhóm yêu chó mèo để nhận ưu đãi đặt lịch.</p>
              </div>
              <div className="rounded-xl border border-surface-border bg-white p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-bold text-white">03</span>
                <h2 className="font-heading text-base font-bold text-ink">Nhận hoa hồng 5%</h2>
                <p className="text-sm text-ink-muted">Hệ thống ghi nhận tự động lượt truy cập hợp lệ, đơn hàng chuyển đổi và hoa hồng theo thời gian thực.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link to={ROUTES.LOGIN}><Button variant="primary" size="lg">Đăng nhập để lấy liên kết</Button></Link>
              <Link to={ROUTES.REGISTER}><Button variant="secondary" size="lg">Đăng ký tài khoản mới</Button></Link>
            </div>
          </Card>
        ) : summary ? (
          <>
            <Card className="space-y-3 bg-surface-subtle">
              <div className="text-sm font-semibold text-ink">Liên kết giới thiệu của bạn (Mã: {summary.referralCode})</div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  readOnly
                  value={summary.referralUrl}
                  aria-label="Liên kết giới thiệu cộng tác viên"
                  className="flex-1 rounded-xl border border-surface-strong bg-white px-4 py-2.5 font-mono text-xs sm:text-sm text-ink"
                />
                <Button variant="primary" onClick={handleCopy}>
                  <Copy className="w-4 h-4" /> Sao chép liên kết
                </Button>
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted"><MousePointerClick className="w-4 h-4 text-ink" /> Lượt truy cập hợp lệ</div>
                <div className="font-heading text-2xl font-bold text-ink">{summary.validClicks}</div>
                <div className="text-xs text-ink-muted">Tổng {summary.totalClicks} lượt bấm</div>
              </Card>
              <Card className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
                  <ShieldCheck className={`w-4 h-4 ${summary.suspiciousClicks > 0 ? 'text-amber-600' : 'text-ink'}`} /> Đã lọc trùng lặp
                </div>
                <div className={`font-heading text-2xl font-bold ${summary.suspiciousClicks > 0 ? 'text-amber-600' : 'text-ink'}`}>
                  {summary.suspiciousClicks}
                </div>
                <div className="text-xs text-ink-muted">Bảo vệ chống spam lượt bấm</div>
              </Card>
              <Card className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted"><TrendingUp className="w-4 h-4 text-ink" /> Đơn chuyển đổi</div>
                <div className="font-heading text-2xl font-bold text-ink">{summary.convertedOrders}</div>
                <div className="text-xs text-emerald-700 font-semibold">Tỷ lệ: {summary.conversionRate}%</div>
              </Card>
              <Card className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted"><Wallet className="w-4 h-4 text-emerald-700" /> Hoa hồng tạm tính</div>
                <div className="font-heading text-2xl font-bold text-emerald-700">{formatCurrency(summary.estimatedCommission)}</div>
                <div className="text-xs text-ink-muted">Tỷ lệ {(summary.commissionRate * 100).toFixed(0)}% / đơn</div>
              </Card>
            </div>

            <Card className="space-y-3">
              <h2 className="font-heading text-lg font-bold text-ink">Đơn hàng chuyển đổi gần đây</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-surface-border text-xs text-ink-muted">
                    <tr>
                      <th className="py-2 pr-3">Mã đơn</th>
                      <th className="py-2 pr-3">Thời gian</th>
                      <th className="py-2 pr-3">Giá trị đơn</th>
                      <th className="py-2 pr-3">Hoa hồng</th>
                      <th className="py-2">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {summary.recentConversions.map((row) => (
                      <tr key={row.orderCode}>
                        <td className="py-2.5 pr-3 font-semibold text-ink">#{row.orderCode}</td>
                        <td className="py-2.5 pr-3 text-xs text-ink-muted">{formatDateTimeVi(row.createdAt)}</td>
                        <td className="py-2.5 pr-3">{formatCurrency(row.orderAmount)}</td>
                        <td className="py-2.5 pr-3 font-bold text-emerald-700">+{formatCurrency(row.commission)}</td>
                        <td className="py-2.5"><Badge variant={ORDER_STATUS_META[row.status].variant}>{ORDER_STATUS_META[row.status].label}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : null}
      </Container>
    </>
  );
}
