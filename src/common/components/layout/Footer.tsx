import { BarChart3, MapPin, PawPrint, Phone, QrCode, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { useAuthStore } from '@stores/auth.store';
import { Container } from './Container';

export function Footer() {
  const user = useAuthStore((s) => s.user);
  const isStaffOrAdmin = user?.role === 'STAFF' || user?.role === 'ADMIN';
  const isAdmin = user?.role === 'ADMIN';
  return (
    <footer className="mt-20 border-t border-surface-border bg-surface-subtle text-ink-body">
      <Container className="py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-white">
                <PawPrint className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-heading text-base font-bold tracking-tight text-ink">
                PetCare O2O
              </span>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              Nền tảng đặt lịch Spa, khám thú y theo khung giờ thực tế, check-in QR tại cửa hàng và cung cấp thức ăn, phụ kiện chính hãng.
            </p>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <ShieldCheck className="w-4 h-4 text-ink" aria-hidden="true" />
              Thanh toán an toàn qua VNPay
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink">
              Dịch vụ &amp; Mua sắm
            </h3>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li><Link to={ROUTES.BOOKING} className="hover:text-ink transition-colors">Đặt lịch Spa &amp; Khám thú y</Link></li>
              <li><Link to={ROUTES.PRODUCTS} className="hover:text-ink transition-colors">Thức ăn &amp; Phụ kiện thú cưng</Link></li>
              <li><Link to={ROUTES.CAMPAIGN_COMBO} className="hover:text-ink transition-colors">Gói Combo Tiết kiệm</Link></li>
              <li><Link to={ROUTES.AFFILIATE} className="hover:text-ink transition-colors">Chương trình Affiliate</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink">
              Hệ thống Chi nhánh
            </h3>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li><Link to="/chi-nhanh/petcare-quan-1-tp-hcm" className="hover:text-ink transition-colors">PetCare Quận 1 — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-phu-nhuan-tp-hcm" className="hover:text-ink transition-colors">PetCare Phú Nhuận — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-thu-duc-tp-hcm" className="hover:text-ink transition-colors">PetCare TP. Thủ Đức — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-cau-giay-ha-noi" className="hover:text-ink transition-colors">PetCare Cầu Giấy — Hà Nội</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink">
              Vận hành &amp; Hỗ trợ
            </h3>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li className="inline-flex items-center gap-2"><Phone className="w-4 h-4 text-ink-muted shrink-0" /> Hotline: 1900 6868 (08:00 - 21:00)</li>
              <li className="inline-flex items-center gap-2"><MapPin className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.BRANCHES} className="hover:text-ink transition-colors">Tìm chi nhánh gần nhất</Link></li>
              {isStaffOrAdmin && (
                <li className="inline-flex items-center gap-2"><QrCode className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.STAFF_CHECKIN} className="hover:text-ink transition-colors">Cổng Check-in QR (Nhân viên)</Link></li>
              )}
              {isAdmin && (
                <li className="inline-flex items-center gap-2"><BarChart3 className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-ink transition-colors">Quản trị &amp; Thống kê</Link></li>
              )}
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-surface-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-ink-muted">
          <span>© 2026 PetCare O2O. Bảo lưu mọi quyền.</span>
          <span>Thanh toán bảo mật VNPay · Hỗ trợ 08:00 - 21:00 mỗi ngày</span>
        </div>
      </Container>
    </footer>
  );
}
