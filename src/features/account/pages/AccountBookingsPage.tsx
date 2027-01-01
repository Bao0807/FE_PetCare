'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Download, MapPin, QrCode, RotateCcw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from '@lib/router-compat';
import { toast } from 'sonner';
import { Badge, Button, Card, EmptyState, Modal, SeoHead, Skeleton } from '@common/components';
import { BOOKING_STATUS_META, ROUTES, type BookingStatus } from '@common/constants';
import { cn, formatDateVi } from '@common/utils';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';

type BookingFilter = 'ALL' | 'UPCOMING' | 'COMPLETED' | 'CANCELLED';

interface FlattenedBooking {
  bookingId: string;
  orderCode: string;
  serviceId?: string;
  branchId?: string;
  serviceName: string;
  branchName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  petName: string;
  status: BookingStatus;
  qrToken: string;
}

export default function AccountBookingsPage() {
  const user = useAuthStore((s) => s.user);
  const [filter, setFilter] = useState<BookingFilter>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['my-orders', user?.id],
    refetchInterval: 20000,
    queryFn: () => orderService.getMyOrders(),
    enabled: Boolean(user),
  });

  const allBookings = useMemo<FlattenedBooking[]>(
    () =>
      orders.flatMap((ord) =>
        ord.bookings.map((bk) => ({
          ...bk,
          orderCode: ord.orderCode,
        }))
      ),
    [orders]
  );

  const selectedQr = allBookings.find(b => b.bookingId === selectedId && b.status === 'CONFIRMED');

  const filtered = useMemo(() => {
    if (filter === 'ALL') return allBookings;
    if (filter === 'UPCOMING') {
      return allBookings.filter(
        (b) =>
          b.status === 'PENDING_PAYMENT' ||
          b.status === 'CONFIRMED' ||
          b.status === 'CHECKED_IN' ||
          b.status === 'IN_SERVICE' || b.status === 'READY_FOR_PICKUP' || b.status === 'NO_SHOW'
      );
    }
    return allBookings.filter((b) => b.status === filter);
  }, [allBookings, filter]);

  const handleDownloadQr = (bk: FlattenedBooking) => {
    const svg = document.getElementById(`account-qr-${bk.bookingId}`);
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `petcare-qr-${bk.orderCode}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Đã tải xuống vé QR check-in!');
  };

  return (
    <div className="space-y-5">
      <SeoHead title="Lịch hẹn & Vé QR Check-in" description="Quản lý lịch hẹn Spa và vé QR PetCare." noIndex />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <h1 className="font-serif text-xl font-semibold text-ink">Lịch hẹn &amp; Vé QR</h1>
          </div>
          <Link
            to={ROUTES.BOOKING}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-1.5 font-heading text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
          >
            <CalendarCheck className="w-3.5 h-3.5" /> Đặt lịch mới
          </Link>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-t border-surface-border pt-3 pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {(
            [
              { id: 'ALL', label: 'Tất cả' },
              { id: 'UPCOMING', label: 'Sắp tới / Đang làm' },
              { id: 'COMPLETED', label: 'Hoàn thành' },
              { id: 'CANCELLED', label: 'Đã hủy' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]',
                filter === tab.id
                  ? 'border-primary bg-white text-primary ring-1 ring-primary shadow-sm'
                  : 'border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Chưa có lịch hẹn nào trong mục này"
          description="Đặt lịch Spa, cắt tỉa hoặc tiêm phòng theo khung giờ trống thực tế tại 4 chi nhánh PetCare."
          action={
            <Link
              to={ROUTES.BOOKING}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-5 py-2 font-heading text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
            >
              Đặt lịch ngay
            </Link>
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filtered.map((bk) => {
            const meta = BOOKING_STATUS_META[bk.status];
            return (
              <Card key={bk.bookingId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                    <span className="font-mono text-xs text-ink-muted">Đơn #{bk.orderCode}</span>
                  </div>
                  <h2 className="font-heading text-base font-bold text-ink">
                    {bk.serviceName} · Bé {bk.petName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-ink" /> {bk.branchName}
                    </span>
                    <span className="font-medium text-ink">
                      {formatDateVi(bk.bookingDate)} · {bk.startTime} - {bk.endTime}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                  {bk.status === 'CONFIRMED' && (
                    <Button variant="cta" size="sm" onClick={() => setSelectedId(bk.bookingId)} className="flex-1 sm:flex-initial">
                      <QrCode className="w-4 h-4" /> Vé QR Check-in
                    </Button>
                  )}
                  <Link
                    to={(() => {
                      const q = new URLSearchParams();
                      if (bk.serviceId) q.set('serviceId', bk.serviceId);
                      if (bk.branchId) q.set('branchId', bk.branchId);
                      const qs = q.toString();
                      return qs ? `${ROUTES.BOOKING}?${qs}` : ROUTES.BOOKING;
                    })()}
                    className="inline-flex min-h-9 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-full border border-surface-strong bg-white px-4 py-1.5 font-heading text-xs font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selectedQr)}
        onClose={() => setSelectedId(null)}
        title="Vé QR Check-in tại chi nhánh"
      >
        {selectedQr && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="space-y-1">
              <div className="font-heading text-base font-bold text-ink">
                {selectedQr.serviceName} (Bé {selectedQr.petName})
              </div>
              <p className="text-xs text-ink-muted">
                {selectedQr.branchName} · {formatDateVi(selectedQr.bookingDate)} ({selectedQr.startTime} - {selectedQr.endTime})
              </p>
            </div>
            <div className="rounded-2xl border border-surface-border bg-white p-4">
              <QRCodeSVG id={`account-qr-${selectedQr.bookingId}`} value={selectedQr.qrToken} size={200} />
            </div>
            <Badge variant="neutral">Mã đơn: #{selectedQr.orderCode}</Badge>
            <Button variant="secondary" size="sm" onClick={() => handleDownloadQr(selectedQr)}>
              <Download className="w-4 h-4" /> Lưu ảnh QR
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
