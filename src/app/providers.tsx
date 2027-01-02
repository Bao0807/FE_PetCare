'use client';

import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast, Toaster } from 'sonner';
import { isInternalRole, performLogoutCleanup } from '@common/utils';
import { USE_MOCK } from '@lib/apiClient';
import { UrlSyncBridge } from '@lib/router-compat';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userRole = useAuthStore((s) => s.user?.role);
  const accessToken = useAuthStore((s) => s.accessToken);
  const prevUserIdRef = useRef<string | null>(userId);

  useEffect(() => {
    void (async () => {
      await Promise.all([
        useAuthStore.persist.rehydrate(),
        useCartStore.persist.rehydrate(),
      ]);
      useAuthStore.getState().setHasHydrated(true);
    })();
  }, []);

  useEffect(() => {
    if (prevUserIdRef.current && prevUserIdRef.current !== userId) {
      queryClient.removeQueries({ queryKey: ['my-orders'] });
      queryClient.removeQueries({ queryKey: ['my-pets'] });
      queryClient.removeQueries({ queryKey: ['my-notifications'] });
      queryClient.removeQueries({ queryKey: ['support-chat'] });
      queryClient.removeQueries({ queryKey: ['affiliate-summary'] });
      queryClient.removeQueries({ queryKey: ['admin-orders'] });
      queryClient.removeQueries({ queryKey: ['admin-analytics'] });
      queryClient.removeQueries({ queryKey: ['admin-tracking-events'] });
    }
    prevUserIdRef.current = userId;
  }, [queryClient, userId]);

  useEffect(() => {
    if (!hasHydrated) return;
    const cartState = useCartStore.getState();
    if (accessToken && userId && !isInternalRole(userRole)) {
      if (cartState.activeUserId !== userId) {
        cartState.loadUserCart(userId);
      }
    } else if (
      (accessToken && isInternalRole(userRole) && (cartState.activeUserId !== null || cartState.items.length > 0)) ||
      (!accessToken && cartState.activeUserId !== null)
    ) {
      cartState.detachUserCart();
    }
  }, [accessToken, hasHydrated, userId, userRole]);

  useEffect(() => {
    if (!hasHydrated || !accessToken || USE_MOCK) return;
    let cancelled = false;
    authService
      .getMe()
      .then((freshProfile) => {
        if (!cancelled) {
          useAuthStore.getState().updateUser(freshProfile);
        }
      })
      .catch(() => {
        // 401 is handled globally by apiClient petcare:unauthorized event
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, hasHydrated]);

  useEffect(() => {
    const handleUnauthorized = () => {
      performLogoutCleanup(queryClient, { revokeRemote: false });
      toast.error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
    };
    window.addEventListener('petcare:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('petcare:unauthorized', handleUnauthorized);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={null}>
        <UrlSyncBridge />
      </Suspense>
      {children}
      <Toaster
        position={compact ? 'top-center' : 'bottom-right'}
        toastOptions={{
          classNames: {
            toast:
              'petcare-toast !rounded-xl !border !shadow-lg !font-sans !text-sm !font-medium',
            title: '!font-semibold !text-white',
            description: '!text-zinc-300',
            actionButton:
              '!bg-white !text-ink !font-semibold !rounded-full !px-3 !py-1 hover:!bg-zinc-200',
          },
        }}
      />
    </QueryClientProvider>
  );
}
