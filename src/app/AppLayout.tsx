import { Outlet } from 'react-router-dom';
import { Footer, Header } from '@common/components';
import { useUtmCapture } from '@common/hooks';

export function AppLayout() {
  useUtmCapture();

  return (
    <div className="flex min-h-screen flex-col bg-surface-tint text-ink-body">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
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
