'use client';

import { useState, type FormEvent } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  MapPin,
  MessageCircle,
  PawPrint,
  Phone,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { Link } from '@lib/router-compat';
import { toast } from 'sonner';
import { ROUTES } from '@common/constants';
import { canAccessAdminDashboard, canAccessStaffCheckin, cn, isInternalRole } from '@common/utils';
import { notificationService } from '@services/notification.service';
import { useAuthStore } from '@stores/auth.store';
import { Container } from './Container';

interface FooterProps {
  flushTop?: boolean;
}

export function Footer({ flushTop = false }: FooterProps) {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      toast.error('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await notificationService.subscribeNewsletter(cleaned, 'footer');
      setSubscribed(true);
      setEmail('');
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể đăng ký nhận tin lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer
      className={cn(
        'border-t border-surface-border bg-surface-subtle text-ink-body',
        flushTop ? 'mt-0' : 'mt-14 sm:mt-20'
      )}
    >
      <Container className="py-12 space-y-10">
        {/* Minimalist Editorial Newsletter Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-surface-border pb-8">
          <div className="space-y-1 max-w-md">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-ink">
              Nhận Tạp chí Beokie PetCare &amp; Lịch nhắc chăm sóc
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted">
              Mỗi tháng một lá thư từ bác sĩ thú y và ưu đãi gói Spa định kỳ — không gửi tin rác.
            </p>
          </div>

          {subscribed ? (
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Cảm ơn bạn đã đăng ký nhận bản tin Beokie PetCare.</span>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row w-full max-w-md items-stretch sm:items-center gap-2">
              <input
                id="footer-newsletter-email"
                name="newsletterEmail"
                type="email"
                autoComplete="email"
                aria-label="Email nhận Tạp chí Beokie PetCare"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 flex-1 rounded-full border border-surface-strong bg-white px-4 text-base sm:text-sm text-ink placeholder:text-zinc-400 focus:border-ink focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-primary px-5 font-heading text-sm font-semibold text-white hover:bg-primary-hover transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? 'Đang gửi...' : 'Đăng ký'}
              </button>
            </form>
          )}
        </div>

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-white">
                <PawPrint className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-serif text-lg font-semibold tracking-tight text-ink">
                Beokie PetCare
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
              {!isInternal && (
                <li><Link to={ROUTES.BOOKING} className="hover:text-ink transition-colors">Đặt lịch Spa &amp; Khám thú y</Link></li>
              )}
              <li><Link to={ROUTES.PRODUCTS} className="hover:text-ink transition-colors">Thức ăn &amp; Phụ kiện thú cưng</Link></li>
              <li><Link to={ROUTES.SERVICES} className="hover:text-ink transition-colors">Dịch vụ Spa &amp; Thú y</Link></li>
              <li><Link to={ROUTES.JOURNAL} className="hover:text-ink transition-colors">Tạp chí Beokie PetCare</Link></li>
              <li><Link to={ROUTES.CAMPAIGN_COMBO} className="hover:text-ink transition-colors">Gói Combo Tiết kiệm</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink">
              Hệ thống Chi nhánh
            </h3>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li><Link to="/chi-nhanh/petcare-quan-1-tp-hcm" className="hover:text-ink transition-colors">Beokie Quận 1 — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-phu-nhuan-tp-hcm" className="hover:text-ink transition-colors">Beokie Phú Nhuận — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-thu-duc-tp-hcm" className="hover:text-ink transition-colors">Beokie TP. Thủ Đức — TP.HCM</Link></li>
              <li><Link to="/chi-nhanh/petcare-cau-giay-ha-noi" className="hover:text-ink transition-colors">Beokie Cầu Giấy — Hà Nội</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink">
              Vận hành &amp; Hỗ trợ
            </h3>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                <a
                  href="tel:0931204503"
                  className="hover:text-ink hover:underline transition-colors"
                >
                  Hotline: 0931204503 (08:00 - 21:00)
                </a>
              </li>
              <li className="flex items-center gap-2"><MapPin className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.BRANCHES} className="hover:text-ink transition-colors">Tìm chi nhánh gần nhất</Link></li>
              {canAccessStaffCheckin(user?.role) && (
                <>
                  <li className="flex items-center gap-2"><QrCode className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.STAFF_CHECKIN} className="hover:text-ink transition-colors">Cổng Check-in QR (Nhân viên)</Link></li>
                  <li className="flex items-center gap-2"><ClipboardList className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.STAFF_ORDERS} className="hover:text-ink transition-colors">Quản lý đơn tại quầy</Link></li>
                  <li className="flex items-center gap-2"><MessageCircle className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.STAFF_MESSAGES} className="hover:text-ink transition-colors">Chat hỗ trợ &amp; Chăm sóc khách hàng</Link></li>
                </>
              )}
              {canAccessAdminDashboard(user?.role) && (
                <li className="flex items-center gap-2"><BarChart3 className="w-4 h-4 text-ink-muted shrink-0" /> <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-ink transition-colors">Quản trị &amp; Thống kê</Link></li>
              )}
            </ul>
          </div>
        </div>
        <div className="border-t border-surface-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-ink-muted">
          <span>© 2026 Beokie PetCare O2O. Bảo lưu mọi quyền.</span>
          <span>Thanh toán bảo mật VNPay · Hỗ trợ 08:00 - 21:00 mỗi ngày</span>
        </div>
      </Container>
    </footer>
  );
}
