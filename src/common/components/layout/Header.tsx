import { useState } from 'react';
import { Menu, PawPrint, QrCode, ShoppingCart, User, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const items = useCartStore((s) => s.items);
  const user = useAuthStore((s) => s.user);

  const totalCount = items.reduce(
    (sum, item) => sum + (item.kind === 'PRODUCT' ? item.quantity : 1),
    0
  );

  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-white/95 backdrop-blur-md">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to={ROUTES.HOME} className="inline-flex items-center gap-2.5 cursor-pointer">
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

          <div className="flex items-center gap-2.5">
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
              <Link to={ROUTES.STAFF_CHECKIN} onClick={() => setMobileOpen(false)}>
                <Button variant="secondary" size="sm" fullWidth>
                  <QrCode className="w-4 h-4" /> Check-in QR
                </Button>
              </Link>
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
