import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@common/constants';
import type { UserProfile } from '@common/types';
import { useCartStore } from './cart.store';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  justLoggedOut: boolean;
  setAuth: (user: UserProfile, accessToken: string) => void;
  logout: () => void;
  clearJustLoggedOut: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      justLoggedOut: false,
      setAuth: (user, accessToken) => {
        const prevUser = get().user;
        if (prevUser && prevUser.id !== user.id) {
          useCartStore.getState().clearCart();
        }
        set({ user, accessToken, justLoggedOut: false });
      },
      logout: () => {
        useCartStore.getState().clearCart();
        set({ user: null, accessToken: null, justLoggedOut: true });
      },
      clearJustLoggedOut: () => set({ justLoggedOut: false }),
    }),
    {
      name: STORAGE_KEYS.AUTH,
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
      }),
    }
  )
);
