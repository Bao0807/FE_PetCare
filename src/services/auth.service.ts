import { API_ENDPOINTS, STORAGE_KEYS } from '@common/constants';
import type {
  AuthResponse,
  ChangePasswordPayload,
  LoginPayload,
  PetProfile,
  PetUpsertPayload,
  RegisterPayload,
  UpdateProfilePayload,
  UserProfile,
  UserRole,
} from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

const DEMO_CUSTOMER_EMAIL = 'minhanh@petcare.vn';

function deriveMockUserId(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `usr_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function isDemoCustomerUserId(userId?: string): boolean {
  if (!userId) return false;
  return userId === deriveMockUserId(DEMO_CUSTOMER_EMAIL);
}

function inferDemoRole(email: string): UserRole {
  const normalized = email.trim().toLowerCase();
  const local = normalized.split('@')[0] ?? '';
  if (local === 'admin' || local.startsWith('admin.') || local.startsWith('admin_')) {
    return 'ADMIN';
  }
  if (local === 'staff' || local.startsWith('staff.') || local.startsWith('staff_')) {
    return 'STAFF';
  }
  return 'CUSTOMER';
}

interface StoredMockAccount {
  user: UserProfile;
  password: string;
}

function readMockUsers(): Record<string, StoredMockAccount> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOCK_USERS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredMockAccount>) : {};
  } catch {
    return {};
  }
}

function saveMockUsers(map: Record<string, StoredMockAccount>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MOCK_USERS, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function getCurrentAuthEmail(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { user?: { email?: string } | null } };
    return parsed?.state?.user?.email?.trim().toLowerCase() ?? null;
  } catch {
    return null;
  }
}

const DEFAULT_DEMO_PETS: PetProfile[] = [
  {
    id: 'pet_demo_1',
    name: 'Mochi',
    petType: 'DOG',
    breed: 'Poodle Tiny',
    weightKg: 4.5,
    lastVaccineDate: '2026-07-10',
    notes: 'Bé ngoan, hơi nhát tiếng máy sấy công suất lớn',
  },
  {
    id: 'pet_demo_2',
    name: 'Bông',
    petType: 'CAT',
    breed: 'Mèo Anh lông ngắn',
    weightKg: 3.8,
    lastVaccineDate: '2026-02-20',
    notes: 'Cần phòng tắm cách âm và lược chải gỡ rối nhẹ nhàng',
  },
];

function readLocalPets(userId?: string): PetProfile[] {
  try {
    const key = `${STORAGE_KEYS.MOCK_PETS}_${userId ?? 'guest'}`;
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as PetProfile[];
    const initial = isDemoCustomerUserId(userId) ? DEFAULT_DEMO_PETS : [];
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  } catch {
    return isDemoCustomerUserId(userId) ? DEFAULT_DEMO_PETS : [];
  }
}

function saveLocalPets(pets: PetProfile[], userId?: string): void {
  try {
    const key = `${STORAGE_KEYS.MOCK_PETS}_${userId ?? 'guest'}`;
    localStorage.setItem(key, JSON.stringify(pets));
  } catch {
    // Ignore quota errors
  }
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (!USE_MOCK) {
      return apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    await delay();
    const email = payload.email.trim().toLowerCase();
    const registry = readMockUsers();
    const existing = registry[email];

    if (existing) {
      if (existing.password !== payload.password) {
        throw new Error('Email hoặc mật khẩu không chính xác.');
      }
      return {
        accessToken: `mock_jwt_${Date.now()}`,
        user: existing.user,
      };
    }

    const role = inferDemoRole(email);
    const localSlug =
      email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'PET';
    const user: UserProfile = {
      id: deriveMockUserId(email),
      fullName:
        role === 'ADMIN'
          ? 'Quản trị viên PetCare'
          : role === 'STAFF'
            ? 'Nhân viên Chi nhánh'
            : email === DEMO_CUSTOMER_EMAIL
              ? 'Nguyễn Minh Anh'
              : email.split('@')[0],
      email,
      phone: '0909 123 456',
      role,
      referralCode: email === DEMO_CUSTOMER_EMAIL ? 'PET_MINH99' : `PET_${localSlug}`,
      defaultAddress:
        email === DEMO_CUSTOMER_EMAIL
          ? '128 Nguyễn Thị Minh Khai, Phường Bến Nghé, Quận 1, TP.HCM'
          : '',
      notifyVaccineEmail: true,
      notifyPromoEmail: true,
    };

    registry[email] = { user, password: payload.password };
    saveMockUsers(registry);

    return {
      accessToken: `mock_jwt_${Date.now()}`,
      user,
    };
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    if (!USE_MOCK) {
      return apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.REGISTER, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    await delay();
    const email = payload.email.trim().toLowerCase();
    const registry = readMockUsers();
    if (registry[email]) {
      throw new Error('Email này đã được đăng ký tài khoản. Vui lòng đăng nhập.');
    }

    const refSuffix =
      email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'USER';
    const user: UserProfile = {
      id: deriveMockUserId(email),
      fullName: payload.fullName.trim(),
      email,
      phone: payload.phone.trim(),
      role: 'CUSTOMER',
      referralCode: `PET_${refSuffix}`,
      defaultAddress: '',
      notifyVaccineEmail: true,
      notifyPromoEmail: true,
    };

    registry[email] = { user, password: payload.password };
    saveMockUsers(registry);

    return {
      accessToken: `mock_jwt_${Date.now()}`,
      user,
    };
  },

  async updateProfile(payload: UpdateProfilePayload, currentUser: UserProfile): Promise<UserProfile> {
    if (!USE_MOCK) {
      try {
        return await apiRequest<UserProfile>(API_ENDPOINTS.AUTH.ME, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } catch {
        // Fallback smoothly if BE has not exposed PUT /auth/me yet
      }
    }
    await delay(140);
    const updated: UserProfile = {
      ...currentUser,
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      defaultAddress: payload.defaultAddress?.trim() ?? '',
      notifyVaccineEmail: payload.notifyVaccineEmail ?? currentUser.notifyVaccineEmail,
      notifyPromoEmail: payload.notifyPromoEmail ?? currentUser.notifyPromoEmail,
    };
    const email = updated.email.trim().toLowerCase();
    const registry = readMockUsers();
    if (registry[email]) {
      registry[email] = { ...registry[email], user: updated };
      saveMockUsers(registry);
    }
    return updated;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    if (!USE_MOCK) {
      return apiRequest<{ message: string }>(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    await delay(180);
    if (payload.currentPassword.length < 6) {
      throw new Error('Mật khẩu hiện tại không chính xác.');
    }
    if (payload.newPassword === payload.currentPassword) {
      throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại.');
    }
    const email = getCurrentAuthEmail();
    if (email) {
      const registry = readMockUsers();
      const entry = registry[email];
      if (entry && entry.password !== payload.currentPassword) {
        throw new Error('Mật khẩu hiện tại không chính xác.');
      }
      if (entry) {
        registry[email] = { ...entry, password: payload.newPassword };
        saveMockUsers(registry);
      }
    }
    return { message: 'Đã cập nhật mật khẩu mới thành công!' };
  },

  async getMyPets(userId?: string): Promise<PetProfile[]> {
    if (!USE_MOCK) {
      try {
        return await apiRequest<PetProfile[]>(API_ENDPOINTS.PETS.LIST);
      } catch {
        return readLocalPets(userId);
      }
    }
    await delay(100);
    return readLocalPets(userId);
  },

  async upsertPet(payload: PetUpsertPayload, userId?: string, petId?: string): Promise<PetProfile> {
    if (!USE_MOCK) {
      try {
        return await apiRequest<PetProfile>(
          petId ? API_ENDPOINTS.PETS.BY_ID(petId) : API_ENDPOINTS.PETS.LIST,
          {
            method: petId ? 'PUT' : 'POST',
            body: JSON.stringify(payload),
          }
        );
      } catch {
        // Fallback to local storage when optional BE endpoint is pending
      }
    }
    await delay(120);
    const list = readLocalPets(userId);
    if (petId) {
      const next = list.map((p) => (p.id === petId ? { ...p, ...payload } : p));
      saveLocalPets(next, userId);
      return next.find((p) => p.id === petId)!;
    }
    const created: PetProfile = {
      id: `pet_${Date.now()}`,
      name: payload.name.trim(),
      petType: payload.petType,
      breed: payload.breed?.trim() || undefined,
      weightKg: payload.weightKg,
      lastVaccineDate: payload.lastVaccineDate || undefined,
      notes: payload.notes?.trim() || undefined,
    };
    saveLocalPets([created, ...list], userId);
    return created;
  },

  async deletePet(petId: string, userId?: string): Promise<void> {
    if (!USE_MOCK) {
      try {
        await apiRequest(API_ENDPOINTS.PETS.BY_ID(petId), { method: 'DELETE' });
        return;
      } catch {
        // Fallback to local storage
      }
    }
    await delay(100);
    const next = readLocalPets(userId).filter((p) => p.id !== petId);
    saveLocalPets(next, userId);
  },
};
