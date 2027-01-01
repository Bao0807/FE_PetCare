import { STORAGE_KEYS } from '@common/constants';
import type { UserProfile } from '@common/types';

export function getStoredAuthUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { user?: UserProfile | null } };
    return parsed?.state?.user ?? null;
  } catch {
    return null;
  }
}
