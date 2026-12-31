import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@common/constants';
import type { UserProfile } from '@common/types';
import { isInternalRole } from '@common/utils/roleAccess';
import { useCartStore } from './cart.store';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  setAuth: (user: UserProfile, accessToken: string) => void;
  updateUser: (partial: Partial<UserProfile>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      setAuth: (user, accessToken) => {
        set({ user, accessToken });
        if (isInternalRole(user.role)) {
          useCartStore.getState().detachUserCart();
        } else {
          useCartStore.getState().loadUserCart(user.id);
        }
      },
      updateUser: (partial) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...partial } : null,
        })),
      logout: () => {
        useCartStore.getState().detachUserCart();
        set({ user: null, accessToken: null });
      },
    }),
    { name: STORAGE_KEYS.AUTH }
  )
);
