import { API_ENDPOINTS } from '@common/constants';
import type { AuthResponse, LoginPayload, RegisterPayload } from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (!USE_MOCK) {
      return apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    await delay();
    const isStaff = payload.email.toLowerCase().includes('staff');
    const isAdmin = payload.email.toLowerCase().includes('admin');
    const namePrefix = payload.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'PET';

    return {
      accessToken: `mock_jwt_${Date.now()}`,
      user: {
        id: `usr_${namePrefix.toLowerCase()}`,
        fullName: isAdmin ? 'Quản trị viên PetCare' : isStaff ? 'Nhân viên Chi nhánh' : 'Nguyễn Minh Anh',
        email: payload.email,
        phone: '0909 123 456',
        role: isAdmin ? 'ADMIN' : isStaff ? 'STAFF' : 'CUSTOMER',
        referralCode: `PET_${namePrefix}`,
      },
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
    const refSuffix = payload.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'USER';
    return {
      accessToken: `mock_jwt_${Date.now()}`,
      user: {
        id: `usr_${Date.now()}`,
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        role: 'CUSTOMER',
        referralCode: `PET_${refSuffix}`,
      },
    };
  },
};
