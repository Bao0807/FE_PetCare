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
import { Badge, Button, Card, EmptyState, SeoHead, Skeleton } from '@common/components';
import type { CustomerNotification, NotificationCategory } from '@common/types';
import { cn, formatDateTimeVi } from '@common/utils';
import { notificationService } from '@services/notification.service';
import { useAuthStore } from '@stores/auth.store';

type NotificationFilter = 'ALL' | 'UNREAD' | NotificationCategory;

const FILTER_OPTIONS: Array<{ value: NotificationFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'UNREAD', label: 'Chưa đọc' },
  { value: 'BOOKING', label: 'Lịch hẹn' },
  { value: 'ORDER', label: 'Đơn hàng' },
  { value: 'VACCINE', label: 'Nhắc tiêm phòng' },
];

const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  BOOKING: 'Lịch hẹn Spa',
  ORDER: 'Đơn hàng',
  VACCINE: 'Sức khỏe thú cưng',
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60000) return 'Vừa xong';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return formatDateTimeVi(iso);
}

function getIconColorClass(item: CustomerNotification): string {
  if (item.tone === 'success') return 'text-emerald-700';
  if (item.tone === 'danger') return 'text-red-600';
  if (item.tone === 'warning') return 'text-amber-700';
  return 'text-ink';
}

function renderCategoryIcon(category: NotificationCategory) {
  if (category === 'BOOKING') return <CalendarCheck className="w-5 h-5" aria-hidden="true" />;
  if (category === 'VACCINE') return <Syringe className="w-5 h-5" aria-hidden="true" />;
  return <ShoppingBag className="w-5 h-5" aria-hidden="true" />;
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
    <div className="space-y-5">
      <SeoHead
        title="Thông báo của tôi"
        description="Theo dõi thông báo lịch hẹn Spa, hoàn thành dịch vụ và trạng thái đơn hàng PetCare."
        noIndex
      />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <h1 className="font-serif text-xl font-semibold text-ink">Thông báo</h1>
            {unreadCount > 0 && <Badge variant="primary">{unreadCount} mới</Badge>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => markAllReadMutation.mutate()}
                isLoading={markAllReadMutation.isPending}
              >
                <CheckCheck className="w-3.5 h-3.5" /> Đánh dấu đã đọc hết
              </Button>
            )}
            {readCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => clearReadMutation.mutate()}
                isLoading={clearReadMutation.isPending}
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa đã đọc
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
                    ? 'border-primary bg-white text-primary ring-1 ring-primary shadow-sm'
                    : 'border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary'
                )}
              >
                <span>{tab.label}</span>
                <span className={cn('text-[11px]', active ? 'text-primary/80' : 'text-ink-muted')}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={filter === 'UNREAD' ? 'Bạn đã đọc hết thông báo' : 'Chưa có thông báo nào'}
          description="Các cập nhật mới về lịch hẹn Spa, hoàn tất dịch vụ và trạng thái đơn hàng sẽ hiển thị ngay tại đây."
          icon={<Bell className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpenNotification(item)}
              className={cn(
                'group flex w-full items-start gap-3.5 rounded-2xl border bg-white p-4 sm:p-5 text-left transition-colors cursor-pointer',
                item.isRead
                  ? 'border-surface-border hover:border-surface-strong'
                  : 'border-ink hover:border-primary'
              )}
            >
              <span className={cn('mt-0.5 shrink-0', getIconColorClass(item))}>
                {renderCategoryIcon(item.category)}
              </span>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {!item.isRead && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-primary"
                        aria-label="Chưa đọc"
                      />
                    )}
                    <h2
                      className={cn(
                        'font-heading text-sm sm:text-base leading-snug',
                        item.isRead ? 'font-semibold text-ink-body' : 'font-bold text-ink'
                      )}
                    >
                      {item.title}
                    </h2>
                  </div>
                  <span className="text-xs text-ink-muted shrink-0">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{item.message}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {CATEGORY_LABEL[item.category]}
                    {item.orderCode ? ` · #${item.orderCode}` : ''}
                  </span>
                  {item.actionPath && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                      Xem chi tiết <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
