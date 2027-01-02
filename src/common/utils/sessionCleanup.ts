import type { QueryClient } from '@tanstack/react-query';
import { API_ENDPOINTS } from '@common/constants';
import { API_BASE_URL, USE_MOCK } from '@lib/apiClient';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export interface LogoutCleanupOptions {
  /**
   * When true (default for user-initiated logout), notifies the backend to bump
   * tokenVersion and immediately revoke the current JWT server-side.
   */
  revokeRemote?: boolean;
}

export function performLogoutCleanup(
  queryClient: QueryClient,
  options: LogoutCleanupOptions = {}
): void {
  const { revokeRemote = true } = options;
  const currentToken = useAuthStore.getState().accessToken;

  if (revokeRemote && currentToken && !USE_MOCK && typeof fetch === 'function') {
    void fetch(`${API_BASE_URL}${API_ENDPOINTS.AUTH.LOGOUT}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${currentToken}`,
      },
      keepalive: true,
    }).catch(() => {
      // Best-effort remote revocation; client state is always cleared immediately.
    });
  }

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
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}
