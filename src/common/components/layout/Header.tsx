'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChatDot } from '@features/support-chat/ChatNotifications';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  CalendarCheck,
  ChevronDown,
  ClipboardList,
  LogOut,
  Menu,
  MessageCircle,
  PawPrint,
  QrCode,
  Search,
  Share2,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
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
import { useCartStore } from '@stores/cart.store';
import { Button } from '../ui/Button';
import { Container } from './Container';

const navLinks = [
  { to: ROUTES.BOOKING, label: 'Đặt lịch' },
  { to: ROUTES.PRODUCTS, label: 'Sản phẩm' },
  { to: ROUTES.SERVICES, label: 'Dịch vụ' },
  { to: ROUTES.BRANCHES, label: 'Chi nhánh' },
  { to: ROUTES.CAMPAIGN_COMBO, label: 'Combo' },
  { to: ROUTES.JOURNAL, label: 'Tạp chí' },
];

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchServices = location.pathname === ROUTES.SERVICES || location.pathname.startsWith(ROUTES.SERVICES + '/');
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const items = useCartStore((s) => s.items);
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const showCheckin = canAccessStaffCheckin(user?.role);
  const showDashboard = canAccessAdminDashboard(user?.role);
  const visibleNavLinks = isInternal
    ? navLinks.filter((item) => item.to !== ROUTES.BOOKING)
    : navLinks;

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications', user?.id],
    queryFn: () => notificationService.getMyNotifications(user?.id),
    enabled: Boolean(user && !isInternal),
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
  const unreadNotifCount = user && !isInternal ? notifications.filter((n) => !n.isRead).length : 0;

  const totalCount = items.reduce(
    (sum, item) => sum + (item.kind === 'PRODUCT' ? item.quantity : 1),
    0
  );

  useEffect(() => {
    setAccountMenuOpen(false);
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    setSearchQuery('');
  }, [searchServices]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  const handleLogout = () => {
    performLogoutCleanup(queryClient);
    setAccountMenuOpen(false);
    setMobileOpen(false);
    toast.info('Đã đăng xuất tài khoản.');
    navigate(ROUTES.HOME);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    const target = searchServices ? ROUTES.SERVICES : ROUTES.PRODUCTS;
    navigate(q ? `${target}?q=${encodeURIComponent(q)}` : target);
    setSearchOpen(false);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-white/95 backdrop-blur-md">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to={ROUTES.HOME} className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white">
              <PawPrint className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-ink">
              Beokie PetCare
            </span>
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden lg:flex h-16 items-center gap-6">
            {visibleNavLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-full items-center border-b-2 text-sm transition-colors duration-200 cursor-pointer',
                    isActive
                      ? 'border-ink font-semibold text-ink'
                      : 'border-transparent font-medium text-ink-muted hover:text-ink'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label={searchServices ? 'Tìm kiếm dịch vụ' : 'Tìm kiếm sản phẩm'}
              aria-expanded={searchOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-strong bg-white text-ink hover:border-ink transition-colors duration-200 cursor-pointer"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {!isInternal && (
              <Link
                to={ROUTES.CART}
                aria-label={`Giỏ hàng có ${totalCount} mục`}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-strong bg-white text-ink hover:border-ink transition-colors duration-200 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                {totalCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                    {totalCount}
                  </span>
                )}
              </Link>
            )}

            {user ? (
              <div ref={accountMenuRef} className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  aria-label={
                    unreadNotifCount > 0
                      ? `Mở menu tài khoản (${unreadNotifCount} thông báo chưa đọc)`
                      : 'Mở menu tài khoản'
                  }
                  className={cn(
                    'relative inline-flex h-9 items-center gap-1.5 rounded-full border bg-white px-3.5 text-sm font-medium text-ink transition-all duration-150 cursor-pointer active:scale-[0.98]',
                    accountMenuOpen
                      ? 'border-ink bg-surface-subtle'
                      : 'border-surface-strong hover:border-ink'
                  )}
                >
                  <User className="w-4 h-4" aria-hidden="true" />
                  <span>{user.fullName.split(' ').slice(-1)[0]}</span>
                  <ChevronDown
                    className={cn(
                      'w-3.5 h-3.5 text-ink-muted transition-transform duration-150',
                      accountMenuOpen && 'rotate-180'
                    )}
                    aria-hidden="true"
                  />
                  {unreadNotifCount > 0 && (
                    <span
                      className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-72 rounded-2xl border border-surface-border bg-white p-1.5 shadow-lg z-50"
                  >
                    <div className="mb-1 border-b border-surface-border px-3 py-2.5">
                      <div className="truncate text-sm font-semibold text-ink">{user.fullName}</div>
                      <div className="truncate text-xs text-ink-muted">{user.email}</div>
                    </div>

                    <div className="space-y-0.5">
                      <Link
                        to={ROUTES.ACCOUNT}
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                      >
                        <User className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                        Hồ sơ &amp; Bảo mật
                      </Link>
                      {!isInternal && (
                        <>
                          <Link
                            to={ROUTES.ACCOUNT_NOTIFICATIONS}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <span className="flex items-center gap-2.5">
                              <Bell className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                              Thông báo
                            </span>
                            {unreadNotifCount > 0 && (
                              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                                {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                              </span>
                            )}
                          </Link>
                          <Link
                            to={ROUTES.ACCOUNT_MESSAGES}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <span className="flex items-center gap-2.5">
                              <MessageCircle className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                              Tin nhắn hỗ trợ
                            </span>
                            <ChatDot />
                          </Link>
                          <Link
                            to={ROUTES.ACCOUNT_PETS}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <PawPrint className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                            Thú cưng của tôi
                          </Link>
                          <Link
                            to={ROUTES.ACCOUNT_ORDERS}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <ShoppingBag className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                            Đơn hàng của tôi
                          </Link>
                          <Link
                            to={ROUTES.ACCOUNT_BOOKINGS}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <CalendarCheck className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                            Lịch hẹn &amp; Vé QR
                          </Link>
                          <Link
                            to={ROUTES.AFFILIATE}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <Share2 className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                            Hoa hồng Affiliate
                          </Link>
                        </>
                      )}
                    </div>

                    {(showCheckin || showDashboard) && (
                      <div className="my-1 border-t border-surface-border pt-1 space-y-0.5">
                        {showCheckin && (
                          <>
                            <Link
                              to={ROUTES.STAFF_CHECKIN}
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                            >
                              <QrCode className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                              Check-in QR Quầy
                            </Link>
                            <Link
                              to={ROUTES.STAFF_ORDERS}
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                            >
                              <ClipboardList className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                              Quản lý đơn tại quầy
                            </Link>
                            <Link
                              to={ROUTES.STAFF_MESSAGES}
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <MessageCircle className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                                <span>Chat hỗ trợ &amp; Chăm sóc khách hàng</span>
                              </span>
                              <ChatDot />
                            </Link>
                          </>
                        )}
                        {showDashboard && (
                          <Link
                            to={ROUTES.ADMIN_DASHBOARD}
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                          >
                            <BarChart3 className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                            Bảng điều khiển Admin
                          </Link>
                        )}
                      </div>
                    )}

                    <div className="mt-1 border-t border-surface-border pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-surface-subtle transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Đăng xuất
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to={ROUTES.LOGIN}
                className="hidden sm:inline-flex h-9 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover hover:shadow-sm active:bg-[#174EA6] active:scale-[0.98] transition-all duration-150"
              >
                Đăng nhập
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={
                user && unreadNotifCount > 0
                  ? `Mở menu điều hướng (${unreadNotifCount} thông báo chưa đọc)`
                  : 'Mở menu điều hướng'
              }
              aria-expanded={mobileOpen}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-strong text-ink hover:border-ink lg:hidden transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              {user && unreadNotifCount > 0 && !mobileOpen && (
                <span
                  className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white sm:hidden"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        </div>

        {searchOpen && (
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 border-t border-surface-border py-3"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 w-4 h-4 text-zinc-400" />
              <input
                id="header-global-search"
                name="q"
                type="search"
                autoFocus
                aria-label={searchServices ? 'Tìm dịch vụ chăm sóc thú cưng' : 'Tìm kiếm thức ăn, sữa tắm, phụ kiện thú cưng'}
                placeholder={searchServices ? 'Tìm spa, cắt tỉa…' : 'Tìm hạt Royal Canin, sữa tắm SOS, cát mèo Cature...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-full border border-surface-strong bg-surface-subtle pl-10 pr-4 text-base sm:text-sm text-ink placeholder:text-zinc-400 focus:border-ink focus:bg-white focus:outline-none"
              />
            </div>
            <Button type="submit" variant="cta" size="sm">
              Tìm kiếm
            </Button>
          </form>
        )}

        {mobileOpen && (
          <nav
            aria-label="Điều hướng di động"
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-surface-border py-4 space-y-1 lg:hidden"
          >
            {visibleNavLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'block rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
                    isActive ? 'bg-surface-subtle text-primary' : 'text-ink-body hover:bg-surface-subtle'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}

            {user && !isInternal && (
              <div className="pt-2 mt-2 border-t border-surface-border space-y-0.5">
                <div className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Tài khoản · {user.fullName}
                </div>
                <Link
                  to={ROUTES.ACCOUNT_NOTIFICATIONS}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                    Thông báo
                  </span>
                  {unreadNotifCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                      {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                    </span>
                  )}
                </Link>
                <Link
                  to={ROUTES.ACCOUNT_ORDERS}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                >
                  <ShoppingBag className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  Đơn hàng của tôi
                </Link>
                <Link
                  to={ROUTES.ACCOUNT_BOOKINGS}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                >
                  <CalendarCheck className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  Lịch hẹn &amp; Vé QR
                </Link>
                <Link
                  to={ROUTES.ACCOUNT_MESSAGES}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <MessageCircle className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                    Tin nhắn hỗ trợ
                  </span>
                  <ChatDot />
                </Link>
                <Link
                  to={ROUTES.ACCOUNT_PETS}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                >
                  <PawPrint className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  Thú cưng của tôi
                </Link>
                <Link
                  to={ROUTES.AFFILIATE}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                >
                  <Share2 className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  Hoa hồng Affiliate
                </Link>
              </div>
            )}

            {user && isInternal && (showCheckin || showDashboard) && (
              <div className="pt-2 mt-2 border-t border-surface-border space-y-0.5">
                <div className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Nghiệp vụ nội bộ · {user.fullName}
                </div>
                {showCheckin && (
                  <>
                    <Link
                      to={ROUTES.STAFF_CHECKIN}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                    >
                      <QrCode className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                      Check-in QR Quầy
                    </Link>
                    <Link
                      to={ROUTES.STAFF_ORDERS}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                    >
                      <ClipboardList className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                      Quản lý đơn tại quầy
                    </Link>
                    <Link
                      to={ROUTES.STAFF_MESSAGES}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-body hover:bg-surface-subtle hover:text-ink transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <MessageCircle className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                        Chat hỗ trợ &amp; Chăm sóc khách hàng
                      </span>
                      <ChatDot />
                    </Link>
                  </>
                )}
                {showDashboard && (
                  <Link
                    to={ROUTES.ADMIN_DASHBOARD}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-primary hover:bg-surface-subtle transition-colors"
                  >
                    <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Bảng điều khiển Admin
                  </Link>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-surface-border">
              {!user ? (
                <>
                  <Link
                    to={ROUTES.REGISTER}
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-surface-strong bg-white px-4 text-sm font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
                  >
                    Đăng ký
                  </Link>
                  <Link
                    to={ROUTES.LOGIN}
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover active:bg-[#174EA6] transition-colors"
                  >
                    Đăng nhập
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to={ROUTES.ACCOUNT}
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover active:bg-[#174EA6] transition-colors"
                  >
                    <User className="w-4 h-4" aria-hidden="true" />
                    <span>Hồ sơ</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-surface-strong bg-white px-4 text-sm font-semibold text-red-600 hover:border-red-600 hover:bg-surface-subtle transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" /> Đăng xuất
                  </button>
                </>
              )}
            </div>
          </nav>
        )}
      </Container>
    </header>
  );
}
