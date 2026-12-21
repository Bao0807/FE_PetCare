import { API_ENDPOINTS, ROUTES, STORAGE_KEYS } from '@common/constants';
import type { CreateNotificationInput, CustomerNotification, PetProfile } from '@common/types';
import { formatDateVi, getStoredAuthUser, toLocalIsoDate } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';
import { isDemoCustomerUserId } from './auth.service';

const MAX_NOTIFICATIONS = 50;

function getCurrentAuthUserId(): string | undefined {
  return getStoredAuthUser()?.id;
}

function notificationStorageKey(userId?: string): string {
  return `${STORAGE_KEYS.MOCK_NOTIFICATIONS}_${userId || getCurrentAuthUserId() || 'guest'}`;
}

function readStoredNotifications(userId?: string): CustomerNotification[] | null {
  try {
    const raw = localStorage.getItem(notificationStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomerNotification[]) : null;
  } catch {
    return null;
  }
}

function saveStoredNotifications(list: CustomerNotification[], userId?: string): void {
  try {
    localStorage.setItem(notificationStorageKey(userId), JSON.stringify(list.slice(0, MAX_NOTIFICATIONS)));
  } catch {
    // Ignore storage quota errors
  }
}

function buildInitialSeedNotifications(userId?: string): CustomerNotification[] {
  if (!isDemoCustomerUserId(userId)) return [];
  const now = Date.now();
  return [
    {
      id: 'ntf_seed_spa_done',
      category: 'BOOKING',
      tone: 'success',
      title: 'Dịch vụ Spa cho bé Mochi đã hoàn thành',
      message:
        'Bé Mochi đã hoàn tất gói Tắm & Vệ sinh toàn diện tại PetCare Quận 1 — bạn có thể đến quầy lễ tân đón bé.',
      createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
      isRead: false,
      actionPath: ROUTES.ACCOUNT_BOOKINGS,
      dedupeKey: 'seed_spa_done',
    },
    {
      id: 'ntf_seed_order_ready',
      category: 'ORDER',
      tone: 'info',
      title: 'Đơn hàng đang được chuẩn bị tại chi nhánh',
      message:
        'Hạt Royal Canin & phụ kiện của bạn đã sẵn sàng nhận tại quầy hoặc bàn giao đơn vị vận chuyển.',
      createdAt: new Date(now - 4 * 3600 * 1000).toISOString(),
      isRead: true,
      actionPath: ROUTES.ACCOUNT_ORDERS,
      dedupeKey: 'seed_order_ready',
    },
  ];
}

function readLocalPetsSnapshot(userId?: string): PetProfile[] {
  try {
    const resolvedUserId = userId || getCurrentAuthUserId() || 'guest';
    const key = `${STORAGE_KEYS.MOCK_PETS}_${resolvedUserId}`;
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PetProfile[]) : [];
  } catch {
    return [];
  }
}

function syncUpcomingVaccineReminders(
  current: CustomerNotification[],
  userId?: string
): CustomerNotification[] {
  const pets = readLocalPetsSnapshot(userId);
  if (pets.length === 0) return current;

  const existingKeys = new Set(current.map((n) => n.dedupeKey).filter(Boolean));
  const additions: CustomerNotification[] = [];
  const nowMs = Date.now();

  for (const pet of pets) {
    if (!pet.lastVaccineDate) continue;
    const base = new Date(`${pet.lastVaccineDate}T00:00:00`);
    if (Number.isNaN(base.getTime())) continue;
    const next = new Date(base);
    next.setFullYear(next.getFullYear() + 1);
    const diffDays = Math.ceil((next.getTime() - nowMs) / 86400000);
    if (diffDays > 45) continue;

    const nextIso = toLocalIsoDate(next);
    const dedupeKey = `vaccine_${pet.id}_${nextIso}`;
    if (existingKeys.has(dedupeKey)) continue;

    additions.push({
      id: `ntf_${Date.now()}_${pet.id}`,
      category: 'VACCINE',
      tone: 'warning',
      title:
        diffDays <= 0
          ? `Bé ${pet.name} đã đến hạn tiêm phòng nhắc lại`
          : `Nhắc lịch tiêm phòng cho bé ${pet.name}`,
      message:
        diffDays <= 0
          ? `Mũi tiêm nhắc lại của bé ${pet.name} dự kiến ngày ${formatDateVi(nextIso)}. Đặt lịch khám thú y ngay để đảm bảo sức khỏe.`
          : `Mũi tiêm nhắc lại của bé ${pet.name} dự kiến ngày ${formatDateVi(nextIso)} (còn ${diffDays} ngày).`,
      createdAt: new Date(nowMs - 60 * 60 * 1000).toISOString(),
      isRead: false,
      actionPath: ROUTES.ACCOUNT_PETS,
      dedupeKey,
    });
  }

  if (additions.length === 0) return current;
  const merged = [...additions, ...current].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  saveStoredNotifications(merged, userId);
  return merged;
}

