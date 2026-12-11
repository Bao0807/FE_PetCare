import type { ComboPackage } from '@common/types';

export const MOCK_COMBOS: ComboPackage[] = [
  {
    id: 'combo_spa_poodle',
    slug: 'combo-spa-7-buoc-hat-royal-canin-poodle',
    name: 'Combo Spa 7 Bước + Hạt Royal Canin Poodle 1.5kg',
    tagline: 'Tắm thơm mượt tại chi nhánh & mang hạt dinh dưỡng về ngay (Freeship)',
    serviceId: 'srv_spa_basic',
    productId: 'prod_01',
    comboPrice: 515000,
    originalTotal: 585000,
    badgeText: 'Tiết kiệm 70.000₫',
    imageUrl: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=640&q=75',
  },
  {
    id: 'combo_cat_indoor',
    slug: 'combo-spa-meo-go-roi-hat-royal-canin-indoor',
    name: 'Combo Spa Gỡ rối Mèo + Hạt Royal Canin Indoor 2kg',
    tagline: 'Giảm 80% lông rụng và chăm sóc tiêu hóa tối ưu cho mèo sống căn hộ',
    serviceId: 'srv_cat_groom',
    productId: 'prod_02',
    comboPrice: 649000,
    originalTotal: 725000,
    badgeText: 'Best Seller Mèo',
    imageUrl: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=640&q=75',
  },
  {
    id: 'combo_vaccine_boost',
    slug: 'combo-tiem-phong-7-benh-gel-virbac-tang-de-khang',
    name: 'Combo Tiêm phòng 7 Bệnh + Gel Virbac Tăng đề kháng',
    tagline: 'An tâm tiêm chủng kèm gel phục hồi thể lực theo chỉ định bác sĩ thú y',
    serviceId: 'srv_vaccine_dog',
    productId: 'prod_06',
    comboPrice: 435000,
    originalTotal: 485000,
    badgeText: 'Bác sĩ khuyên dùng',
    imageUrl: 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=640&q=75',
  },
  {
    id: 'combo_groom_herbal',
    slug: 'combo-cat-tia-han-quoc-sua-tam-sos',
    name: 'Combo Cắt tỉa Hàn Quốc + Sữa tắm Thảo dược SOS',
    tagline: 'Tạo kiểu chuẩn salon & duy trì bộ lông thơm mềm suốt tháng tại nhà',
    serviceId: 'srv_groom_style',
    productId: 'prod_03',
    comboPrice: 475000,
    originalTotal: 525000,
    badgeText: 'Tiết kiệm 50.000₫',
    imageUrl: 'https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=640&q=75',
  },
];

export interface MockVoucherRule {
  code: string;
  description: string;
  minSubtotal: number;
  discountPercent?: number;
  maxDiscount?: number;
  flatDiscount?: number;
}

export const MOCK_VOUCHERS: MockVoucherRule[] = [
  {
    code: 'PETCARE15',
    description: 'Giảm 15% (tối đa 100.000₫) cho đơn từ 300.000₫',
    minSubtotal: 300000,
    discountPercent: 15,
    maxDiscount: 100000,
  },
  {
    code: 'COMBO50K',
    description: 'Giảm trực tiếp 50.000₫ cho đơn từ 450.000₫',
    minSubtotal: 450000,
    flatDiscount: 50000,
  },
  {
    code: 'NEWPET30K',
    description: 'Giảm 30.000₫ cho khách hàng mới đơn từ 200.000₫',
    minSubtotal: 200000,
    flatDiscount: 30000,
  },
];
