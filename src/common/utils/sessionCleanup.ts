import type { QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export function performLogoutCleanup(queryClient: QueryClient): void {
  useCartStore.getState().detachUserCart();
  useAuthStore.getState().logout();
  queryClient.removeQueries({ queryKey: ['support-chat'] });
  queryClient.removeQueries({ queryKey: ['my-orders'] });
  queryClient.removeQueries({ queryKey: ['my-pets'] });
  queryClient.removeQueries({ queryKey: ['my-notifications'] });
  queryClient.removeQueries({ queryKey: ['affiliate-summary'] });
  queryClient.removeQueries({ queryKey: ['admin-orders'] });
  queryClient.removeQueries({ queryKey: ['admin-analytics'] });
  queryClient.removeQueries({ queryKey: ['admin-tracking-events'] });
}

export function getSafeRedirectPath(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  return trimmed;
}
