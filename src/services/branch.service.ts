import { API_ENDPOINTS } from '@common/constants';
import type { Branch, TimeSlot } from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';
import { buildMockTimeSlots } from '@mocks/branches.mock';

const delay = (ms = 140) => new Promise((r) => setTimeout(r, ms));

export const branchService = {
  async getBranches(): Promise<Branch[]> {
    if (!USE_MOCK) {
      return apiRequest<Branch[]>(API_ENDPOINTS.BRANCHES.LIST);
    }
    await delay();
    return mockAdminStore.getBranches();
  },

  async getBranchBySlug(slug: string): Promise<Branch | null> {
    if (!USE_MOCK) {
      return apiRequest<Branch>(API_ENDPOINTS.BRANCHES.BY_SLUG(slug));
    }
    await delay(100);
    return mockAdminStore.getBranches().find((b) => b.slug === slug) ?? null;
  },

  async getTimeSlots(branchId: string, serviceId: string, dateIso: string): Promise<TimeSlot[]> {
    if (!USE_MOCK) {
      const params = new URLSearchParams({ serviceId, date: dateIso });
      return apiRequest<TimeSlot[]>(`${API_ENDPOINTS.BRANCHES.SLOTS(branchId)}?${params.toString()}`);
    }
    await delay(180);
    const branch = mockAdminStore.getBranches().find((b) => b.id === branchId);
    const allOrders = mockAdminStore.getAllOrders();
    return buildMockTimeSlots(branchId, dateIso, allOrders, branch?.name);
  },
};
