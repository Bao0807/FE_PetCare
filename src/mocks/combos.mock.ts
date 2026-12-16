import type { ComboPackage } from '@common/types';

export const MOCK_COMBOS: ComboPackage[] = [
  {
    id: 'combo_spa_poodle',
    slug: 'combo-spa-7-buoc-hat-royal-canin-poodle',
    name: 'Combo Spa 7 Bước + Hạt Royal Canin Poodle 1.5kg',
    tagline: 'Tắm thơm mượt tại chi nhánh & mang hạt dinh dưỡng về ngay (Freeship)',
    serviceId: 'srv_spa_basic',
    productId: 'prod_01',
    comboPrice: 499000,
    originalTotal: 585000,
    badgeText: 'Bán chạy',
    badgeVariant: 'warning',
    imageUrl: '/images/shop-combo.webp',
  },
  {
    id: 'combo_cat_indoor',
    slug: 'combo-spa-meo-go-roi-hat-royal-canin-indoor',
    name: 'Combo Spa Gỡ rối Mèo + Hạt Royal Canin Indoor 2kg',
    tagline: 'Giảm 80% lông rụng và chăm sóc tiêu hóa tối ưu cho mèo sống căn hộ',
    serviceId: 'srv_cat_groom',
    productId: 'prod_02',
    comboPrice: 619000,
    originalTotal: 725000,
    imageUrl: '/images/prod-cat-carrier.webp',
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
    badgeVariant: 'primary',
    imageUrl: '/images/srv-puppy-care.webp',
  },
  {
    id: 'combo_groom_herbal',
    slug: 'combo-cat-tia-han-quoc-sua-tam-sos',
    name: 'Combo Cắt tỉa Hàn Quốc + Sữa tắm Thảo dược SOS',
    tagline: 'Tạo kiểu chuẩn salon & duy trì bộ lông thơm mềm suốt tháng tại nhà',
    serviceId: 'srv_groom_style',
    productId: 'prod_03',
    comboPrice: 449000,
    originalTotal: 525000,
    imageUrl: '/images/srv-grooming-korean.webp',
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
