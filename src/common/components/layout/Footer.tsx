import { BarChart3, MapPin, PawPrint, Phone, QrCode, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { Container } from './Container';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-teal-100 bg-ink text-teal-50">
      <Container className="py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
                <PawPrint className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="font-heading text-lg font-extrabold text-white">PetCare O2O</span>
            </div>
            <p className="text-sm text-teal-100/85 leading-relaxed">
              Nền tảng TMĐT đặt lịch Spa, khám định kỳ theo khung giờ thực tế, check-in QR tại cửa hàng và cung cấp thức ăn, phụ kiện chính hãng.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-teal-200">
              <ShieldCheck className="w-4 h-4 text-secondary" aria-hidden="true" />
              Thanh toán an toàn qua VNPay Sandbox
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-white">
              Dịch vụ &amp; Mua sắm
            </h3>
            <ul className="space-y-2 text-sm text-teal-100/85">
              <li><Link to={ROUTES.BOOKING} className="hover:text-white transition-colors">Đặt lịch Spa &amp; Khám thú y</Link></li>
              <li><Link to={ROUTES.PRODUCTS} className="hover:text-white transition-colors">Thức ăn &amp; Phụ kiện thú cưng</Link></li>
              <li><Link to={ROUTES.CAMPAIGN_COMBO} className="hover:text-white transition-colors">Gói Combo Tiết kiệm</Link></li>
              <li><Link to={ROUTES.AFFILIATE} className="hover:text-white transition-colors">Chương trình Affiliate</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-white">
              Hệ thống Chi nhánh (Local SEO)
            </h3>
            <ul className="space-y-2 text-sm text-teal-100/85">
              <li><Link to="/chi-nhanh/petcare-quan-1-tp-hcm" className="hover:text-white transition-colors">PetCare Quận 1 — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-phu-nhuan-tp-hcm" className="hover:text-white transition-colors">PetCare Phú Nhuận — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-thu-duc-tp-hcm" className="hover:text-white transition-colors">PetCare TP. Thủ Đức — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-cau-giay-ha-noi" className="hover:text-white transition-colors">PetCare Cầu Giấy — Hà Nội</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-white">
              Vận hành &amp; Hỗ trợ
            </h3>
            <ul className="space-y-2 text-sm text-teal-100/85">
              <li className="inline-flex items-center gap-2"><Phone className="w-4 h-4 text-secondary" /> Hotline: 1900 6868 (08:00 - 21:00)</li>
              <li className="inline-flex items-center gap-2"><MapPin className="w-4 h-4 text-secondary" /> <Link to={ROUTES.BRANCHES} className="hover:text-white">Tìm chi nhánh gần nhất</Link></li>
              <li className="inline-flex items-center gap-2"><QrCode className="w-4 h-4 text-secondary" /> <Link to={ROUTES.STAFF_CHECKIN} className="hover:text-white">Cổng Check-in QR (Nhân viên)</Link></li>
              <li className="inline-flex items-center gap-2"><BarChart3 className="w-4 h-4 text-secondary" /> <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-white">Cổng Analytics Dashboard (SV3)</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-teal-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-teal-200/80">
          <span>© 2026 PetCare O2O — Đồ án Thương mại điện tử.</span>
          <span>React + Vite + TypeScript · Spring Boot · Neon PostgreSQL</span>
        </div>
      </Container>
    </footer>
  );
}
