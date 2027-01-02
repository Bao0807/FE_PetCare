'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CalendarClock, ChevronRight, Download, Eye, MapPin, PawPrint, QrCode, RotateCcw, ShoppingBag } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from '@lib/router-compat';
import { toast } from 'sonner';
import { Badge, Button, Modal, SeoHead, Skeleton } from '@common/components';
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

const BOOKING_FILTERS: Array<{ id: BookingFilter; label: string }> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'UPCOMING', label: 'Sắp tới / Đang làm' },
  { id: 'COMPLETED', label: 'Hoàn thành' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

function matchesBookingFilter(bk: FlattenedBooking, tab: BookingFilter): boolean {
  if (tab === 'ALL') return true;
  if (tab === 'UPCOMING') {
    return (
      bk.status === 'PENDING_PAYMENT' ||
      bk.status === 'CONFIRMED' ||
      bk.status === 'CHECKED_IN' ||
      bk.status === 'IN_SERVICE' ||
      bk.status === 'READY_FOR_PICKUP' ||
      bk.status === 'NO_SHOW'
    );
  }
  return bk.status === tab;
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

  const selectedBooking = allBookings.find((b) => b.bookingId === selectedId) ?? null;

  const filtered = useMemo(
    () => allBookings.filter((b) => matchesBookingFilter(b, filter)),
    [allBookings, filter]
  );

  const handleDownloadQr = (bk: FlattenedBooking) => {
    const svg = document.getElementById(`account-qr-${bk.bookingId}`);
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `beokie-qr-${bk.orderCode}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Đã tải xuống vé QR check-in!');
  };

  const rebookUrl = (bk: FlattenedBooking) => {
    const q = new URLSearchParams();
    if (bk.serviceId) q.set('serviceId', bk.serviceId);
    if (bk.branchId) q.set('branchId', bk.branchId);
    const qs = q.toString();
    return qs ? `${ROUTES.BOOKING}?${qs}` : ROUTES.BOOKING;
  };

  return (
    <div className="space-y-4">
      <SeoHead
        title="Lịch hẹn & Vé QR Check-in"
        description="Quản lý lịch hẹn Spa và vé QR Beokie PetCare."
        noIndex
      />

      <section
        aria-label="Danh sách lịch hẹn và vé QR"
        className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm"
      >
        <header className="space-y-3.5 border-b border-surface-border bg-white px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-surface-subtle text-ink">
                <CalendarCheck className="size-4" aria-hidden="true" />
              </span>
              <h1 className="font-serif text-xl font-semibold tracking-tight text-ink">
                Lịch hẹn &amp; Vé QR
              </h1>
              {!isLoading && (
                <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted tabular-nums">
                  {allBookings.length} lịch
                </span>
              )}
            </div>

            <Link
              to={ROUTES.BOOKING}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-1.5 font-heading text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
            >
              <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" /> Đặt lịch mới
            </Link>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-t border-surface-border pt-3 pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {BOOKING_FILTERS.map((tab) => {
              const active = filter === tab.id;
              const count = allBookings.filter((b) => matchesBookingFilter(b, tab.id)).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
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
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 grid size-11 place-items-center rounded-full border border-surface-border bg-surface-subtle text-ink-muted">
              <CalendarCheck className="size-5" aria-hidden="true" />
            </div>
            <p className="font-heading text-sm font-semibold text-ink">
              Chưa có lịch hẹn nào trong mục này
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted leading-relaxed">
              Đặt lịch Spa, cắt tỉa hoặc tiêm phòng theo khung giờ trống thực tế tại 4 chi nhánh Beokie PetCare.
            </p>
            <Link
              to={ROUTES.BOOKING}
              className="mt-4 inline-flex min-h-9 items-center justify-center rounded-full bg-primary px-5 py-1.5 font-heading text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
            >
              Đặt lịch ngay
            </Link>
          </div>
        ) : (
          <>
            <ul className="max-h-[min(34rem,66dvh)] overflow-y-auto divide-y divide-surface-border petcare-scrollbar">
              {filtered.map((bk) => {
                const meta = BOOKING_STATUS_META[bk.status];
                const isConfirmed = bk.status === 'CONFIRMED';

                return (
                  <li
                    key={bk.bookingId}
                    className="flex flex-col gap-3 bg-white px-4 py-4 transition-colors hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(bk.bookingId)}
                      className="group min-w-0 flex-1 space-y-1.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        <span className="font-mono text-xs font-semibold text-ink-muted">
                          #{bk.orderCode}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-body">
                          <PawPrint className="size-3 text-primary" aria-hidden="true" />
                          Bé {bk.petName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="truncate font-heading text-sm sm:text-[15px] font-semibold text-ink group-hover:text-primary transition-colors">
                          {bk.serviceName}
                        </h2>
                        <ChevronRight
                          className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                          {bk.branchName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-ink tabular-nums">
                          <CalendarClock className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                          {formatDateVi(bk.bookingDate)} · {bk.startTime} - {bk.endTime}
                        </span>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isConfirmed ? (
                        <Button variant="cta" size="sm" onClick={() => setSelectedId(bk.bookingId)}>
                          <QrCode className="w-3.5 h-3.5" aria-hidden="true" /> Vé QR Check-in
                        </Button>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => setSelectedId(bk.bookingId)}>
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Chi tiết
                        </Button>
                      )}
                      <Link
                        to={rebookUrl(bk)}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-surface-strong bg-white px-3.5 font-heading text-xs font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Đặt lại
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="flex items-center justify-between border-t border-surface-border bg-surface-subtle/40 px-4 py-2.5 text-[11px] text-ink-muted sm:px-6">
              <span className="tabular-nums">Hiển thị {filtered.length} lịch hẹn</span>
              {filtered.length > 4 && <span>Cuộn xuống để xem thêm</span>}
            </footer>
          </>
        )}
      </section>

      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedId(null)}
        title={
          selectedBooking?.status === 'CONFIRMED'
            ? 'Vé QR Check-in tại chi nhánh'
            : 'Chi tiết lịch hẹn dịch vụ'
        }
      >
        {selectedBooking && (
          <div className="space-y-4">
            <div className="rounded-xl border border-surface-border bg-surface-subtle/60 p-4 space-y-2 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={BOOKING_STATUS_META[selectedBooking.status].variant}>
                  {BOOKING_STATUS_META[selectedBooking.status].label}
                </Badge>
                <span className="font-mono text-xs font-semibold text-ink">
                  Đơn #{selectedBooking.orderCode}
                </span>
              </div>
              <div className="font-heading text-base font-bold text-ink">
                {selectedBooking.serviceName} · Bé {selectedBooking.petName}
              </div>
              <div className="space-y-1 text-xs text-ink-muted">
                <div className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{selectedBooking.branchName}</span>
                </div>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {formatDateVi(selectedBooking.bookingDate)} · {selectedBooking.startTime} -{' '}
                    {selectedBooking.endTime}
                  </span>
                </div>
              </div>
            </div>

            {selectedBooking.status === 'CONFIRMED' && (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="rounded-2xl border border-surface-border bg-white p-4">
                  <QRCodeSVG
                    id={`account-qr-${selectedBooking.bookingId}`}
                    value={selectedBooking.qrToken}
                    size={192}
                  />
                </div>
                <Button variant="secondary" size="sm" onClick={() => handleDownloadQr(selectedBooking)}>
                  <Download className="w-4 h-4" aria-hidden="true" /> Lưu ảnh vé QR
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
              <Link
                to={`${ROUTES.ACCOUNT_ORDERS}?q=${encodeURIComponent(selectedBooking.orderCode)}`}
                onClick={() => setSelectedId(null)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-surface-border bg-white px-3.5 text-xs font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
              >
                <ShoppingBag className="size-3.5" aria-hidden="true" /> Xem đơn #{selectedBooking.orderCode}
              </Link>
              <div className="flex items-center gap-2">
                <Link
                  to={rebookUrl(selectedBooking)}
                  onClick={() => setSelectedId(null)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" /> Đặt lại lịch này
                </Link>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
