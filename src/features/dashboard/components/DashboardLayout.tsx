'use client';

import { ChatDot, ChatNotifications } from '@features/support-chat/ChatNotifications';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from '@lib/router-compat';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  ExternalLink,
  Tags,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  Package,
  QrCode,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  TicketPercent,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@common/constants';
import { cn, performLogoutCleanup } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  StatusBadge,
  TooltipProvider,
} from './ui';

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
  adminOnly?: boolean;
}

interface NavGroup {
  heading: string;
  adminOnly?: boolean;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Phân tích',
    items: [
      {
        label: 'Tổng quan BI',
        to: ROUTES.ADMIN_DASHBOARD,
        icon: BarChart3,
        end: true,
      },
    ],
  },
  {
    heading: 'Vận hành',
    adminOnly: true,
    items: [
      {
        label: 'Tin nhắn khách hàng',
        to: ROUTES.ADMIN_MESSAGES,
        icon: MessageCircle,
        adminOnly: true,
      },
      {
        label: 'Đơn hàng & Lịch',
        to: ROUTES.ADMIN_ORDERS,
        icon: ShoppingBag,
        adminOnly: true,
      },
      {
        label: 'Sản phẩm',
        to: ROUTES.ADMIN_PRODUCTS,
        icon: Package,
        adminOnly: true,
      },
      {
        label: 'Dịch vụ',
        to: ROUTES.ADMIN_SERVICES,
        icon: Sparkles,
        adminOnly: true,
      },
      {
        label: 'Nhân sự & Tài khoản',
        to: ROUTES.ADMIN_USERS,
        icon: Users,
        adminOnly: true,
      },
    ],
  },
  {
    heading: 'Tăng trưởng & Bảo mật',
    adminOnly: true,
    items: [
      {
        label: 'Khuyến mãi',
        to: ROUTES.ADMIN_PROMOTIONS,
        icon: Tags,
        adminOnly: true,
      },
      {
        label: 'Mã giảm giá',
        to: ROUTES.ADMIN_VOUCHERS,
        icon: TicketPercent,
        adminOnly: true,
      },
      {
        label: 'Chiến dịch & UTM',
        to: ROUTES.ADMIN_MARKETING,
        icon: Megaphone,
        adminOnly: true,
      },
      {
        label: 'Nhật ký bảo mật',
        to: ROUTES.ADMIN_AUDIT_LOGS,
        icon: ShieldAlert,
        adminOnly: true,
      },
    ],
  },
];

const PAGE_TITLES: Record<string, string> = {
  [ROUTES.ADMIN_DASHBOARD]: 'Tổng quan điều hành & BI',
  [ROUTES.ADMIN_MESSAGES]: 'Tin nhắn khách hàng',
  [ROUTES.ADMIN_ORDERS]: 'Quản lý Đơn hàng & Lịch hẹn',
  [ROUTES.ADMIN_PRODUCTS]: 'Quản lý Sản phẩm & Tồn kho',
  [ROUTES.ADMIN_SERVICES]: 'Quản lý Dịch vụ Spa & Thú y',
  [ROUTES.ADMIN_USERS]: 'Quản lý Nhân sự & Tài khoản',
  [ROUTES.ADMIN_PROMOTIONS]: 'Quản lý khuyến mãi',
  [ROUTES.ADMIN_VOUCHERS]: 'Quản lý Mã giảm giá',
  [ROUTES.ADMIN_MARKETING]: 'Chiến dịch UTM & Tracking',
  [ROUTES.ADMIN_AUDIT_LOGS]: 'Nhật ký Kiểm soát Bảo mật',
};

