'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Footer, Header } from '@common/components';
import { ROUTES } from '@common/constants';
import { useSmoothScroll, useUtmCapture } from '@common/hooks';
import { ChatNotifications } from '@features/support-chat/ChatNotifications';

const FloatingSupportChat = dynamic(
  () => import('@features/support-chat/FloatingSupportChat'),
  { ssr: false }
);

const LazyEditorialCursor = dynamic(
  () => import('@common/components/shared/EditorialCursor').then((m) => ({ default: m.EditorialCursor })),
  { ssr: false }
);

export function StorefrontShell({ children }: { children: ReactNode }) {
  useUtmCapture();
  const pathname = usePathname() || '/';
  const isEditorialRoute =
    pathname === ROUTES.HOME || pathname === ROUTES.JOURNAL || pathname.startsWith('/tap-chi/');
  useSmoothScroll(pathname, isEditorialRoute);

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink-body overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Chuyển tới nội dung chính
      </a>
      <ChatNotifications />
      {isEditorialRoute && <LazyEditorialCursor />}
      <Header />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer flushTop={pathname === ROUTES.HOME} />
      <FloatingSupportChat />
    </div>
  );
}
