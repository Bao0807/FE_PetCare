'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@lib/router-compat';
import { Button } from '@common/components';
import { ROUTES, canCancelOrder, paid } from '@common/constants';
import type { AdminOrderRecord } from '@common/types';
import { formatCurrency, formatDateTimeVi } from '@common/utils';
import { apiRequest } from '@lib/apiClient';
import { branchService } from '@services/branch.service';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui';
import { toVnClockParts } from '../utils/timeAnalytics';

export type Command = { action: string; bookingId?: string; slotId?: string; reason?: string };
type Booking = AdminOrderRecord['bookings'][number];
type Controls = { pending: boolean; run: (action: string, bookingId?: string) => void };

export function VisitActions({ booking, pending, run, collected }: Controls & { booking: Booking; collected: boolean }) {
  const id = booking.bookingId;
  const now = toVnClockParts(new Date().toISOString());
  const ended = now.dateTimeKey >= booking.bookingDate + 'T' + booking.endTime + ':00';
  switch (booking.status) {
    case 'CONFIRMED':
    case 'NO_SHOW':
      return (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {booking.status === 'CONFIRMED' && booking.bookingDate === now.dateStr && (
            <Link to={ROUTES.STAFF_CHECKIN} className="font-semibold text-primary hover:underline">Quét QR check-in</Link>
          )}
          <Button variant="secondary" size="sm" disabled={pending} onClick={() => run('RESCHEDULE', id)}>Đổi lịch</Button>
          {booking.status === 'CONFIRMED' && ended && (
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => run('NO_SHOW', id)}>Khách vắng hẹn</Button>
          )}
        </div>
      );
    case 'CHECKED_IN':
      return <Button variant="secondary" size="sm" disabled={pending} onClick={() => run('IN_SERVICE', id)}>Bắt đầu dịch vụ</Button>;
    case 'IN_SERVICE':
      return <Button variant="secondary" size="sm" disabled={pending} onClick={() => run('READY_FOR_PICKUP', id)}>Hoàn thành dịch vụ</Button>;
    case 'READY_FOR_PICKUP':
      return <Button variant="secondary" size="sm" disabled={pending || !collected} onClick={() => run('COMPLETED', id)}>Bàn giao thú cưng</Button>;
    default:
      return null;
  }
}

export function ExceptionActions({ order, run, pending }: Controls & { order: AdminOrderRecord }) {
  if (order.refundStatus === 'PENDING') {
    return <Button size="sm" variant="secondary" disabled={pending} onClick={() => run('REFUNDED')}>Xác nhận đã hoàn tiền</Button>;
  }
  if (order.refundStatus || ['CANCELLED', 'FAILED'].includes(order.status)) return null;
  const canReverse = order.bookings.every(b => ['CONFIRMED', 'NO_SHOW', 'PENDING_PAYMENT', 'CANCELLED'].includes(b.status));
  const state = order.fulfillmentStatus;
  if (state === 'SHIPPING') {
    return <Button size="sm" variant="ghost" disabled={pending} onClick={() => run('DELIVERY_FAILED')}>Báo giao thất bại</Button>;
  }
  if (!canReverse) return null;
  if (state === 'DELIVERY_FAILED' || state === 'DELIVERED') {
    return <Button size="sm" variant="ghost" disabled={pending} onClick={() => run('RETURN_RECEIVED')}>Nhận lại toàn bộ hàng</Button>;
  }
  if (canCancelOrder(order) || paid(order)) {
    return (
      <Button size="sm" variant="ghost" className="text-red-700" disabled={pending}
        onClick={() => run(paid(order) ? 'CANCEL_REFUND' : 'CANCELLED')}>
        {paid(order) ? 'Hủy đơn và lập yêu cầu hoàn tiền' : 'Hủy đơn'}
      </Button>
    );
  }
  return null;
}

const prompts: Record<string, { title: string; button: string; field?: string }> = {
  PAID: { title: 'Xác nhận thu đủ tiền tại quầy', button: 'Đã nhận đủ tiền' },
  DELIVER_AND_COLLECT: { title: 'Khách đã nhận hàng và trả đủ tiền COD?', button: 'Xác nhận đã thu tiền' },
  DELIVERED: { title: 'Khách đã nhận đủ hàng?', button: 'Đã giao hàng' },
  COMPLETED: { title: 'Đã bàn giao thú cưng cho khách?', button: 'Xác nhận bàn giao' },
  CANCELLED: { title: 'Hủy toàn bộ đơn', button: 'Hủy đơn', field: 'Lý do hủy' },
  CANCEL_REFUND: { title: 'Hủy đơn và chuyển sang chờ hoàn tiền', button: 'Hủy và lập yêu cầu', field: 'Lý do hủy' },
  RETURN_RECEIVED: { title: 'Đã nhận đủ hàng để nhập lại kho?', button: 'Nhập lại kho và hủy đơn', field: 'Lý do hoàn hàng' },
  REFUNDED: { title: 'Xác nhận khoản đã hoàn cho khách', button: 'Ghi nhận đã hoàn tiền', field: 'Mã giao dịch hoặc số phiếu hoàn tiền' },
  DELIVERY_FAILED: { title: 'Giao hàng thất bại', button: 'Ghi nhận', field: 'Lý do giao thất bại' },
  RESCHEDULE: { title: 'Đổi lịch tại chi nhánh', button: 'Lưu lịch mới' },
  NO_SHOW: { title: 'Khách vắng hẹn và chưa check-in?', button: 'Ghi nhận vắng' },
};

