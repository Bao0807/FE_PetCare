import { ChatNotifications } from '@features/support-chat/ChatNotifications';
import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { EditorialCursor, Footer, Header } from '@common/components';
import { ROUTES } from '@common/constants';
import { useSmoothScroll, useUtmCapture } from '@common/hooks';

const FloatingSupportChat = lazy(() => import('@features/support-chat/FloatingSupportChat'));

export function AppLayout() {
  useUtmCapture();
  const { pathname } = useLocation();
  useSmoothScroll(pathname, true);

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink-body overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Chuyển tới nội dung chính
      </a>
      <ChatNotifications />
      <EditorialCursor />
      <Header />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer flushTop={pathname === ROUTES.HOME} />
      <Suspense fallback={null}>
        <FloatingSupportChat key={pathname} />
      </Suspense>
    </div>
  );
}
