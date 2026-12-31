import type { UserRole } from '@common/types';

/**
 * Tài khoản nội bộ (Nhân viên, Quản trị viên, Phân tích dữ liệu):
 * chỉ xem cửa hàng/dịch vụ, không sử dụng giỏ hàng, đặt lịch hay đặt mua.
 */
export function isInternalRole(role?: UserRole | null): boolean {
  return role === 'STAFF' || role === 'ADMIN' || role === 'ANALYTICS_VIEWER';
}

export function canAccessStaffCheckin(role?: UserRole | null): boolean {
  return role === 'STAFF' || role === 'ADMIN';
}

export function canAccessAdminDashboard(role?: UserRole | null): boolean {
  return role === 'ADMIN' || role === 'ANALYTICS_VIEWER';
}

export function getInternalRoleLabel(role?: UserRole | null): string {
  if (role === 'ADMIN') return 'Quản trị viên';
  if (role === 'STAFF') return 'Nhân viên';
  if (role === 'ANALYTICS_VIEWER') return 'Phân tích dữ liệu';
  return 'Nội bộ';
}
