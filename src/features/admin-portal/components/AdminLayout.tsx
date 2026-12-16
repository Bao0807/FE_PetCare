import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  ClipboardList,
  ExternalLink,
  LogOut,
  Megaphone,
  Menu,
  Package,
  PawPrint,
  QrCode,
  RotateCcw,
  Scissors,
  Tag,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@common/components';
import { ROUTES } from '@common/constants';
import { cn } from '@common/utils';
import { USE_MOCK } from '@lib/apiClient';
import { adminService } from '@services/admin.service';
import { useAuthStore } from '@stores/auth.store';

const ADMIN_NAV_ITEMS = [
  { to: ROUTES.ADMIN_DASHBOARD, label: 'Tổng quan & BI', icon: BarChart3, end: true },
  { to: ROUTES.ADMIN_ORDERS, label: 'Đơn hàng & Lịch hẹn', icon: ClipboardList, end: false },
  { to: ROUTES.ADMIN_PRODUCTS, label: 'Kho & Sản phẩm', icon: Package, end: false },
  { to: ROUTES.ADMIN_SERVICES, label: 'Dịch vụ & Chi nhánh', icon: Scissors, end: false },
  { to: ROUTES.ADMIN_VOUCHERS, label: 'Mã giảm giá', icon: Tag, end: false },
  { to: ROUTES.ADMIN_MARKETING, label: 'Marketing & Nhật ký', icon: Megaphone, end: false },
];

export function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setDrawerOpen(false);
  }, [pathname]);

  const activeNav =
    ADMIN_NAV_ITEMS.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to))) ??
    ADMIN_NAV_ITEMS[0];

  const handleResetDemo = async () => {
    adminService.resetMockDatabase();
    await queryClient.invalidateQueries();
    toast.success('Đã khôi phục toàn bộ dữ liệu mẫu (360 đơn lịch sử, 44 sản phẩm, 10 dịch vụ, 3 voucher).');
  };

  const handleLogout = () => {
    logout();
    toast.info('Đã đăng xuất tài khoản quản trị.');
    navigate(ROUTES.HOME);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-surface-border px-5">
        <Link to={ROUTES.ADMIN_DASHBOARD} className="inline-flex items-center gap-2.5 cursor-pointer">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white shrink-0">
            <PawPrint className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="font-heading text-sm font-bold tracking-tight text-ink">PetCare Admin</div>
            <div className="text-[11px] font-medium text-ink-muted">Quản trị &amp; BI O2O</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Đóng thanh điều hướng"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink lg:hidden cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Điều hướng quản trị" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          Điều hành hệ thống
        </div>
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'bg-ink text-white font-semibold'
                    : 'text-ink-body hover:bg-surface-subtle hover:text-ink'
                )
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-5 px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          Lối tắt nhanh
        </div>
        <Link
          to={ROUTES.STAFF_CHECKIN}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
        >
          <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Check-in QR Quầy</span>
        </Link>
        <Link
          to={ROUTES.HOME}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Xem cửa hàng</span>
        </Link>
      </nav>

      <div className="border-t border-surface-border p-3 space-y-2">
        {USE_MOCK && (
          <button
            type="button"
            onClick={handleResetDemo}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-surface-strong bg-white px-3 py-2 text-xs font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Khôi phục dữ liệu mẫu
          </button>
        )}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-subtle px-3 py-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-ink">{user?.fullName ?? 'Quản trị viên'}</div>
            <div className="truncate text-[11px] text-ink-muted">{user?.email ?? 'admin@petcare.vn'}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Đăng xuất quản trị"
            title="Đăng xuất"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-white hover:text-red-600 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-subtle text-ink-body flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-surface-border bg-white sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-surface-border bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-surface-border bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu quản trị"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-surface-strong bg-white text-ink hover:border-ink lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="truncate font-heading text-base sm:text-lg font-bold tracking-tight text-ink">
                {activeNav.label}
              </div>
              <div className="hidden sm:block text-xs text-ink-muted">
                PetCare O2O · {USE_MOCK ? 'Chế độ Mock đồng bộ thời gian thực' : 'Kết nối Backend Spring Boot'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link to={ROUTES.STAFF_CHECKIN} className="hidden sm:block">
              <Button variant="secondary" size="sm">
                <QrCode className="w-4 h-4" /> Check-in QR
              </Button>
            </Link>
            <Link to={ROUTES.HOME}>
              <Button variant="primary" size="sm">
                <ExternalLink className="w-3.5 h-3.5" /> Cửa hàng
              </Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
