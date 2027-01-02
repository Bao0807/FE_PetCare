'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CheckCheck,
  ShoppingBag,
  Syringe,
  Trash2,
} from 'lucide-react';
import { useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
import { Button, SeoHead, Skeleton } from '@common/components';
import type { CustomerNotification, NotificationCategory, NotificationTone } from '@common/types';
import { cn, formatDateTimeVi } from '@common/utils';
import { notificationService } from '@services/notification.service';
import { useAuthStore } from '@stores/auth.store';
import { formatNotificationDisplay } from '../utils/notificationDisplay';

type NotificationFilter = 'ALL' | 'UNREAD' | NotificationCategory;

const FILTER_OPTIONS: Array<{ value: NotificationFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'UNREAD', label: 'Chưa đọc' },
  { value: 'BOOKING', label: 'Lịch hẹn' },
  { value: 'ORDER', label: 'Đơn hàng' },
  { value: 'VACCINE', label: 'Nhắc tiêm phòng' },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60000) return 'Vừa xong';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return formatDateTimeVi(iso);
}

function getIconBadgeClasses(tone: NotificationTone, isRead: boolean): string {
  if (isRead) {
    return 'border-surface-border bg-surface-subtle text-ink-muted';
  }
  switch (tone) {
    case 'success':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'danger':
      return 'border-red-200 bg-red-50 text-red-600';
    case 'warning':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    default:
      return 'border-sky-200 bg-sky-50 text-primary';
  }
}

function renderCategoryIcon(category: NotificationCategory) {
  if (category === 'BOOKING') return <CalendarCheck className="size-4" aria-hidden="true" />;
  if (category === 'VACCINE') return <Syringe className="size-4" aria-hidden="true" />;
  return <ShoppingBag className="size-4" aria-hidden="true" />;
}

export default function AccountNotificationsPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<NotificationFilter>('ALL');

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['my-notifications', user?.id],
    queryFn: () => notificationService.getMyNotifications(user?.id),
    enabled: Boolean(user),
    staleTime: 15_000,
    refetchInterval: 60_000,
  });

  const invalidateNotifications = () =>
    queryClient.invalidateQueries({ queryKey: ['my-notifications'] });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: invalidateNotifications,
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: async () => {
      await invalidateNotifications();
      toast.success('Đã đánh dấu tất cả thông báo là đã đọc.');
    },
  });

  const clearReadMutation = useMutation({
    mutationFn: () => notificationService.clearReadNotifications(),
    onSuccess: async () => {
      await invalidateNotifications();
      toast.info('Đã xóa các thông báo đã đọc.');
    },
  });

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );
  const readCount = notifications.length - unreadCount;

  const filtered = useMemo(() => {
    if (filter === 'ALL') return notifications;
    if (filter === 'UNREAD') return notifications.filter((n) => !n.isRead);
    return notifications.filter((n) => n.category === filter);
  }, [filter, notifications]);

  const handleOpenNotification = (item: CustomerNotification) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    if (item.actionPath) {
      navigate(item.actionPath);
    }
  };

  return (
    <div className="space-y-4">
      <SeoHead
        title="Thông báo của tôi"
        description="Theo dõi thông báo lịch hẹn Spa, hoàn thành dịch vụ và trạng thái đơn hàng Beokie PetCare."
        noIndex
      />

      <section
        aria-label="Trung tâm thông báo"
        className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm"
      >
        <header className="space-y-3.5 border-b border-surface-border bg-white px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-surface-subtle text-ink">
                <Bell className="size-4" aria-hidden="true" />
              </span>
              <h1 className="font-serif text-xl font-semibold tracking-tight text-ink">Thông báo</h1>
              {unreadCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
                  {unreadCount} chưa đọc
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unreadCount > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => markAllReadMutation.mutate()}
                  isLoading={markAllReadMutation.isPending}
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> Đánh dấu đã đọc hết
                </Button>
              )}
              {readCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => clearReadMutation.mutate()}
                  isLoading={clearReadMutation.isPending}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Xóa đã đọc
                </Button>
              )}
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-t border-surface-border pt-3 pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {FILTER_OPTIONS.map((tab) => {
              const active = filter === tab.value;
              const count =
                tab.value === 'ALL'
                  ? notifications.length
                  : tab.value === 'UNREAD'
                    ? unreadCount
                    : notifications.filter((n) => n.category === tab.value).length;

              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setFilter(tab.value)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]',
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-surface-border bg-white text-ink-body hover:border-surface-strong hover:text-ink'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'text-[11px] tabular-nums',
                      active ? 'text-primary/80' : 'text-ink-muted'
                    )}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {isLoading ? (
          <div className="space-y-3 p-4 sm:p-6">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 grid size-11 place-items-center rounded-full border border-surface-border bg-surface-subtle text-ink-muted">
              <Bell className="size-5" aria-hidden="true" />
            </div>
            <p className="font-heading text-sm font-semibold text-ink">
              {filter === 'UNREAD' ? 'Bạn đã đọc hết thông báo' : 'Chưa có thông báo nào'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted leading-relaxed">
              Các cập nhật về lịch hẹn Spa, trạng thái đơn hàng và nhắc tiêm phòng sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <>
            <ul className="max-h-[min(34rem,66dvh)] overflow-y-auto divide-y divide-surface-border petcare-scrollbar">
              {filtered.map((item) => {
                const display = formatNotificationDisplay(item);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className={cn(
                        'group flex w-full items-start gap-3.5 px-4 py-4 sm:px-6 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                        item.isRead
                          ? 'bg-white hover:bg-surface-subtle/75'
                          : 'bg-primary/[0.03] hover:bg-primary/[0.06]'
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border',
                          getIconBadgeClasses(display.tone, item.isRead)
                        )}
                      >
                        {renderCategoryIcon(item.category)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            {!item.isRead && (
                              <span
                                className="size-2 shrink-0 rounded-full bg-primary"
                                aria-label="Chưa đọc"
                              />
                            )}
                            <h2
                              className={cn(
                                'font-heading text-sm sm:text-[15px] leading-snug',
                                item.isRead ? 'font-medium text-ink-body' : 'font-semibold text-ink'
                              )}
                            >
                              {display.title}
                            </h2>
                          </div>
                          <span className="shrink-0 whitespace-nowrap text-xs text-ink-muted tabular-nums">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>

                        {display.description && (
                          <p className="mt-1 text-xs sm:text-[13px] text-ink-muted leading-relaxed">
                            {display.description}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded-md bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                              {display.categoryLabel}
                            </span>
                            {display.showOrderTag && display.orderCode && (
                              <span className="font-mono text-[11px] text-ink-muted">
                                #{display.orderCode}
                              </span>
                            )}
                          </div>
                          {item.actionPath && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-85 transition-opacity group-hover:opacity-100">
                              Xem chi tiết
                              <ArrowRight
                                className="size-3.5 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            <footer className="flex items-center justify-between border-t border-surface-border bg-surface-subtle/40 px-4 py-2.5 text-[11px] text-ink-muted sm:px-6">
              <span className="tabular-nums">Hiển thị {filtered.length} thông báo</span>
              {filtered.length > 4 && <span>Cuộn xuống để xem các thông báo cũ hơn</span>}
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
