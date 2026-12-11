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
} as const;
