import { useState, type FormEvent } from 'react';
import { MapPin, Menu, PawPrint, QrCode, Search, ShoppingCart, User, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { cn } from '@common/utils';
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
  { to: ROUTES.AFFILIATE, label: 'Affiliate' },
];

export function Header() {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const items = useCartStore((s) => s.items);
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = Boolean(user && accessToken);
  const isInternalStaff = user?.role === 'STAFF' || user?.role === 'ADMIN';

  const totalCount = isAuthenticated
    ? items.reduce((sum, item) => sum + (item.kind === 'PRODUCT' ? item.quantity : 1), 0)
    : 0;

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `${ROUTES.PRODUCTS}?q=${encodeURIComponent(q)}` : ROUTES.PRODUCTS);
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
            <span className="font-heading text-base sm:text-lg font-bold tracking-tight text-ink">
              PetCare
            </span>
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden lg:flex h-16 items-center gap-6">
            {navLinks.map((item) => (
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
              aria-label="Tìm kiếm sản phẩm"
              aria-expanded={searchOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-strong bg-white text-ink hover:border-ink transition-colors duration-200 cursor-pointer"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            <Link
              to={ROUTES.CART}
              aria-label={`Giỏ hàng có ${totalCount} mục`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-strong bg-white text-ink hover:border-ink transition-colors duration-200 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              {totalCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">
                  {totalCount}
                </span>
              )}
            </Link>

            {user ? (
              <Link to={ROUTES.ACCOUNT_ORDERS} className="hidden sm:block">
                <Button variant="secondary" size="sm">
                  <User className="w-4 h-4" aria-hidden="true" />
                  {user.fullName.split(' ').slice(-1)[0]}
                </Button>
              </Link>
            ) : (
              <Link to={ROUTES.LOGIN} className="hidden sm:block">
                <Button variant="primary" size="sm">
                  Đăng nhập
                </Button>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-strong text-ink hover:border-ink lg:hidden transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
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
                aria-label="Tìm kiếm thức ăn, sữa tắm, phụ kiện thú cưng"
                placeholder="Tìm hạt Royal Canin, sữa tắm SOS, cát mèo Cature..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-full border border-surface-strong bg-surface-subtle pl-10 pr-4 text-sm text-ink placeholder:text-zinc-400 focus:border-ink focus:bg-white focus:outline-none"
              />
            </div>
            <Button type="submit" variant="primary" size="sm">
              Tìm kiếm
            </Button>
          </form>
        )}

        {mobileOpen && (
          <nav
            aria-label="Điều hướng di động"
            className="border-t border-surface-border py-4 space-y-1 lg:hidden"
          >
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'block rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
                    isActive ? 'bg-ink text-white' : 'text-ink-body hover:bg-surface-subtle'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-surface-border">
              {isInternalStaff ? (
                <Link to={ROUTES.STAFF_CHECKIN} onClick={() => setMobileOpen(false)}>
                  <Button variant="secondary" size="sm" fullWidth>
                    <QrCode className="w-4 h-4" /> Check-in QR
                  </Button>
                </Link>
              ) : (
                <Link to={ROUTES.BRANCHES} onClick={() => setMobileOpen(false)}>
                  <Button variant="secondary" size="sm" fullWidth>
                    <MapPin className="w-4 h-4" /> Chi nhánh
                  </Button>
                </Link>
              )}
              <Link
                to={user ? ROUTES.ACCOUNT_ORDERS : ROUTES.LOGIN}
                onClick={() => setMobileOpen(false)}
              >
                <Button variant="primary" size="sm" fullWidth>
                  {user ? 'Đơn của tôi' : 'Đăng nhập'}
                </Button>
              </Link>
            </div>
          </nav>
        )}
      </Container>
    </header>
  );
}
