import type { HTMLAttributes, ReactNode } from 'react';
import {
  BadgeCheck,
  Ban,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Package,
  QrCode,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  BOOKING_STATUS_META,
  ORDER_STATUS_META,
  type BookingStatus,
  type OrderStatus,
} from '@common/constants';
import { cn } from '@common/utils';

export type StatusTone =
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'indigo'
  | 'violet'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'slate';

const TONE_CLASSES: Record<StatusTone, { text: string; dot: string }> = {
  emerald: { text: 'text-emerald-700', dot: 'bg-emerald-600' },
  teal: { text: 'text-teal-700', dot: 'bg-teal-600' },
  sky: { text: 'text-sky-700', dot: 'bg-sky-600' },
  indigo: { text: 'text-indigo-700', dot: 'bg-indigo-600' },
  violet: { text: 'text-violet-700', dot: 'bg-violet-600' },
  amber: { text: 'text-amber-700', dot: 'bg-amber-600' },
  orange: { text: 'text-orange-700', dot: 'bg-orange-600' },
  rose: { text: 'text-rose-700', dot: 'bg-rose-600' },
  slate: { text: 'text-slate-600', dot: 'bg-slate-400' },
};

export const ORDER_STATUS_TONES: Record<OrderStatus, StatusTone> = {
  PENDING_PAYMENT: 'amber',
  PAID: 'teal',
  PROCESSING: 'sky',
  COMPLETED: 'emerald',
  CANCELLED: 'slate',
  FAILED: 'rose',
};

export const BOOKING_STATUS_TONES: Record<BookingStatus, StatusTone> = {
  PENDING_PAYMENT: 'amber',
  CONFIRMED: 'indigo',
  CHECKED_IN: 'violet',
  IN_SERVICE: 'sky',
  READY_FOR_PICKUP: 'amber',
  NO_SHOW: 'rose',
  COMPLETED: 'emerald',
  CANCELLED: 'slate',
};

export const UTM_CHANNEL_COLORS: Record<string, { hex: string; tone: StatusTone }> = {
  facebook: { hex: '#2563EB', tone: 'indigo' },
  google_seo: { hex: '#059669', tone: 'emerald' },
  tiktok: { hex: '#E11D48', tone: 'rose' },
  affiliate: { hex: '#7C3AED', tone: 'violet' },
  email: { hex: '#D97706', tone: 'amber' },
  direct: { hex: '#64748B', tone: 'slate' },
};

interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone;
  withDot?: boolean;
  icon?: ReactNode;
}

export function StatusBadge({
  tone = 'slate',
  withDot = false,
  icon,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
        styles.text,
        className
      )}
      {...props}
    >
      {icon}
      {!icon && withDot && (
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', styles.dot)} aria-hidden="true" />
      )}
      <span>{children}</span>
    </span>
  );
}

function getOrderStatusIcon(status: OrderStatus): ReactNode {
  switch (status) {
    case 'PENDING_PAYMENT':
      return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'PAID':
      return <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'PROCESSING':
      return <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'COMPLETED':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'CANCELLED':
      return <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'FAILED':
      return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

function getBookingStatusIcon(status: BookingStatus): ReactNode {
  switch (status) {
    case 'PENDING_PAYMENT':
      return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'CONFIRMED':
      return <CalendarCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'CHECKED_IN':
      return <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'IN_SERVICE':
      return <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'COMPLETED':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'CANCELLED':
      return <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <StatusBadge tone={ORDER_STATUS_TONES[status]} icon={getOrderStatusIcon(status)}>
      {ORDER_STATUS_META[status].label}
    </StatusBadge>
  );
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <StatusBadge tone={BOOKING_STATUS_TONES[status]} icon={getBookingStatusIcon(status)}>
      {BOOKING_STATUS_META[status].label}
    </StatusBadge>
  );
}
