export const EVENT_NAMES = {
  PAGE_VIEW: 'page_view',
  PRODUCT_VIEW: 'product_view',
  SERVICE_VIEW: 'service_view',
  BRANCH_LOCATE: 'branch_locate',
  SELECT_TIMESLOT: 'select_timeslot',
  CLICK_CROSS_SELL: 'click_cross_sell',
  ADD_TO_CART: 'add_to_cart',
  APPLY_VOUCHER: 'apply_voucher',
  BEGIN_CHECKOUT: 'begin_checkout',
  PURCHASE: 'purchase',
  AFFILIATE_CLICK: 'affiliate_click',
} as const;

export type EventName = (typeof EVENT_NAMES)[keyof typeof EVENT_NAMES];

export const UTM_SOURCES = [
  'direct',
  'google_seo',
  'facebook',
  'tiktok',
  'email',
  'affiliate',
] as const;

export type UtmSource = (typeof UTM_SOURCES)[number] | string;