function SidebarContent({
  isAdmin,
  onNavigate,
}: {
  isAdmin: boolean;
  onNavigate?: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const handleLogout = () => {
    performLogoutCleanup(queryClient);
    queryClient.removeQueries({ queryKey: ['admin-audit-logs'] });
    navigate(ROUTES.HOME, { replace: true });
  };

  const visibleGroups = NAV_GROUPS.filter((g) => isAdmin || !g.adminOnly);

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center justify-between border-b border-surface-border px-5">
        <Link
          to={ROUTES.ADMIN_DASHBOARD}
          onClick={onNavigate}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
        >
          <span className="font-serif text-lg font-bold tracking-tight text-ink">Beokie</span>
          <span className="rounded bg-surface-subtle px-1.5 py-0.5 font-heading text-[10px] font-semibold uppercase tracking-wider text-ink-muted border border-surface-border">
            Admin
          </span>
        </Link>
      </div>

      <nav aria-label="Điều hướng quản trị" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 text-[11px] font-heading font-semibold uppercase tracking-wider text-ink-subtle">
              {group.heading}
            </p>
            <ul className="space-y-0.5">
              {group.items
                .filter((item) => isAdmin || !item.adminOnly)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onNavigate}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                            isActive
                              ? 'bg-surface-subtle font-semibold text-ink border-l-2 border-primary rounded-l-none'
                              : 'text-ink-muted hover:bg-surface-subtle/60 hover:text-ink'
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                        <span className="truncate">{item.label}</span>
                        {item.to === ROUTES.ADMIN_MESSAGES && <ChatDot />}
                      </NavLink>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-surface-border p-3 space-y-2">
        <div className="rounded-lg bg-surface-subtle px-3 py-2">
          <p className="truncate text-xs font-semibold text-ink">{user?.fullName || 'Quản trị'}</p>
          <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
        </div>

        {isAdmin && (
          <Link
            to={ROUTES.STAFF_CHECKIN}
            onClick={onNavigate}
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-ink-body hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <QrCode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Mở quầy Check-in QR
          </Link>
        )}

        <Link
          to={ROUTES.HOME}
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-ink-body hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ExternalLink className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          Về trang cửa hàng
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>
    </div>
  );
}

export function DashboardLayout({ children }: { children?: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN';
  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/';
  const pageTitle = PAGE_TITLES[normalizedPath] ?? 'Bảng điều khiển quản trị';

  return (
    <TooltipProvider delayDuration={250}>
      <div className="min-h-screen bg-surface-subtle text-ink flex">
        <a
          href="#dashboard-main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-primary"
        >
          Chuyển đến nội dung chính
        </a>

        <ChatNotifications />
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:w-60 lg:shrink-0 lg:border-r lg:border-surface-border lg:bg-white">
          <div className="sticky top-0 h-screen">
            <SidebarContent isAdmin={isAdmin} />
          </div>
        </aside>

        {/* Mobile Drawer */}
        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent variant="sheet-left" className="p-0" hideCloseButton={false}>
            <DialogTitle className="sr-only">Menu điều hướng quản trị</DialogTitle>
            <DialogDescription className="sr-only">
              Chọn khu vực quản trị vận hành hoặc phân tích dữ liệu PetCare
            </DialogDescription>
            <SidebarContent isAdmin={isAdmin} onNavigate={() => setMobileOpen(false)} />
          </DialogContent>
        </Dialog>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-surface-border bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Mở menu điều hướng"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-surface-border bg-white text-ink hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <h1 className="truncate font-serif text-base sm:text-lg font-semibold text-ink">
                {pageTitle}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {isAdmin ? (
                <StatusBadge tone="slate" className="hidden sm:inline-flex">
                  Quản trị viên
                </StatusBadge>
              ) : (
                <StatusBadge tone="sky">Chỉ xem BI</StatusBadge>
              )}
              {isAdmin && (
                <Link
                  to={ROUTES.STAFF_CHECKIN}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <QrCode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Check-in QR
                </Link>
              )}
            </div>
          </header>

          <main
            id="dashboard-main"
            tabIndex={-1}
            className="flex-1 px-4 py-6 sm:px-6 lg:px-8 focus:outline-none"
          >
            <div className="mx-auto w-full max-w-[1440px]">
              {children ?? <Outlet />}
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
