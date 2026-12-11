import type { Branch, TimeSlot } from '@common/types';

export const MOCK_BRANCHES: Branch[] = [
  {
    id: 'br_q1',
    slug: 'petcare-quan-1-tp-hcm',
    name: 'PetCare Quận 1 — Nguyễn Thị Minh Khai',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    address: '128 Nguyễn Thị Minh Khai, Phường 6, Quận 1, TP.HCM',
    phone: '028 3822 6868',
    openHours: '08:00 - 21:00 (T2 - CN)',
    lat: 10.7769,
    lng: 106.6951,
    imageUrl: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=640&q=75',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_dog', 'srv_vaccine_cat', 'srv_dental'],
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
    imageUrl: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=640&q=75',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_dog', 'srv_hotel_vip'],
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
    imageUrl: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=640&q=75',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_cat', 'srv_hotel_vip', 'srv_spa_herbal'],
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
    imageUrl: 'https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=640&q=75',
    servicesAvailable: ['srv_spa_basic', 'srv_groom_style', 'srv_vet_check', 'srv_vaccine_dog', 'srv_vaccine_cat'],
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

export function buildMockTimeSlots(branchId: string, dateIso: string): TimeSlot[] {
  const seed = [...`${branchId}-${dateIso}`].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return BASE_HOURS.map(([startTime, endTime], idx) => {
    const capacity = 4;
    const bookedCount = (seed + idx * 3) % 5;
    const clampedBooked = Math.min(capacity, bookedCount);
    return {
      slotId: `${branchId}_${dateIso}_${startTime.replace(':', '')}`,
      startTime,
      endTime,
      capacity,
      bookedCount: clampedBooked,
      available: clampedBooked < capacity,
    };
  });
}
