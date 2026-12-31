export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    ME: '/auth/me',
    CHANGE_PASSWORD: '/auth/password',
  },
  PETS: {
    LIST: '/pets',
    BY_ID: (id: string) => `/pets/${id}`,
  },
  NOTIFICATIONS: {
    LIST: '/notifications',
    MARK_READ: (id: string) => `/notifications/${id}/read`,
    MARK_ALL_READ: '/notifications/read-all',
    CLEAR_READ: '/notifications/read',
  },
  CATALOG: {
    PRODUCTS: '/products',
    PRODUCT_BY_SLUG: (slug: string) => `/products/${slug}`,
    SERVICES: '/services',
    SERVICE_BY_SLUG: (slug: string) => `/services/${slug}`,
    COMBOS: '/combos',
    REVIEWS: '/reviews',
    MY_REVIEWS: '/reviews/me',
    REVIEW_BY_ID: (id: string) => `/reviews/${id}`,
  },
  NEWSLETTER: {
    SUBSCRIBE: '/newsletter/subscribe',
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
    CANCEL: (orderId: string) => `/orders/${orderId}/cancel`,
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
  MEDIA: {
    CONFIG: '/media/config',
    PRESIGN: '/media/presign',
  },
  ADMIN: {
    OVERVIEW: '/admin/analytics/overview',
    REVENUE_TARGET: '/admin/analytics/revenue-target',
    ORDERS: '/admin/orders',
    ORDER_STATUS: (orderId: string) => `/admin/orders/${orderId}/status`,
    BOOKING_STATUS: (bookingId: string) => `/admin/bookings/${bookingId}/status`,
    PRODUCTS: '/admin/products',
    PRODUCT_BY_ID: (id: string) => `/admin/products/${id}`,
    SERVICES: '/admin/services',
    SERVICE_BY_ID: (id: string) => `/admin/services/${id}`,
    USERS: '/admin/users',
    USER_BY_ID: (id: string) => `/admin/users/${id}`,
    VOUCHERS: '/admin/vouchers',
    VOUCHER_BY_CODE: (code: string) => `/admin/vouchers/${code}`,
    EVENTS: '/admin/events',
    AUDIT_LOGS: '/admin/audit-logs',
    MEDIA_PRESIGN: '/admin/media/presign',
    MEDIA_CONFIG: '/admin/media/config',
  },
} as const;