function ensureLocalNotifications(userId?: string): CustomerNotification[] {
  let list = readStoredNotifications(userId);
  if (!list) {
    list = buildInitialSeedNotifications(userId);
    saveStoredNotifications(list, userId);
  }
  return syncUpcomingVaccineReminders(list, userId);
}

export const notificationService = {
  async getMyNotifications(userId?: string): Promise<CustomerNotification[]> {
    if (!USE_MOCK) {
      return apiRequest<CustomerNotification[]>(API_ENDPOINTS.NOTIFICATIONS.LIST);
    }
    return ensureLocalNotifications(userId);
  },

  pushNotification(input: CreateNotificationInput): CustomerNotification {
    const targetUserId = input.userId;
    const current = readStoredNotifications(targetUserId) ?? buildInitialSeedNotifications(targetUserId);
    if (input.dedupeKey && current.some((n) => n.dedupeKey === input.dedupeKey)) {
      return current.find((n) => n.dedupeKey === input.dedupeKey)!;
    }

    const created: CustomerNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: input.category,
      tone: input.tone,
      title: input.title,
      message: input.message,
      createdAt: input.createdAt ?? new Date().toISOString(),
      isRead: input.isRead ?? false,
      actionPath: input.actionPath,
      orderCode: input.orderCode,
      bookingId: input.bookingId,
      dedupeKey: input.dedupeKey,
    };

    saveStoredNotifications([created, ...current], targetUserId);
    return created;
  },

  async markAsRead(id: string): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id), { method: 'PATCH' });
      return;
    }
    const current = readStoredNotifications();
    if (!current) return;
    saveStoredNotifications(current.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  },

  async markAllAsRead(): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ, { method: 'PATCH' });
      return;
    }
    const current = readStoredNotifications();
    if (!current) return;
    saveStoredNotifications(current.map((n) => ({ ...n, isRead: true })));
  },

  async clearReadNotifications(): Promise<void> {
    if (!USE_MOCK) {
      await apiRequest(API_ENDPOINTS.NOTIFICATIONS.CLEAR_READ, { method: 'DELETE' });
      return;
    }
    const current = readStoredNotifications();
    if (!current) return;
    saveStoredNotifications(current.filter((n) => !n.isRead));
  },

  async subscribeNewsletter(
    email: string,
    source = 'footer'
  ): Promise<{ subscribed: boolean; alreadySubscribed: boolean; email: string; message: string }> {
    const cleaned = email.trim().toLowerCase();
    if (!USE_MOCK) {
      return apiRequest<{
        subscribed: boolean;
        alreadySubscribed: boolean;
        email: string;
        message: string;
      }>(API_ENDPOINTS.NEWSLETTER.SUBSCRIBE, {
        method: 'POST',
        body: JSON.stringify({ email: cleaned, source }),
      });
    }
    return {
      subscribed: true,
      alreadySubscribed: false,
      email: cleaned,
      message: 'Đã đăng ký nhận Tạp chí & Lịch ưu đãi từ PetCare!',
    };
  },
};
