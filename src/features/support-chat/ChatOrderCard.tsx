import { ExternalLink, ShoppingBag } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { ORDER_STATUS_META, ROUTES, deliveryLabels } from '@common/constants';
import type { FulfillmentStatus } from '@common/types';
import { cn, formatCurrency, formatDateTimeVi, resolveImageUrl } from '@common/utils';
import type { ChatAttachedOrder } from './supportChatApi';

interface ChatOrderCardProps {
  order: ChatAttachedOrder;
  viewerRole: string;
}

const BADGE_TONE: Record<'neutral' | 'primary' | 'success' | 'warning' | 'danger', string> = {
  neutral: 'bg-zinc-100 text-zinc-700',
  primary: 'bg-blue-50 text-blue-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-red-50 text-red-700',
};

function resolveOrderStatusLabel(order: ChatAttachedOrder): {
  label: string;
  tone: keyof typeof BADGE_TONE;
} {
  if (order.refundStatus === 'REFUNDED' || order.paymentStatus === 'REFUNDED') {
    return { label: 'Đã hoàn tiền', tone: 'neutral' };
  }
  if (order.refundStatus === 'PENDING' || order.paymentStatus === 'REFUND_PENDING') {
    return { label: 'Chờ xác nhận hoàn tiền', tone: 'warning' };
  }
  const meta = ORDER_STATUS_META[order.status] ?? { label: order.status, variant: 'neutral' as const };
  if ((order.status === 'PROCESSING' || order.status === 'PAID') && order.fulfillmentStatus) {
    const fLabel = deliveryLabels[order.fulfillmentStatus as FulfillmentStatus];
    if (fLabel && order.fulfillmentStatus !== 'PENDING') {
      return {
        label: fLabel,
        tone: order.fulfillmentStatus === 'DELIVERED' ? 'success' : order.fulfillmentStatus === 'DELIVERY_FAILED' ? 'danger' : 'primary',
      };
    }
  }
  return { label: meta.label, tone: meta.variant };
}

export function ChatOrderCard({ order, viewerRole }: ChatOrderCardProps) {
  const statusInfo = resolveOrderStatusLabel(order);
  const encodedCode = encodeURIComponent(order.orderCode);
  const encodedId = encodeURIComponent(order.orderId);
  const orderHref =
    viewerRole === 'ADMIN'
      ? `${ROUTES.ADMIN_ORDERS}?q=${encodedCode}&open=${encodedId}`
      : viewerRole === 'STAFF'
        ? `${ROUTES.STAFF_ORDERS}?q=${encodedCode}&open=${encodedId}`
        : `${ROUTES.ACCOUNT_ORDERS}?q=${encodedCode}`;

  return (
    <Link
      to={orderHref}
      className="group block w-full min-w-[210px] rounded-xl border border-zinc-200 bg-white p-2.5 text-left text-ink shadow-sm transition-colors hover:border-primary/60"
    >
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-1.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary">
          <ShoppingBag className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono">#{order.orderCode}</span>
        </span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
            BADGE_TONE[statusInfo.tone]
          )}
        >
          {statusInfo.label}
        </span>
      </div>

      <div className="mt-2 flex items-start gap-2.5">
        {order.thumbnailUrl ? (
          <img
            src={resolveImageUrl(order.thumbnailUrl)}
            alt={order.summaryText}
            loading="lazy"
            className="size-11 shrink-0 rounded-lg border border-zinc-200 object-cover bg-surface-subtle"
          />
        ) : (
          <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-surface-subtle text-ink-muted">
            <ShoppingBag className="size-4" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="line-clamp-2 text-xs font-medium text-ink leading-snug">
            {order.summaryText}
          </p>
          <p className="text-[11px] text-ink-muted">{formatDateTimeVi(order.createdAt)}</p>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-zinc-100 pt-1.5">
        <span className="text-xs font-bold text-ink">{formatCurrency(order.totalAmount)}</span>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary group-hover:underline">
          Xem đơn <ExternalLink className="size-3" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
