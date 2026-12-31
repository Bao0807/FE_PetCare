export const ROUTES = {
  HOME: '/',
  PRODUCTS: '/san-pham',
  PRODUCT_DETAIL: '/san-pham/:slug',
  SERVICES: '/dich-vu',
  SERVICE_DETAIL: '/dich-vu/:slug',
  JOURNAL: '/tap-chi',
  BOOKING: '/dat-lich',
  BRANCHES: '/chi-nhanh',
  BRANCH_DETAIL: '/chi-nhanh/:slug',
  CART: '/gio-hang',
  CHECKOUT: '/thanh-toan',
  VNPAY_RETURN: '/payment/vnpay-return',
  LOGIN: '/dang-nhap',
  REGISTER: '/dang-ky',
  ACCOUNT: '/tai-khoan',
  ACCOUNT_NOTIFICATIONS: '/tai-khoan/thong-bao',
  ACCOUNT_MESSAGES: '/tai-khoan/tin-nhan',
  ACCOUNT_PETS: '/tai-khoan/thu-cung',
  ACCOUNT_ORDERS: '/tai-khoan/don-hang',
  ACCOUNT_BOOKINGS: '/tai-khoan/lich-hen',
  AFFILIATE: '/tai-khoan/affiliate',
  CAMPAIGN_COMBO: '/chien-dich/combo-spa-tiet-kiem',
  STAFF_ORDERS: '/staff/don-hang',
  STAFF_CHECKIN: '/staff/check-in',
  STAFF_MESSAGES: '/staff/tin-nhan',
  ADMIN_DASHBOARD: '/admin',
  ADMIN_ORDERS: '/admin/orders',
  ADMIN_MESSAGES: '/admin/tin-nhan',
  ADMIN_PRODUCTS: '/admin/products',
  ADMIN_SERVICES: '/admin/services',
  ADMIN_USERS: '/admin/users',
  ADMIN_PROMOTIONS: '/admin/khuyen-mai',
  ADMIN_VOUCHERS: '/admin/vouchers',
  ADMIN_MARKETING: '/admin/marketing',
  ADMIN_AUDIT_LOGS: '/admin/audit-logs',
} as const;

export const routeHelpers = {
  productDetail: (slug: string) => `/san-pham/${slug}`,
  serviceDetail: (slug: string) => `/dich-vu/${slug}`,
  branchDetail: (slug: string) => `/chi-nhanh/${slug}`,
  bookingWithBranch: (branchId: string, serviceId?: string) => {
    const params = new URLSearchParams({ branchId });
    if (serviceId) params.set('serviceId', serviceId);
    return `${ROUTES.BOOKING}?${params.toString()}`;
  },
};
