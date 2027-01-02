'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ChatDot } from '@features/support-chat/ChatNotifications';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  CalendarCheck,
  ClipboardList,
  LogIn,
  LogOut,
  MessageCircle,
  PawPrint,
  QrCode,
  Share2,
  ShoppingBag,
  User,
} from 'lucide-react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
import { Badge, Breadcrumb, Card, Container, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import {
  canAccessAdminDashboard,
  canAccessStaffCheckin,
  cn,
  isInternalRole,
  performLogoutCleanup,
} from '@common/utils';
import { notificationService } from '@services/notification.service';
import { useAuthStore } from '@stores/auth.store';

const ACCOUNT_TABS = [
  { to: ROUTES.ACCOUNT, label: 'Hồ sơ & Bảo mật', icon: User, end: true, customerOnly: false },
  { to: ROUTES.ACCOUNT_NOTIFICATIONS, label: 'Thông báo', icon: Bell, end: false, customerOnly: true },
  { to: ROUTES.ACCOUNT_MESSAGES, label: 'Tin nhắn', icon: MessageCircle, end: false, customerOnly: true },
  { to: ROUTES.ACCOUNT_PETS, label: 'Thú cưng của tôi', icon: PawPrint, end: false, customerOnly: true },
  { to: ROUTES.ACCOUNT_ORDERS, label: 'Đơn hàng của tôi', icon: ShoppingBag, end: false, customerOnly: true },
  { to: ROUTES.ACCOUNT_BOOKINGS, label: 'Lịch hẹn & Vé QR', icon: CalendarCheck, end: false, customerOnly: true },
  { to: ROUTES.AFFILIATE, label: 'Hoa hồng Affiliate', icon: Share2, end: false, customerOnly: true },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function AccountLayout({ children }: { children?: ReactNode }) {
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const mobileTabsNavRef = useRef<HTMLElement | null>(null);
  const isInternal = isInternalRole(user?.role);

  useEffect(() => {
    const nav = mobileTabsNavRef.current;
    if (!nav) return;
    const activeEl = nav.querySelector<HTMLElement>('[data-active-tab="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [location.pathname]);
  const showCheckin = canAccessStaffCheckin(user?.role);
  const showDashboard = canAccessAdminDashboard(user?.role);

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications', user?.id],
    queryFn: () => notificationService.getMyNotifications(user?.id),
    enabled: Boolean(user && !isInternal),
  });

  const unreadCount = isInternal ? 0 : notifications.filter((n) => !n.isRead).length;

  const handleLogout = () => {
    performLogoutCleanup(queryClient);
    toast.info('Đã đăng xuất tài khoản.');
    navigate(ROUTES.HOME);
  };

  if (!hasHydrated) {
    return (
      <Container className="py-10 space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-72 w-full" />
      </Container>
    );
  }

  if (!user) {
    const redirectParam = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <Container className="py-12">
        <Card className="mx-auto max-w-md text-center space-y-5 py-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white">
            <User className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Đăng nhập để quản lý tài khoản
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Xem và chỉnh sửa hồ sơ cá nhân, sổ sức khỏe thú cưng, lịch sử đơn hàng và vé QR check-in Spa tại Beokie PetCare.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-1">
            <Link
              to={`${ROUTES.LOGIN}?redirect=${redirectParam}`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 font-heading text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
            >
              <LogIn className="w-4 h-4" /> Đăng nhập ngay
            </Link>
            <Link
              to={`${ROUTES.REGISTER}?redirect=${redirectParam}`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-surface-strong bg-white px-6 py-2.5 font-heading text-sm font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
            >
              Tạo tài khoản mới
            </Link>
          </div>
        </Card>
      </Container>
    );
  }

  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/';
  if (isInternal && normalizedPath !== ROUTES.ACCOUNT) {
    return <Navigate to={ROUTES.ACCOUNT} replace />;
  }

  const visibleTabs = ACCOUNT_TABS.filter((item) => !item.customerOnly || !isInternal);

  return (
    <Container className="py-5 sm:py-8 space-y-4 sm:space-y-6">
      <Breadcrumb items={[{ label: 'Tài khoản của tôi' }]} />

      {/* Mobile / Tablet Compact Account Header & Horizontal Tabs */}
      <div className="space-y-3 lg:hidden">
        <Card className="flex items-center justify-between gap-3 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-ink font-heading text-xs font-bold text-white shrink-0">
              {getInitials(user.fullName)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-heading text-sm font-bold text-ink">{user.fullName}</span>
                {user.role !== 'CUSTOMER' && <Badge variant="neutral">{user.role}</Badge>}
              </div>
              <div className="truncate text-xs text-ink-muted">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Đăng xuất"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-surface-border text-ink-muted hover:border-red-600 hover:text-red-600 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </Card>

        <nav
          ref={mobileTabsNavRef}
          aria-label="Điều hướng tài khoản di động"
          className="-mx-4 flex gap-2 overflow-x-auto no-scrollbar px-4 pb-1"
        >
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            const isNotifTab = item.to === ROUTES.ACCOUNT_NOTIFICATIONS;
            const activeTab = item.end
              ? normalizedPath === item.to
              : normalizedPath === item.to || normalizedPath.startsWith(`${item.to}/`);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                data-active-tab={activeTab ? 'true' : undefined}
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer',
                    isActive
                      ? 'border-primary bg-primary text-white shadow-sm'
                      : 'border-surface-border bg-white text-ink-body hover:border-ink hover:text-ink'
                  )
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.to === ROUTES.ACCOUNT_MESSAGES && <ChatDot />}
                {isNotifTab && unreadCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
          {showCheckin && (
            <>
              <Link
                to={ROUTES.STAFF_CHECKIN}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-surface-border bg-white px-3.5 py-2 text-xs font-semibold text-ink-body hover:border-ink hover:text-ink transition-colors"
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Check-in QR</span>
              </Link>
              <Link
                to={ROUTES.STAFF_ORDERS}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-surface-border bg-white px-3.5 py-2 text-xs font-semibold text-ink-body hover:border-ink hover:text-ink transition-colors"
              >
                <ClipboardList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Quản lý đơn tại quầy</span>
              </Link>
              <Link
                to={ROUTES.STAFF_MESSAGES}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-surface-border bg-white px-3.5 py-2 text-xs font-semibold text-ink-body hover:border-ink hover:text-ink transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Chat hỗ trợ &amp; CSKH</span>
                <ChatDot />
              </Link>
            </>
          )}
          {showDashboard && (
            <Link
              to={ROUTES.ADMIN_DASHBOARD}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-white px-3.5 py-2 text-xs font-semibold text-primary hover:border-primary transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Admin BI</span>
            </Link>
          )}
        </nav>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Desktop Left Account Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-ink font-heading text-sm font-bold text-white shrink-0">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0">
                <div className="truncate font-heading text-sm font-bold text-ink">{user.fullName}</div>
                <div className="truncate text-xs text-ink-muted">{user.email}</div>
                {user.role !== 'CUSTOMER' && (
                  <div className="mt-1">
                    <Badge variant="neutral">{user.role}</Badge>
                  </div>
                )}
              </div>
            </div>

            <nav aria-label="Điều hướng tài khoản" className="border-t border-surface-border pt-3 space-y-1">
              {visibleTabs.map((item) => {
                const Icon = item.icon;
                const isNotifTab = item.to === ROUTES.ACCOUNT_NOTIFICATIONS;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer',
                        isActive
                          ? 'bg-surface-subtle text-primary font-semibold'
                          : 'text-ink-body hover:bg-surface-subtle hover:text-ink'
                      )
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.to === ROUTES.ACCOUNT_MESSAGES && <ChatDot />}
                    {isNotifTab && unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white shrink-0">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div className="border-t border-surface-border pt-3 space-y-1">
              {showCheckin && (
                <>
                  <Link
                    to={ROUTES.STAFF_CHECKIN}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                  >
                    <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Cổng Check-in QR Quầy</span>
                  </Link>
                  <Link
                    to={ROUTES.STAFF_ORDERS}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                  >
                    <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Quản lý đơn tại quầy</span>
                  </Link>
                  <Link
                    to={ROUTES.STAFF_MESSAGES}
                    className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Chat hỗ trợ &amp; Chăm sóc khách hàng</span>
                    </span>
                    <ChatDot />
                  </Link>
                </>
              )}
              {showDashboard && (
                <Link
                  to={ROUTES.ADMIN_DASHBOARD}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-subtle transition-colors"
                >
                  <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Bảng điều khiển Admin</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-subtle hover:text-red-600 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </Card>
        </aside>

        {/* Right Active Tab Content */}
        <section className="lg:col-span-9 min-w-0">
          {children ?? <Outlet />}
        </section>
      </div>
    </Container>
  );
}
