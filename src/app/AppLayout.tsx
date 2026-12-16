import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Footer, Header } from '@common/components';
import { ROUTES } from '@common/constants';
import { useUtmCapture } from '@common/hooks';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export function AppLayout() {
  useUtmCapture();
  const { pathname } = useLocation();
  const isAuthenticated = useAuthStore((s) => Boolean(s.user && s.accessToken));
  const justLoggedOut = useAuthStore((s) => s.justLoggedOut);
  const clearJustLoggedOut = useAuthStore((s) => s.clearJustLoggedOut);
  const cartItemCount = useCartStore((s) => s.items.length);
  const clearCart = useCartStore((s) => s.clearCart);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  useEffect(() => {
    if (!isAuthenticated && cartItemCount > 0) {
      clearCart();
    }
  }, [isAuthenticated, cartItemCount, clearCart]);

  useEffect(() => {
    if (justLoggedOut && pathname === ROUTES.HOME) {
      clearJustLoggedOut();
    }
  }, [justLoggedOut, pathname, clearJustLoggedOut]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink-body">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Chuyển tới nội dung chính
      </a>
      <Header />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
