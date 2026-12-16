export type NotificationCategory = 'BOOKING' | 'ORDER' | 'VACCINE';

export type NotificationTone = 'info' | 'success' | 'warning' | 'danger';

export interface CustomerNotification {
  id: string;
  category: NotificationCategory;
  tone: NotificationTone;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  actionPath?: string;
  orderCode?: string;
  bookingId?: string;
  dedupeKey?: string;
}

export interface CreateNotificationInput {
  userId?: string;
  category: NotificationCategory;
  tone: NotificationTone;
  title: string;
  message: string;
  actionPath?: string;
  orderCode?: string;
  bookingId?: string;
  dedupeKey?: string;
  createdAt?: string;
  isRead?: boolean;
}
