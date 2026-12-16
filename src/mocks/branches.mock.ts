import type { AdminOrderRecord, Branch, TimeSlot } from '@common/types';
import { getTodayIsoDate } from '@common/utils/formatDate';

export const MOCK_BRANCHES: Branch[] = [
  {
    id: 'br_q1',
    slug: 'petcare-quan-1-tp-hcm',
    name: 'PetCare Quận 1 — Nguyễn Thị Minh Khai',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    address: '128 Nguyễn Thị Minh Khai, Phường Bến Nghé, Quận 1, TP.HCM',
    phone: '028 3822 6868',
    openHours: '08:00 - 21:00 (T2 - CN)',
    lat: 10.7769,
    lng: 106.6951,
    imageUrl: '/images/banner-spa-hero.webp',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_dog', 'srv_vaccine_cat', 'srv_dental', 'srv_cat_groom', 'srv_puppy_first'],
    ratingAvg: 4.9,
    reviewCount: 248,
  },
  {
    id: 'br_pn',
    slug: 'petcare-phu-nhuan-tp-hcm',
    name: 'PetCare Phú Nhuận — Phan Xích Long',
    district: 'Quận Phú Nhuận',
    city: 'TP. Hồ Chí Minh',
    address: '215 Phan Xích Long, Phường 2, Quận Phú Nhuận, TP.HCM',
    phone: '028 3995 6868',
    openHours: '08:00 - 21:00 (T2 - CN)',
    lat: 10.7992,
    lng: 106.6881,
    imageUrl: '/images/banner-shop-hero.webp',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_dog', 'srv_hotel_vip', 'srv_cat_groom', 'srv_puppy_first'],
    ratingAvg: 4.8,
    reviewCount: 186,
  },
  {
    id: 'br_td',
    slug: 'petcare-thu-duc-tp-hcm',
    name: 'PetCare TP. Thủ Đức — Thảo Điền',
    district: 'TP. Thủ Đức',
    city: 'TP. Hồ Chí Minh',
    address: '45 Xuân Thủy, Phường Thảo Điền, TP. Thủ Đức, TP.HCM',
    phone: '028 3744 6868',
    openHours: '08:30 - 21:00 (T2 - CN)',
    lat: 10.8038,
    lng: 106.7335,
    imageUrl: '/images/banner-combo-hero.webp',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_cat', 'srv_hotel_vip', 'srv_spa_herbal', 'srv_cat_groom', 'srv_puppy_first'],
    ratingAvg: 4.9,
    reviewCount: 164,
  },
  {
    id: 'br_cg',
    slug: 'petcare-cau-giay-ha-noi',
    name: 'PetCare Cầu Giấy — Trung Hòa',
    district: 'Quận Cầu Giấy',
    city: 'Hà Nội',
    address: '86 Trung Hòa, Phường Trung Hòa, Quận Cầu Giấy, Hà Nội',
    phone: '024 3782 6868',
    openHours: '08:00 - 20:30 (T2 - CN)',
    lat: 21.0136,
    lng: 105.8005,
    imageUrl: '/images/srv-grooming-korean.webp',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_dog', 'srv_vaccine_cat', 'srv_cat_groom', 'srv_puppy_first'],
    ratingAvg: 4.8,
    reviewCount: 142,
  },
];

const BASE_HOURS = [
  ['08:30', '09:30'],
  ['09:30', '10:30'],
  ['10:30', '11:30'],
  ['13:30', '14:30'],
  ['14:30', '15:30'],
  ['15:30', '16:30'],
  ['16:30', '17:30'],
  ['18:00', '19:00'],
  ['19:00', '20:00'],
] as const;

export function buildMockTimeSlots(
  branchId: string,
  dateIso: string,
  orders: AdminOrderRecord[] = [],
  branchName?: string
): TimeSlot[] {
  const seed = [...`${branchId}-${dateIso}`].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const todayIso = getTodayIsoDate();
  const now = new Date();
  const nowLeadMinutes = now.getHours() * 60 + now.getMinutes() + 15;

  return BASE_HOURS.map(([startTime, endTime], idx) => {
    const capacity = 4;
    const baseBooked = (seed + idx * 3) % 5;

    let liveBooked = 0;
    for (const ord of orders) {
      if (ord.isHistoricalSeed) continue;
      if (ord.status === 'CANCELLED' || ord.status === 'FAILED') continue;
      for (const bk of ord.bookings) {
        if (bk.status === 'CANCELLED') continue;
        const matchesBranch =
          (bk.branchId ? bk.branchId === branchId : ord.branchId === branchId) ||
          Boolean(branchName && bk.branchName === branchName);
        if (matchesBranch && bk.bookingDate === dateIso && bk.startTime === startTime) {
          liveBooked += 1;
        }
      }
    }

    const clampedBooked = Math.min(capacity, baseBooked + liveBooked);
    const [hh, mm] = startTime.split(':').map(Number);
    const slotStartMinutes = (hh || 0) * 60 + (mm || 0);
    const isPast =
      dateIso < todayIso || (dateIso === todayIso && slotStartMinutes <= nowLeadMinutes);

    return {
      slotId: `${branchId}_${dateIso}_${startTime.replace(':', '')}`,
      startTime,
      endTime,
      capacity,
      bookedCount: clampedBooked,
      available: !isPast && clampedBooked < capacity,
      isPast,
    };
  });
}
