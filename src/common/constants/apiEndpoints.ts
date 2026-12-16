export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    ME: '/auth/me',
  },
  CATALOG: {
    PRODUCTS: '/products',
    PRODUCT_BY_SLUG: (slug: string) => `/products/${slug}`,
    SERVICES: '/services',
    SERVICE_BY_SLUG: (slug: string) => `/services/${slug}`,
    COMBOS: '/combos',
  },
  BRANCHES: {
    LIST: '/branches',
    BY_SLUG: (slug: string) => `/branches/${slug}`,
    SLOTS: (branchId: string) => `/branches/${branchId}/slots`,
  },
  ORDERS: {
    VOUCHERS: '/vouchers',
    VALIDATE_VOUCHER: '/vouchers/validate',
    CHECKOUT: '/orders/checkout',
    MY_ORDERS: '/orders/me',
    INVOICE_PDF: (orderId: string) => `/orders/${orderId}/invoice.pdf`,
  },
  PAYMENTS: {
    VNPAY_RETURN: '/payments/vnpay/return',
  },
  BOOKINGS: {
    CHECK_IN: '/bookings/check-in',
  },
  AFFILIATE: {
    SUMMARY: '/affiliate/summary',
  },
  EVENTS: {
    BATCH: '/events/batch',
  },
  ADMIN: {
    OVERVIEW: '/admin/analytics/overview',
    ORDERS: '/admin/orders',
    ORDER_STATUS: (orderId: string) => `/admin/orders/${orderId}/status`,
    BOOKING_STATUS: (bookingId: string) => `/admin/bookings/${bookingId}/status`,
    PRODUCTS: '/admin/products',
    PRODUCT_BY_ID: (id: string) => `/admin/products/${id}`,
    SERVICES: '/admin/services',
    SERVICE_BY_ID: (id: string) => `/admin/services/${id}`,
    VOUCHERS: '/admin/vouchers',
    VOUCHER_BY_CODE: (code: string) => `/admin/vouchers/${code}`,
  },
} as const;
