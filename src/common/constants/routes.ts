export const ROUTES = {
  HOME: '/',
  PRODUCTS: '/san-pham',
  PRODUCT_DETAIL: '/san-pham/:slug',
  SERVICES: '/dich-vu',
  SERVICE_DETAIL: '/dich-vu/:slug',
  BOOKING: '/dat-lich',
  BRANCHES: '/chi-nhanh',
  BRANCH_DETAIL: '/chi-nhanh/:slug',
  CART: '/gio-hang',
  CHECKOUT: '/thanh-toan',
  VNPAY_RETURN: '/payment/vnpay-return',
  LOGIN: '/dang-nhap',
  REGISTER: '/dang-ky',
  ACCOUNT_ORDERS: '/tai-khoan/don-hang',
  AFFILIATE: '/affiliate',
  CAMPAIGN_COMBO: '/chien-dich/combo-spa-tiet-kiem',
  STAFF_CHECKIN: '/staff/check-in',
  ADMIN_DASHBOARD: '/admin',
  ADMIN_ORDERS: '/admin/orders',
  ADMIN_PRODUCTS: '/admin/products',
  ADMIN_SERVICES: '/admin/services',
  ADMIN_VOUCHERS: '/admin/vouchers',
  ADMIN_MARKETING: '/admin/marketing',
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
