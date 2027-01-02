'use client';

import { ChatDot } from '@features/support-chat/ChatNotifications';
import { lazy, Suspense, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { MessageCircle, X } from 'lucide-react';
import { useLocation, useNavigate } from '@lib/router-compat';
import { ROUTES } from '@common/constants';
import { cn } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';
import { CUSTOMER_CHAT } from './supportChatApi';

const Transcript = lazy(() => import('./ChatTranscript').then(module => ({ default: module.ChatTranscript })));
const CHAT_HIDDEN_KEY = 'petcare_floating_chat_hidden_v1';

function readFloatingChatHidden(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(CHAT_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

export default function FloatingSupportChat() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.accessToken);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(readFloatingChatHidden);

  useEffect(() => {
    setOpen(false);
  }, [pathname, search]);
  const customer = user?.role === 'CUSTOMER' && Boolean(token);
  const compactBottomLeft = pathname === ROUTES.CHECKOUT || pathname === ROUTES.CART;
  const nearCheckout = pathname === ROUTES.BOOKING;

  if ((dismissed && !open) || pathname === ROUTES.ACCOUNT_MESSAGES || pathname === ROUTES.LOGIN
    || pathname === ROUTES.REGISTER || pathname.startsWith('/staff/') || (user && !customer)) {
    return null;
  }

  function changeOpen(next: boolean) {
    if (next && !customer) {
      navigate(ROUTES.LOGIN + '?redirect=' + encodeURIComponent(ROUTES.ACCOUNT_MESSAGES));
      return;
    }
    setOpen(next);
  }

  function handleDismiss() {
    setOpen(false);
    setDismissed(true);
    try {
      window.sessionStorage.setItem(CHAT_HIDDEN_KEY, '1');
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }

  return (
    <Dialog.Root open={open && customer} onOpenChange={changeOpen}>
      <div
        className={cn(
          'fixed right-4 z-40 inline-flex items-center sm:bottom-6 sm:right-6',
          compactBottomLeft
            ? 'max-lg:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:left-4 max-lg:right-auto'
            : nearCheckout
              ? 'bottom-[max(9.75rem,calc(env(safe-area-inset-bottom)+9rem))]'
              : 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
        )}
      >
        <Dialog.Trigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/50 bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-lg outline-none transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:min-h-12 sm:gap-2 sm:px-4 sm:py-3 sm:text-sm',
              compactBottomLeft && 'max-lg:size-11 max-lg:min-h-11 max-lg:justify-center max-lg:p-0'
            )}
          >
            <MessageCircle className="size-4 sm:size-5" aria-hidden="true" />
            <span className={compactBottomLeft ? 'max-lg:sr-only' : undefined}>Chat hỗ trợ</span>
            <span className={cn('inline-flex empty:hidden', compactBottomLeft && 'max-lg:absolute max-lg:left-0 max-lg:top-0')}>
              <ChatDot />
            </span>
          </button>
        </Dialog.Trigger>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Ẩn nút chat hỗ trợ"
          title="Ẩn nút chat"
          className="absolute -right-1.5 -top-1.5 z-10 grid size-6 place-items-center rounded-full border border-surface-border bg-white text-ink shadow-sm transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] flex h-[min(40rem,88dvh)] flex-col overflow-hidden rounded-t-3xl border border-surface-border bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[25rem] sm:rounded-2xl sm:pb-0">
          <header className="flex items-center justify-between gap-3 border-b border-surface-border px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                <MessageCircle className="size-5" aria-hidden="true" />
              </span>
              <Dialog.Title className="font-serif text-lg font-semibold text-ink">Chat hỗ trợ Beokie PetCare</Dialog.Title>
            </div>
            <Dialog.Description className="sr-only">Gửi tin nhắn cho đội hỗ trợ Beokie PetCare.</Dialog.Description>
            <Dialog.Close className="grid size-10 place-items-center rounded-full text-ink-muted hover:bg-surface-subtle focus-visible:outline-primary" aria-label="Đóng khung chat">
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </header>
          {customer && user ? (
            <Suspense fallback={<p role="status" className="p-4 text-sm text-ink-muted">Đang mở chat…</p>}>
              <Transcript key={user.id} path={CUSTOMER_CHAT} accountId={user.id} role={user.role} />
            </Suspense>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