export function needsConfirmation(action: string) {
  return Object.prototype.hasOwnProperty.call(prompts, action);
}

interface ConfirmProps {
  command: Command;
  order: AdminOrderRecord;
  pending: boolean;
  close: () => void;
  submit: (value: Command) => void;
}

export function OrderConfirmation({ command, order, pending, close, submit }: ConfirmProps) {
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const [slotId, setSlotId] = useState('');
  const visit = order.bookings.find(b => b.bookingId === command.bookingId);
  const changing = command.action === 'RESCHEDULE';
  const { title, button, field } = prompts[command.action];
  const slots = useQuery({
    queryKey: ['time-slots', visit?.branchId, visit?.serviceId, date],
    queryFn: () => branchService.getTimeSlots(visit!.branchId!, visit!.serviceId!, date),
    enabled: Boolean(changing && date && visit?.serviceId && visit?.branchId),
  });
  const options = slots.data?.filter(s => s.available && !(visit?.bookingDate === date && visit.startTime === s.startTime)) ?? [];
  const dateBound = (days: number) => toVnClockParts(new Date(Date.now() + days * 86400000).toISOString()).dateStr;
  const danger = ['CANCELLED', 'CANCEL_REFUND', 'RETURN_RECEIVED'].includes(command.action);
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) close(); }}>
      <DialogContent className="max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            #{order.orderCode} · {visit ? visit.petName + ' · ' + visit.branchName : formatCurrency(order.totalAmount)}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4 p-5" onSubmit={event => {
          event.preventDefault();
          submit({ ...command, reason: reason.trim() || undefined, slotId: slotId || undefined });
        }}>
          {field && (
            <label className="block text-sm font-medium">{field}
              <input required maxLength={200} value={reason} onChange={e => setReason(e.target.value)}
                className="mt-2 block w-full rounded-lg border border-surface-strong p-2" />
            </label>
          )}
          {changing && (
            <>
              <label className="block text-sm font-medium">Ngày hẹn mới
                <input type="date" required min={dateBound(0)} max={dateBound(30)} value={date}
                  onChange={e => { setDate(e.target.value); setSlotId(''); }}
                  className="mt-2 block w-full rounded-lg border border-surface-strong p-2" />
              </label>
              {date && (
                <label className="block text-sm font-medium">Giờ còn trống
                  <select required className="mt-2 block w-full rounded-lg border border-surface-strong p-2"
                    value={slotId} onChange={e => setSlotId(e.target.value)}>
                    <option value="">{slots.isLoading ? 'Đang tải…' : slots.isError ? 'Không tải được lịch' : options.length ? 'Chọn khung giờ' : 'Hết chỗ, chọn ngày khác'}</option>
                    {options.map(s => <option key={s.slotId} value={s.slotId}>{s.startTime} – {s.endTime}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={close} disabled={pending}>Quay lại</Button>
            <Button type="submit" size="sm" variant={danger ? 'danger' : 'cta'}
              disabled={pending || (!!field && !reason.trim()) || (changing && !options.some(s => s.slotId === slotId))}>
              {button}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Entry = { actorName: string; description: string; createdAt: string };

export function OrderHistory({ order }: { order: AdminOrderRecord }) {
  const [open, setOpen] = useState(false);
  const history = useQuery({
    queryKey: ['order-history', order.orderId],
    queryFn: () => apiRequest<Entry[]>('/operations/orders/' + order.orderId + '/history'),
    enabled: open,
    refetchInterval: open ? 12000 : false,
  });
  return (
    <details className="border-t border-surface-border pt-3 text-sm" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Lịch sử xử lý</summary>
      {history.isLoading && <p>Đang tải…</p>}
      {history.isError && <p role="alert">Không tải được lịch sử.</p>}
      <ol className="mt-2 space-y-3">
        {history.data?.map((item, index) => (
          <li key={index} className="break-words">
            {item.description}
            <p className="text-xs text-ink-muted">{item.actorName} · {formatDateTimeVi(item.createdAt)}</p>
          </li>
        ))}
        {history.data?.length === 0 && <li>Tạo đơn · {formatDateTimeVi(order.createdAt)}</li>}
      </ol>
    </details>
  );
}
