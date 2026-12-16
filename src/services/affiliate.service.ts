import { API_ENDPOINTS, EVENT_NAMES, STORAGE_KEYS } from '@common/constants';
import type { AffiliateSummary, TrackingEventPayload } from '@common/types';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { mockAdminStore } from '@mocks/adminStore.mock';

const delay = (ms = 160) => new Promise((r) => setTimeout(r, ms));
const COMMISSION_RATE = 0.05;

function readTrackedAffiliateEvents(referralCode: string): TrackingEventPayload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOCK_EVENTS);
    if (!raw) return [];
    const events = JSON.parse(raw) as TrackingEventPayload[];
    if (!Array.isArray(events)) return [];
    return events.filter(
      (e) => e.eventName === EVENT_NAMES.AFFILIATE_CLICK && e.refCode === referralCode
    );
  } catch {
    return [];
  }
}

export const affiliateService = {
  async getSummary(referralCode = 'PET_MINH99'): Promise<AffiliateSummary> {
    if (!USE_MOCK) {
      return apiRequest<AffiliateSummary>(API_ENDPOINTS.AFFILIATE.SUMMARY);
    }

    await delay();
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://fe-pet-care.vercel.app';

    const clickEvents = readTrackedAffiliateEvents(referralCode);
    const uniqueSessions = new Set(clickEvents.map((e) => e.sessionId));
    const liveTotalClicks = clickEvents.length;
    const liveValidClicks = uniqueSessions.size;
    const liveSuspiciousClicks = Math.max(0, liveTotalClicks - liveValidClicks);

    const allOrders = mockAdminStore.getAllOrders();
    const matchingOrders = allOrders
      .filter(
        (o) =>
          o.refCode === referralCode &&
          o.status !== 'CANCELLED' &&
          o.status !== 'FAILED' &&
          o.status !== 'PENDING_PAYMENT'
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const liveConvertedOrders = matchingOrders.filter((o) => !o.isHistoricalSeed);
    const totalConverted = matchingOrders.length;
    const totalClicks = Math.max(liveTotalClicks, totalConverted);
    const validClicks = Math.max(liveValidClicks, totalConverted);
    const suspiciousClicks = liveSuspiciousClicks;
    const estimatedCommission = matchingOrders.reduce(
      (sum, o) => sum + Math.round(o.totalAmount * COMMISSION_RATE),
      0
    );
    const conversionRate =
      validClicks > 0 ? Number(((totalConverted / validClicks) * 100).toFixed(1)) : 0;

    return {
      referralCode,
      referralUrl: `${origin}/?ref=${referralCode}&utm_source=affiliate&utm_medium=referral`,
      commissionRate: COMMISSION_RATE,
      totalClicks,
      validClicks,
      suspiciousClicks,
      convertedOrders: totalConverted,
      conversionRate,
      estimatedCommission: liveConvertedOrders.length > 0 || matchingOrders.length > 0 ? estimatedCommission : 0,
      recentConversions: matchingOrders.slice(0, 10).map((ord) => ({
        orderCode: ord.orderCode,
        createdAt: ord.createdAt,
        orderAmount: ord.totalAmount,
        commission: Math.round(ord.totalAmount * COMMISSION_RATE),
        status: ord.status,
      })),
    };
  },
};
