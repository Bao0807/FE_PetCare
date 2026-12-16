import { STORAGE_KEYS } from '@common/constants';
import type { AdminOrderRecord, Branch, PetService, Product, VoucherRule } from '@common/types';
import { getHistoricalSeedOrders } from './analyticsSeed.mock';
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

export const mockAdminStore = {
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
      customerName: o.customerName ?? 'Nguyễn Minh Anh',
      customerEmail: o.customerEmail ?? 'minhanh@petcare.vn',
      customerPhone: o.customerPhone ?? '0909 123 456',
      branchId: o.branchId ?? (o.bookings[0] ? 'br_q1' : undefined),
      branchName: o.branchName ?? o.bookings[0]?.branchName,
    }));
  },

  saveCustomerOrders(orders: AdminOrderRecord[]): void {
    writeJson(STORAGE_KEYS.MOCK_ORDERS, orders);
  },

  /** Full combined order table (live customer orders + 360 historical 6-month orders) */
  getAllOrders(): AdminOrderRecord[] {
    const seeded = readJson<AdminOrderRecord[]>(STORAGE_KEYS.MOCK_ADMIN_SEEDED);
    const live = this.getCustomerOrders();

    if (seeded && Array.isArray(seeded) && seeded.length > 0) {
      const liveIds = new Set(live.map((o) => o.orderId));
      const historicalOnly = seeded.filter((o) => !liveIds.has(o.orderId));
      return [...live, ...historicalOnly].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    const initialSeed = getHistoricalSeedOrders();
    writeJson(STORAGE_KEYS.MOCK_ADMIN_SEEDED, initialSeed);
    const liveIds = new Set(live.map((o) => o.orderId));
    return [...live, ...initialSeed.filter((o) => !liveIds.has(o.orderId))].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  saveOrderMutation(updatedOrder: AdminOrderRecord): void {
    const live = this.getCustomerOrders();
    const liveIdx = live.findIndex((o) => o.orderId === updatedOrder.orderId);
    if (liveIdx >= 0) {
      const nextLive = [...live];
      nextLive[liveIdx] = updatedOrder;
      this.saveCustomerOrders(nextLive);
    }

    const seeded = readJson<AdminOrderRecord[]>(STORAGE_KEYS.MOCK_ADMIN_SEEDED) ?? getHistoricalSeedOrders();
    const seedIdx = seeded.findIndex((o) => o.orderId === updatedOrder.orderId);
    if (seedIdx >= 0) {
      const nextSeed = [...seeded];
      nextSeed[seedIdx] = updatedOrder;
      writeJson(STORAGE_KEYS.MOCK_ADMIN_SEEDED, nextSeed);
    }
  },

  resetAll(): void {
    localStorage.removeItem(STORAGE_KEYS.MOCK_PRODUCTS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_SERVICES);
    localStorage.removeItem(STORAGE_KEYS.MOCK_BRANCHES);
    localStorage.removeItem(STORAGE_KEYS.MOCK_VOUCHERS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_ADMIN_SEEDED);
    localStorage.removeItem(STORAGE_KEYS.MOCK_ORDERS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_EVENTS);
    localStorage.removeItem(STORAGE_KEYS.MOCK_NOTIFICATIONS);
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
