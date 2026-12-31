import type { ComboPackage } from '@common/types';

export type Combo = ComboPackage & { active: boolean };
export type Campaign = {
  id: string;
  productId: string;
  name: string;
  salePrice: number;
  quota: number;
  sold: number;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
};

export function campaignStatus(sale: Campaign, now: number, stock?: number) {
  if (Date.parse(sale.endsAt) <= now) return 'Đã kết thúc';
  if (!sale.enabled) return 'Tạm dừng';
  if (Date.parse(sale.startsAt) > now) return 'Sắp diễn ra';
  if (sale.sold >= sale.quota) return 'Hết suất';
  if (stock === 0) return 'Hết hàng';
  return 'Đang diễn ra';
}

// datetime-local has no offset. Always display and submit the shop's ICT time.
export function shopTime(date: string | number) {
  return new Date(new Date(date).getTime() + 7 * 3600000).toISOString().slice(0, 16);
}

export function shopDateLabel(date: string) {
  const [day, time] = shopTime(date).split('T');
  return day.split('-').reverse().join('/') + ' · ' + time;
}
