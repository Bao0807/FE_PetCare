import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Download, Eye, Search, ShoppingBag } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, Input, Modal, SeoHead, Skeleton } from '@common/components';
import {
  ALLOWED_BOOKING_TRANSITIONS,
  ALLOWED_ORDER_TRANSITIONS,
  BOOKING_STATUS_META,
  ORDER_STATUS_META,
  type BookingStatus,
  type OrderStatus,
} from '@common/constants';
import type { AdminOrderRecord } from '@common/types';
import { cn, formatCurrency, formatDateTimeVi, formatDateVi } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { downloadCsv } from '../utils/csvExport';

const ORDER_STATUSES: Array<OrderStatus | 'ALL'> = [
  'ALL',
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
];

const PAGE_SIZE = 12;

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialStatusParam = searchParams.get('status') as OrderStatus | 'ALL' | null;
  const initialBranchParam = searchParams.get('branchId');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>(
    initialStatusParam && ORDER_STATUSES.includes(initialStatusParam) ? initialStatusParam : 'ALL'
  );
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'VNPAY' | 'PAY_AT_STORE'>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>(initialBranchParam || 'ALL');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const paramSt = searchParams.get('status') as OrderStatus | 'ALL' | null;
    setStatusFilter(paramSt && ORDER_STATUSES.includes(paramSt) ? paramSt : 'ALL');
    const paramBr = searchParams.get('branchId');
    setBranchFilter(paramBr || 'ALL');
    setPage(1);
  }, [searchParams]);

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
  });

  const { data: allOrders = [], isLoading } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => adminService.getOrders(),
  });

  const invalidateOrders = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['time-slots'] }),
      queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
    ]);
  };

  const orderStatusMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) =>
      adminService.updateOrderStatus(orderId, status),
    onSuccess: async (updated) => {
      await invalidateOrders();
      toast.success(
        `Đã cập nhật đơn #${updated.orderCode} sang "${ORDER_STATUS_META[updated.status].label}"`
      );
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại'),
  });

  const bookingStatusMutation = useMutation({
    mutationFn: ({
      orderId,
      bookingId,
      status,
    }: {
      orderId: string;
      bookingId: string;
      status: BookingStatus;
    }) => adminService.updateBookingStatus(orderId, bookingId, status),
    onSuccess: async (_updated, vars) => {
      await invalidateOrders();
      toast.success(`Đã chuyển trạng thái lịch hẹn sang "${BOOKING_STATUS_META[vars.status].label}"`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại'),
  });

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: allOrders.length };
    for (const s of ORDER_STATUSES) {
      if (s !== 'ALL') counts[s] = 0;
    }
    for (const ord of allOrders) {
      counts[ord.status] = (counts[ord.status] ?? 0) + 1;
    }
    return counts;
  }, [allOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (paymentFilter !== 'ALL' && (o.paymentMethod ?? 'VNPAY') !== paymentFilter) return false;
      if (branchFilter !== 'ALL' && o.branchId !== branchFilter) return false;
      if (
        q &&
        !(
          o.orderCode.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [allOrders, branchFilter, paymentFilter, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageOrders = filteredOrders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selectedOrder: AdminOrderRecord | null =
    allOrders.find((o) => o.orderId === selectedOrderId) ?? null;

  const handleExportOrdersCsv = () => {
    downloadCsv(
      `petcare-don-hang-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Mã đơn',
        'Thời gian',
        'Khách hàng',
        'Số điện thoại',
        'Địa chỉ giao hàng',
        'Chi nhánh',
        'Nguồn UTM',
        'Thanh toán',
        'Trạng thái',
        'Tạm tính (VNĐ)',
        'Giảm giá (VNĐ)',
        'Tổng thanh toán (VNĐ)',
      ],
      filteredOrders.map((o) => [
        `#${o.orderCode}`,
        formatDateTimeVi(o.createdAt),
        o.customerName,
        o.customerPhone,
        o.shippingAddress ?? (o.deliveryMethod === 'PICKUP_AT_BRANCH' ? 'Nhận tại chi nhánh' : ''),
        o.branchName ?? '',
        o.utmSource ?? 'direct',
        o.paymentMethod === 'PAY_AT_STORE' ? 'Tại quầy/COD' : 'VNPay',
        ORDER_STATUS_META[o.status].label,
        o.subtotal,
        o.discountAmount,
        o.totalAmount,
      ])
    );
    toast.success(`Đã xuất ${filteredOrders.length} đơn hàng ra file CSV!`);
  };

  return (
    <div className="space-y-5">
      <SeoHead title="Quản lý Đơn hàng & Lịch hẹn — PetCare Admin" description="Quản lý đơn hàng PetCare." noIndex />

      {/* Status Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {ORDER_STATUSES.map((st) => {
          const active = statusFilter === st;
          const label = st === 'ALL' ? 'Tất cả đơn' : ORDER_STATUS_META[st].label;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]',
                active
                  ? 'border-primary bg-white text-primary ring-1 ring-primary shadow-sm'
                  : 'border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary'
              )}
            >
              <span>{label}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[11px]',
                  active ? 'bg-surface-subtle text-primary' : 'bg-surface-subtle text-ink-muted'
                )}
              >
                {statusCounts[st] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card className="grid gap-3 md:grid-cols-12 items-center">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 w-4 h-4 text-zinc-400" />
          <Input
            id="admin-orders-search"
            name="search"
            aria-label="Tìm đơn hàng theo mã, tên, SĐT"
            placeholder="Tìm mã đơn (#PC...), tên khách, số điện thoại..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-10"
          />
        </div>
        <select
          id="admin-orders-branch"
          name="branchId"
          aria-label="Lọc theo chi nhánh"
          value={branchFilter}
          onChange={(e) => {
            setBranchFilter(e.target.value);
            setPage(1);
          }}
          className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none md:col-span-3"
        >
          <option value="ALL">Tất cả chi nhánh</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          id="admin-orders-payment"
          name="paymentMethod"
          aria-label="Lọc theo phương thức thanh toán"
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value as 'ALL' | 'VNPAY' | 'PAY_AT_STORE');
            setPage(1);
          }}
          className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none md:col-span-3"
        >
          <option value="ALL">Mọi thanh toán</option>
          <option value="VNPAY">VNPay Online</option>
          <option value="PAY_AT_STORE">Tại quầy / COD</option>
        </select>
        <Button
          variant="secondary"
          onClick={handleExportOrdersCsv}
          disabled={filteredOrders.length === 0}
          className="md:col-span-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4" /> Xuất CSV
        </Button>
      </Card>

      {/* Orders Table */}
      <Card padded={false} className="overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : pageOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            Không có đơn hàng nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-surface-border bg-surface-subtle text-xs text-ink-muted">
                <tr>
                  <th className="py-3 pl-5 pr-3">Mã đơn &amp; Thời gian</th>
                  <th className="py-3 px-3">Khách hàng</th>
                  <th className="py-3 px-3">Nội dung</th>
                  <th className="py-3 px-3">Kênh / TT</th>
                  <th className="py-3 px-3 text-right">Tổng tiền</th>
                  <th className="py-3 px-3">Trạng thái đơn</th>
                  <th className="py-3 pl-3 pr-5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {pageOrders.map((ord) => {
                  const meta = ORDER_STATUS_META[ord.status];
                  const isCrossSell = ord.bookings.length > 0 && ord.productItems.length > 0;
                  return (
                    <tr key={ord.orderId} className="hover:bg-surface-subtle/60 transition-colors">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-ink">#{ord.orderCode}</div>
                        <div className="text-[11px] text-ink-muted">{formatDateTimeVi(ord.createdAt)}</div>
                      </td>
                      <td className="py-3 px-3 min-w-[150px] whitespace-nowrap">
                        <div className="font-semibold text-ink">{ord.customerName}</div>
                        <div className="text-[11px] text-ink-muted">{ord.customerPhone}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.bookings.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-ink">
                              <CalendarCheck className="w-3.5 h-3.5 text-ink-muted" /> {ord.bookings.length} lịch
                            </span>
                          )}
                          {ord.productItems.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-ink">
                              <ShoppingBag className="w-3.5 h-3.5 text-ink-muted" /> {ord.productItems.length} SP
                            </span>
                          )}
                          {isCrossSell && (
                            <span className="inline-flex items-center rounded-md border border-emerald-700/40 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Cross-sell
                            </span>
                          )}
                        </div>
                        {ord.branchName && (
                          <div className="truncate max-w-[200px] text-[11px] text-ink-muted mt-0.5">
                            {ord.branchName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-ink">{ord.utmSource ?? 'direct'}</div>
                        <div className="text-[11px] text-ink-muted">
                          {ord.paymentMethod === 'PAY_AT_STORE' ? 'Tại quầy / COD' : 'VNPay'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-heading font-bold text-ink">{formatCurrency(ord.totalAmount)}</div>
                        {ord.discountAmount > 0 && (
                          <div className="text-[11px] font-medium text-emerald-700">
                            -{formatCurrency(ord.discountAmount)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                          <select
                            aria-label={`Đổi trạng thái đơn ${ord.orderCode}`}
                            value={ord.status}
                            disabled={
                              orderStatusMutation.isPending ||
                              ALLOWED_ORDER_TRANSITIONS[ord.status].length === 0
                            }
                            onChange={(e) =>
                              orderStatusMutation.mutate({
                                orderId: ord.orderId,
                                status: e.target.value as OrderStatus,
                              })
                            }
                            className="h-8 rounded-lg border border-surface-strong bg-white px-2 text-xs font-medium text-ink focus:border-ink focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {[ord.status, ...ALLOWED_ORDER_TRANSITIONS[ord.status]].map((s) => (
                              <option key={s} value={s}>
                                {ORDER_STATUS_META[s].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedOrderId(ord.orderId)}
                        >
                          <Eye className="w-3.5 h-3.5" /> Xem
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-surface-border px-5 py-3 text-xs">
            <span className="text-ink-muted">
              Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredOrders.length)} /{' '}
              <strong className="text-ink">{filteredOrders.length}</strong> đơn hàng
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
                Trước
              </Button>
              <span className="font-semibold text-ink">
                Trang {safePage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Order & Booking Detail Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrderId(null)}
        title={selectedOrder ? `Chi tiết đơn hàng #${selectedOrder.orderCode}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-surface-border bg-surface-subtle p-3.5 text-xs">
              <div className="space-y-1">
                <div className="text-ink-muted">Khách hàng</div>
                <div className="font-semibold text-ink">{selectedOrder.customerName}</div>
                <div className="text-ink-muted">
                  {selectedOrder.customerPhone} · {selectedOrder.customerEmail}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-ink-muted">Giao nhận &amp; Nguồn</div>
                <div className="font-semibold text-ink">
                  {selectedOrder.deliveryMethod === 'PICKUP_AT_BRANCH'
                    ? 'Nhận tại chi nhánh'
                    : 'Giao hàng tận nơi'}{' '}
                  · {selectedOrder.paymentMethod === 'PAY_AT_STORE' ? 'Tại quầy/COD' : 'VNPay'}
                </div>
                <div className="text-ink-muted">
                  UTM: <strong className="text-ink">{selectedOrder.utmSource ?? 'direct'}</strong>
                  {selectedOrder.refCode ? ` · Affiliate: ${selectedOrder.refCode}` : ''}
                  {selectedOrder.voucherCode ? ` · Mã: ${selectedOrder.voucherCode}` : ''}
                </div>
                {selectedOrder.shippingAddress && (
                  <div className="text-ink-muted">
                    Địa chỉ giao: <strong className="text-ink">{selectedOrder.shippingAddress}</strong>
                  </div>
                )}
              </div>
            </div>

            {selectedOrder.bookings.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Lịch hẹn trong đơn ({selectedOrder.bookings.length})
                </div>
                {selectedOrder.bookings.map((bk) => (
                  <div
                    key={bk.bookingId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-surface-border p-3"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="font-semibold text-ink">
                        {bk.serviceName} (Bé {bk.petName})
                      </div>
                      <div className="text-ink-muted">
                        {bk.branchName} · {formatDateVi(bk.bookingDate)} ({bk.startTime} - {bk.endTime})
                      </div>
                      <div className="font-mono text-[11px] text-ink-muted">QR: {bk.qrToken}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={BOOKING_STATUS_META[bk.status].variant}>
                        {BOOKING_STATUS_META[bk.status].label}
                      </Badge>
                      <select
                        aria-label={`Đổi trạng thái lịch hẹn ${bk.bookingId}`}
                        value={bk.status}
                        disabled={
                          bookingStatusMutation.isPending ||
                          ALLOWED_BOOKING_TRANSITIONS[bk.status].length === 0
                        }
                        onChange={(e) =>
                          bookingStatusMutation.mutate({
                            orderId: selectedOrder.orderId,
                            bookingId: bk.bookingId,
                            status: e.target.value as BookingStatus,
                          })
                        }
                        className="h-8 rounded-lg border border-surface-strong bg-white px-2 text-xs font-medium text-ink focus:border-ink focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {[bk.status, ...ALLOWED_BOOKING_TRANSITIONS[bk.status]].map((st) => (
                          <option key={st} value={st}>
                            {BOOKING_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedOrder.productItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Sản phẩm mua kèm ({selectedOrder.productItems.length})
                </div>
                <div className="divide-y divide-surface-border rounded-xl border border-surface-border">
                  {selectedOrder.productItems.map((it, idx) => (
                    <div key={`${it.productId}-${idx}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                      <span className="text-ink">
                        {it.name} <strong className="text-ink-muted">×{it.quantity}</strong>
                      </span>
                      <span className="font-semibold text-ink whitespace-nowrap">
                        {formatCurrency(it.unitPrice * it.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1 border-t border-surface-border pt-3 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Tạm tính</span>
                <span>{formatCurrency(selectedOrder.subtotal)}</span>
              </div>
              {selectedOrder.discountAmount > 0 && (
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Giảm giá (Cross-sell / Voucher)</span>
                  <span>-{formatCurrency(selectedOrder.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <span>Phí vận chuyển</span>
                <span>
                  {selectedOrder.shippingFee === 0 ? 'Miễn phí' : formatCurrency(selectedOrder.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-bold text-ink">
                <span>Tổng thanh toán</span>
                <span>{formatCurrency(selectedOrder.totalAmount)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
