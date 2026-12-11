import { useState } from 'react';
import {
  CalendarCheck,
  MapPin,
  Menu,
  PawPrint,
  QrCode,
  Share2,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { cn } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';
import { Button } from '../ui/Button';
import { Container } from './Container';

const navLinks = [
  { to: ROUTES.BOOKING, label: 'Đặt lịch Spa & Khám' },
  { to: ROUTES.PRODUCTS, label: 'Phụ kiện & Thức ăn' },
  { to: ROUTES.SERVICES, label: 'Dịch vụ' },
  { to: ROUTES.BRANCHES, label: 'Chi nhánh' },
  { to: ROUTES.CAMPAIGN_COMBO, label: 'Combo Ưu đãi' },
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
    <header className="sticky top-0 z-40 border-b border-teal-100 bg-white/95 backdrop-blur-md">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to={ROUTES.HOME} className="inline-flex items-center gap-2.5 cursor-pointer">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <PawPrint className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block font-heading text-lg font-extrabold text-ink">PetCare</span>
              <span className="block text-[11px] font-semibold text-primary">O2O Spa &amp; Shop</span>
            </div>
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-bold transition-colors cursor-pointer',
                    isActive ? 'bg-primary-soft text-primary' : 'text-ink-body hover:bg-primary-soft hover:text-primary'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to={ROUTES.CART}
              aria-label={`Giỏ hàng có ${totalCount} mục`}
              className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-teal-100 bg-primary-soft text-ink hover:border-primary transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
              {totalCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-cta px-1 text-[11px] font-extrabold text-white">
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
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-ink lg:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Điều hướng di động"
            className="border-t border-teal-100 py-4 space-y-1 lg:hidden"
          >
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'block rounded-xl px-4 py-2.5 text-sm font-bold',
                    isActive ? 'bg-primary-soft text-primary' : 'text-ink-body hover:bg-primary-soft'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-teal-100">
              <Link to={ROUTES.STAFF_CHECKIN} onClick={() => setMobileOpen(false)}>
                <Button variant="ghost" size="sm" fullWidth>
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

export const quickActionIcons = { CalendarCheck, MapPin, Share2 };
