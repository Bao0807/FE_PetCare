import { API_ENDPOINTS } from '@common/constants';
import type { AffiliateSummary } from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';

const delay = (ms = 160) => new Promise((r) => setTimeout(r, ms));

export const affiliateService = {
  async getSummary(referralCode = 'PET_MINH99'): Promise<AffiliateSummary> {
    if (!USE_MOCK) {
      return apiRequest<AffiliateSummary>(API_ENDPOINTS.AFFILIATE.SUMMARY);
    }

    await delay();
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fe-pet-care.vercel.app';
    return {
      referralCode,
      referralUrl: `${origin}/?ref=${referralCode}&utm_source=affiliate&utm_medium=referral`,
      commissionRate: 0.05,
      totalClicks: 184,
      validClicks: 171,
      suspiciousClicks: 13,
      convertedOrders: 14,
      conversionRate: 8.2,
      estimatedCommission: 465000,
      recentConversions: [
        { orderCode: 'PC884120', createdAt: '2026-12-07T14:20:00Z', orderAmount: 649000, commission: 32450, status: 'COMPLETED' },
        { orderCode: 'PC884089', createdAt: '2026-12-06T09:45:00Z', orderAmount: 515000, commission: 25750, status: 'PAID' },
        { orderCode: 'PC883942', createdAt: '2026-12-04T18:10:00Z', orderAmount: 890000, commission: 44500, status: 'COMPLETED' },
      ],
    };
  },
};
