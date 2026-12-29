import { STORAGE_KEYS } from '@common/constants';
import type { AdminOrderRecord, AdminUserRecord, Branch, PetService, Product, VoucherRule } from '@common/types';
import { MOCK_BRANCHES } from './branches.mock';
import { MOCK_VOUCHERS } from './combos.mock';
import { MOCK_PRODUCTS } from './products.mock';
import { MOCK_SERVICES } from './services.mock';

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in restricted browsers
  }
}

const MOCK_ADMIN_USERS_KEY = `${STORAGE_KEYS.MOCK_USERS}_admin_dir`;

const SEED_ADMIN_USERS: AdminUserRecord[] = [
  {
    id: '3706d209-ebab-4535-a43b-b2974cb94dd2',
    fullName: 'Quản trị viên PetCare',
    email: 'admin@petcare.vn',
    phone: '0909 888 999',
    role: 'ADMIN',
    branchId: null,
    branchName: null,
    referralCode: 'PET_ADMIN1',
    active: true,
    createdAt: '2026-12-01T08:00:00',
    checkinCount: 0,
    orderCount: 0,
  },
  {
    id: '6fd8219e-f7a2-444f-a92d-0e87e1d1092b',
    fullName: 'Nhân viên Chi nhánh',
    email: 'staff@petcare.vn',
    phone: '0909 222 333',
    role: 'STAFF',
    branchId: 'br_q1',
    branchName: 'PetCare Quận 1 — Nguyễn Thị Minh Khai',
    referralCode: 'PET_STAFF1',
    active: true,
    createdAt: '2026-12-01T08:00:00',
    checkinCount: 4,
    orderCount: 0,
  },
  {
    id: '8dceb9ca-b953-4cf4-aad5-d84baea2e697',
    fullName: 'Nguyễn Minh Anh',
    email: 'minhanh@petcare.vn',
    phone: '0909 123 456',
    role: 'CUSTOMER',
    branchId: null,
    branchName: null,
    referralCode: 'PET_MINH99',
    active: true,
    createdAt: '2026-12-01T08:00:00',
    checkinCount: 0,
    orderCount: 3,
  },
];

export const mockAdminStore = {
  getAdminUsers(): AdminUserRecord[] {
    const stored = readJson<AdminUserRecord[]>(MOCK_ADMIN_USERS_KEY);
    if (stored && Array.isArray(stored)) return stored;
    return SEED_ADMIN_USERS.map((u) => ({ ...u }));
  },

  saveAdminUsers(users: AdminUserRecord[]): void {
    writeJson(MOCK_ADMIN_USERS_KEY, users);
  },

  getProducts(): Product[] {
    const stored = readJson<Product[]>(STORAGE_KEYS.MOCK_PRODUCTS);
    if (stored !== null && Array.isArray(stored)) return stored;
    return MOCK_PRODUCTS.map((p) => ({ ...p }));
  },

  saveProducts(products: Product[]): void {
    writeJson(STORAGE_KEYS.MOCK_PRODUCTS, products);
  },

  getServices(): PetService[] {
    const stored = readJson<PetService[]>(STORAGE_KEYS.MOCK_SERVICES);
    if (stored !== null && Array.isArray(stored)) return stored;
    return MOCK_SERVICES.map((s) => ({ ...s }));
  },

  saveServices(services: PetService[]): void {
    writeJson(STORAGE_KEYS.MOCK_SERVICES, services);
  },

  getBranches(): Branch[] {
    const stored = readJson<Branch[]>(STORAGE_KEYS.MOCK_BRANCHES);
    if (stored !== null && Array.isArray(stored)) return stored;
    return MOCK_BRANCHES.map((b) => ({
      ...b,
      servicesAvailable: [...b.servicesAvailable],
    }));
  },

  saveBranches(branches: Branch[]): void {
    writeJson(STORAGE_KEYS.MOCK_BRANCHES, branches);
  },

  getVouchers(): VoucherRule[] {
    const stored = readJson<VoucherRule[]>(STORAGE_KEYS.MOCK_VOUCHERS);
    if (stored && Array.isArray(stored)) return stored;
    return MOCK_VOUCHERS.map((v, idx) => ({
      ...v,
      active: true,
      usageCount: [48, 31, 67][idx] ?? 12,
      expiresAt: '2026-12-31',
    }));
  },

  saveVouchers(vouchers: VoucherRule[]): void {
    writeJson(STORAGE_KEYS.MOCK_VOUCHERS, vouchers);
  },

  /** Live orders placed by customer in this browser session */
  getCustomerOrders(): AdminOrderRecord[] {
    const raw = readJson<AdminOrderRecord[]>(STORAGE_KEYS.MOCK_ORDERS);
    if (!raw || !Array.isArray(raw)) return [];
    return raw.map((o) => ({
      ...o,
      customerName: o.customerName ?? '',
      customerEmail: o.customerEmail ?? '',
      customerPhone: o.customerPhone ?? '',
      branchId: o.branchId ?? o.bookings[0]?.branchId,
      branchName: o.branchName ?? o.bookings[0]?.branchName,
    }));
  },

  saveCustomerOrders(orders: AdminOrderRecord[]): void {
    writeJson(STORAGE_KEYS.MOCK_ORDERS, orders);
  },

  getAllOrders(): AdminOrderRecord[] {
    return this.getCustomerOrders().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  saveOrderMutation(updatedOrder: AdminOrderRecord): void {
    const orders = this.getCustomerOrders();
    const index = orders.findIndex((o) => o.orderId === updatedOrder.orderId);
    if (index >= 0) {
      orders[index] = updatedOrder;
      this.saveCustomerOrders(orders);
    }
  },

  resetAll(): void {
    localStorage.removeItem(STORAGE_KEYS.MOCK_PRODUCTS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_SERVICES);
    localStorage.removeItem(STORAGE_KEYS.MOCK_BRANCHES);
    localStorage.removeItem(STORAGE_KEYS.MOCK_VOUCHERS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_ORDERS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_EVENTS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_NOTIFICATIONS);
    localStorage.removeItem(MOCK_ADMIN_USERS_KEY);
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith(`${STORAGE_KEYS.MOCK_NOTIFICATIONS}_`)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors
    }
  },
};
