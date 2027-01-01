export type UserRole = 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'ANALYTICS_VIEWER';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  branchId?: string | null;
  referralCode: string;
  defaultAddress?: string;
  notifyVaccineEmail?: boolean;
  notifyPromoEmail?: boolean;
}

export interface PetProfile {
  id: string;
  name: string;
  petType: 'DOG' | 'CAT';
  breed?: string;
  weightKg: number;
  lastVaccineDate?: string;
  notes?: string;
}

export interface UpdateProfilePayload {
  fullName: string;
  phone: string;
  defaultAddress?: string;
  notifyVaccineEmail?: boolean;
  notifyPromoEmail?: boolean;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface PetUpsertPayload {
  name: string;
  petType: 'DOG' | 'CAT';
  breed?: string;
  weightKg: number;
  lastVaccineDate?: string;
  notes?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: UserProfile;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}
