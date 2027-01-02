'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, Clock, LoaderCircle, ShoppingBag, X } from 'lucide-react';
import { ORDER_STATUS_META, deliveryLabels } from '@common/constants';
import type { FulfillmentStatus } from '@common/types';
import { cn, formatCurrency, formatDateTimeVi, resolveImageUrl } from '@common/utils';
import { getRecentCustomerOrders, type ChatAttachedOrder } from './supportChatApi';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

interface RecentOrderPickerProps {
  open: boolean;
  accountId: string;
  selectedOrderId?: string | null;
  onSelect: (order: ChatAttachedOrder) => void;
  onClose: () => void;
}

export function RecentOrderPicker({
  open,
  accountId,
  selectedOrderId,
  onSelect,
  onClose,
}: RecentOrderPickerProps) {
  const recentOrders = useQuery({
    queryKey: ['support-chat', accountId, 'recent-orders'],
    queryFn: ({ signal }) => getRecentCustomerOrders(signal),
    enabled: open,
    staleTime: 30_000,
  });

  if (!open) return null;

  const eligibleOrders = (recentOrders.data ?? []).filter((ord) => {
    const ts = Date.parse(ord.createdAt);
    return Number.isNaN(ts) || Date.now() - ts <= SEVEN_DAYS_MS;
  });

  return (
    <div className="mb-2.5 overflow-hidden rounded-2xl border border-surface-border bg-white shadow-md">
      <div className="flex items-center justify-between gap-2 border-b border-surface-border bg-surface-subtle/80 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <ShoppingBag className="size-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>Chọn đơn hàng để gửi kèm</span>
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
            <Clock className="size-3 shrink-0" aria-hidden="true" />
            Chỉ hỗ trợ đơn hàng đã mua trong vòng 7 ngày gần nhất
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng danh sách đơn hàng"
          className="grid size-7 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-zinc-200/70 hover:text-ink cursor-pointer"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-56 overflow-y-auto overscroll-contain p-2">
        {recentOrders.isPending ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-ink-muted">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Đang tải đơn hàng 7 ngày gần nhất…
          </div>
        ) : recentOrders.isError ? (
          <div className="py-5 text-center text-xs text-red-700 space-y-2">
            <p>Không tải được danh sách đơn hàng gần đây.</p>
            <button
              type="button"
              onClick={() => void recentOrders.refetch()}
              className="rounded-lg border border-surface-border bg-white px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-subtle cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : eligibleOrders.length === 0 ? (
          <div className="py-6 px-3 text-center text-xs text-ink-muted">
            Bạn chưa có đơn hàng nào mua trong 7 ngày gần nhất để đính kèm.
          </div>
        ) : (
          <ul className="space-y-1.5">
            {eligibleOrders.map((order) => {
              const selected = selectedOrderId === order.orderId;
              const statusMeta = ORDER_STATUS_META[order.status] ?? {
                label: order.status,
                variant: 'neutral' as const,
              };
              const displayStatusLabel =
                order.refundStatus === 'REFUNDED' || order.paymentStatus === 'REFUNDED'
                  ? 'Đã hoàn tiền'
                  : order.refundStatus === 'PENDING' || order.paymentStatus === 'REFUND_PENDING'
                    ? 'Chờ xác nhận hoàn tiền'
                    : (order.status === 'PROCESSING' || order.status === 'PAID') &&
                        order.fulfillmentStatus &&
                        order.fulfillmentStatus !== 'PENDING'
                      ? (deliveryLabels[order.fulfillmentStatus as FulfillmentStatus] ?? statusMeta.label)
                      : statusMeta.label;
              return (
                <li key={order.orderId}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(order);
                      onClose();
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-colors cursor-pointer',
                      selected
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-surface-border bg-white hover:border-primary/50 hover:bg-surface-subtle/60'
                    )}
                  >
                    {order.thumbnailUrl ? (
                      <img
                        src={resolveImageUrl(order.thumbnailUrl)}
                        alt={order.summaryText}
                        loading="lazy"
                        className="size-10 shrink-0 rounded-lg border border-zinc-200 object-cover bg-surface-subtle"
                      />
                    ) : (
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-surface-subtle text-ink-muted">
                        <ShoppingBag className="size-4" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-ink">
                          #{order.orderCode}
                        </span>
                        <span className="text-xs font-bold text-primary shrink-0">
                          {formatCurrency(order.totalAmount)}
                        </span>
                      </div>
                      <p className="truncate text-xs text-ink-body">{order.summaryText}</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                        <span className="truncate">{displayStatusLabel}</span>
                        <span className="shrink-0">{formatDateTimeVi(order.createdAt)}</span>
                      </div>
                    </div>
                    {selected && (
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-white">
                        <Check className="size-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
