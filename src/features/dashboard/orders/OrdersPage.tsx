import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  ShoppingBag,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import {
  ALLOWED_BOOKING_TRANSITIONS,
  ALLOWED_ORDER_TRANSITIONS,
  BOOKING_STATUS_META,
  ORDER_STATUS_META,
  type BookingStatus,
  type OrderStatus,
} from '@common/constants';
import type { AdminOrderFilter, AdminOrderRecord } from '@common/types';
import { formatCurrency, formatDateTimeVi, formatDateVi } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import {
  BookingStatusBadge,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  QuickFilterCards,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TableSkeleton,
  type DashboardColumnDef,
  type QuickFilterCardItem,
} from '../components/ui';
import { exportCsvFile } from '../utils/csvExport';

const VALID_ORDER_STATUSES: Array<OrderStatus | 'ALL'> = [
  'ALL',
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
];

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialStatus = searchParams.get('status') as OrderStatus | null;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>(
    initialStatus && VALID_ORDER_STATUSES.includes(initialStatus) ? initialStatus : 'ALL'
  );
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'VNPAY' | 'PAY_AT_STORE'>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const paramStatus = searchParams.get('status') as OrderStatus | null;
    if (paramStatus && VALID_ORDER_STATUSES.includes(paramStatus) && paramStatus !== statusFilter) {
      setStatusFilter(paramStatus);
    }
  }, [searchParams, statusFilter]);

  const filter: AdminOrderFilter = {
    search: search.trim() || undefined,
    status: statusFilter,
    paymentMethod: paymentFilter,
    branchId: branchFilter,
  };

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    staleTime: 5 * 60_000,
  });

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', filter],
    queryFn: () => adminService.getOrders(filter),
  });

  const allOrdersQuery = useQuery({
    queryKey: ['admin-orders', {}],
    queryFn: () => adminService.getOrders({}),
    staleTime: 60_000,
  });

  const orderStatusMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) =>
      adminService.updateOrderStatus(orderId, status),
    onSuccess: (updated) => {
      toast.success(`Đã cập nhật đơn #${updated.orderCode}`);
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn.');
    },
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
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái lịch hẹn.');
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['slots'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái lịch hẹn.');
    },
  });

  const orders = ordersQuery.data ?? [];
  const allOrders = allOrdersQuery.data ?? orders;

  const orderCounts = useMemo(
    () => ({
      all: allOrders.length,
      pending: allOrders.filter((o) => o.status === 'PENDING_PAYMENT').length,
      processing: allOrders.filter((o) => o.status === 'PROCESSING').length,
      completed: allOrders.filter((o) => o.status === 'COMPLETED').length,
    }),
    [allOrders]
  );

  const quickFilterItems: QuickFilterCardItem<OrderStatus | 'ALL'>[] = [
    { key: 'ALL', label: 'Tất cả đơn', count: orderCounts.all, icon: ShoppingBag },
    {
      key: 'PENDING_PAYMENT',
      label: 'Chờ thanh toán',
      count: orderCounts.pending,
      icon: Clock,
      iconClassName: 'text-amber-600',
    },
    {
      key: 'PROCESSING',
      label: 'Đang chuẩn bị',
      count: orderCounts.processing,
      icon: Package,
      iconClassName: 'text-sky-600',
    },
    {
      key: 'COMPLETED',
      label: 'Hoàn tất',
      count: orderCounts.completed,
      icon: CheckCircle2,
      iconClassName: 'text-emerald-700',
    },
  ];

  const selectedOrder = useMemo(
    () => orders.find((o) => o.orderId === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const handleStatusFilterChange = (val: OrderStatus | 'ALL') => {
    setStatusFilter(val);
    const next = new URLSearchParams(searchParams);
    if (val === 'ALL') {
      next.delete('status');
    } else {
      next.set('status', val);
    }
    setSearchParams(next, { replace: true });
  };

  const handleExportCsv = () => {
    exportCsvFile(
      `petcare-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Mã đơn',
        'Thời gian tạo',
        'Khách hàng',
        'Số điện thoại',
        'Email',
        'Chi nhánh',
        'Thanh toán',
        'Nguồn UTM',
        'Tổng tiền',
        'Trạng thái',
      ],
      orders.map((o) => [
        o.orderCode,
        formatDateTimeVi(o.createdAt),
        o.customerName,
        o.customerPhone,
        o.customerEmail,
        o.branchName ?? '',
        o.paymentMethod === 'PAY_AT_STORE' ? 'Tại quầy' : 'VNPay',
        o.utmSource ?? 'direct',
        o.totalAmount,
        ORDER_STATUS_META[o.status].label,
      ])
    );
    toast.success(`Đã xuất ${orders.length} đơn hàng ra CSV.`);
  };

  const columns: DashboardColumnDef<AdminOrderRecord>[] = [
    {
      accessorKey: 'orderCode',
      header: 'Mã đơn',
      meta: { className: 'w-[12%]' },
      cell: ({ row }) => {
        const utm = row.original.utmSource;
        return (
          <div className="space-y-0.5">
            <p className="font-mono text-xs font-semibold text-ink whitespace-nowrap">
              #{row.original.orderCode}
            </p>
            {utm && <p className="text-[11px] text-ink-muted">{utm}</p>}
          </div>
        );
      },
    },
    {
      accessorKey: 'customerName',
      header: 'Khách hàng',
      meta: { className: 'w-[19%]' },
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium leading-snug text-ink">{row.original.customerName}</p>
          <p className="text-xs text-ink-muted tabular-nums">{row.original.customerPhone}</p>
        </div>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Thời gian',
      meta: { className: 'w-[15%]' },
      cell: ({ row }) => (
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">
          {formatDateTimeVi(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: 'itemsSummary',
      header: 'Nội dung',
      enableSorting: false,
      meta: { className: 'w-[13%]' },
      cell: ({ row }) => {
        const prodCount = row.original.productItems.reduce((s, p) => s + p.quantity, 0);
        const bookCount = row.original.bookings.length;
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-body whitespace-nowrap">
            {prodCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <Package className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                {prodCount} SP
              </span>
            )}
            {bookCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                {bookCount} lịch
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      meta: { className: 'w-[18%]' },
      cell: ({ row }) => <OrderStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'totalAmount',
      header: 'Tổng tiền',
      meta: { align: 'right', className: 'w-[13%]' },
      cell: ({ row }) => (
        <span className="font-semibold text-ink tabular-nums whitespace-nowrap">
          {formatCurrency(row.original.totalAmount)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'center', className: 'w-[10%]' },
      cell: ({ row }) => (
        <button
          type="button"
          title="Xem chi tiết đơn hàng"
          aria-label={`Xem chi tiết đơn #${row.original.orderCode}`}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOrderId(row.original.orderId);
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <QuickFilterCards
        items={quickFilterItems}
        activeKey={statusFilter}
        onSelect={handleStatusFilterChange}
        ariaLabel="Lọc nhanh trạng thái đơn hàng"
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã đơn, tên, SĐT..."
              aria-label="Tìm kiếm đơn hàng"
              className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(v) => handleStatusFilterChange(v as OrderStatus | 'ALL')}
          >
            <SelectTrigger aria-label="Lọc theo trạng thái đơn hàng">
              <SelectValue placeholder="Trạng thái đơn" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                <SelectItem key={st} value={st}>
                  {ORDER_STATUS_META[st].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={paymentFilter}
            onValueChange={(v) => setPaymentFilter(v as 'ALL' | 'VNPAY' | 'PAY_AT_STORE')}
          >
            <SelectTrigger aria-label="Lọc theo phương thức thanh toán">
              <SelectValue placeholder="Thanh toán" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi hình thức thanh toán</SelectItem>
              <SelectItem value="VNPAY">VNPay Online</SelectItem>
              <SelectItem value="PAY_AT_STORE">Thanh toán tại quầy</SelectItem>
            </SelectContent>
          </Select>

          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger aria-label="Lọc theo chi nhánh">
              <SelectValue placeholder="Tất cả chi nhánh" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả chi nhánh</SelectItem>
              {(branchesQuery.data ?? []).map((br) => (
                <SelectItem key={br.id} value={br.id}>
                  {br.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportCsv}
          disabled={orders.length === 0}
          className="h-9 min-h-9 shrink-0 rounded-lg px-3.5 text-xs"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Xuất CSV ({orders.length})
        </Button>
      </div>

      {/* Table Content */}
      {ordersQuery.isError ? (
        <ErrorState
          title="Không thể tải danh sách đơn hàng"
          message={
            ordersQuery.error instanceof Error
              ? ordersQuery.error.message
              : 'Lỗi kết nối máy chủ.'
          }
          onRetry={() => void ordersQuery.refetch()}
        />
      ) : ordersQuery.isLoading ? (
        <TableSkeleton rows={8} />
      ) : (
        <DataTable
          data={orders}
          columns={columns}
          caption="Danh sách đơn hàng và lịch hẹn PetCare"
          tableClassName="min-w-[1000px]"
          getRowId={(r) => r.orderId}
          onRowClick={(row) => setSelectedOrderId(row.orderId)}
          emptyState={
            <EmptyState
              title="Không tìm thấy đơn hàng"
              description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
            />
          }
        />
      )}

      {/* Order Inspector Drawer */}
      <Dialog
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
      >
        <DialogContent variant="sheet-right">
          {selectedOrder && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2.5 pr-8">
                  <DialogTitle className="font-mono">Đơn #{selectedOrder.orderCode}</DialogTitle>
                  <OrderStatusBadge status={selectedOrder.status} />
                </div>
                <DialogDescription>
                  Tạo lúc {formatDateTimeVi(selectedOrder.createdAt)} ·{' '}
                  {selectedOrder.paymentMethod === 'PAY_AT_STORE'
                    ? 'Thanh toán tại quầy'
                    : 'Thanh toán VNPay'}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                {/* Order Status Transitions */}
                {ALLOWED_ORDER_TRANSITIONS[selectedOrder.status].length > 0 && (
                  <div className="rounded-xl border border-surface-border bg-surface-subtle/60 p-4 space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Chuyển trạng thái đơn hàng
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ALLOWED_ORDER_TRANSITIONS[selectedOrder.status].map((nextStatus) => (
                        <Button
                          key={nextStatus}
                          variant={nextStatus === 'CANCELLED' || nextStatus === 'FAILED' ? 'danger' : 'secondary'}
                          size="sm"
                          disabled={orderStatusMutation.isPending}
                          onClick={() =>
                            orderStatusMutation.mutate({
                              orderId: selectedOrder.orderId,
                              status: nextStatus,
                            })
                          }
                          className="h-8 min-h-8 rounded-lg px-3 text-xs"
                        >
                          {ORDER_STATUS_META[nextStatus].label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Customer Info */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Thông tin khách hàng &amp; Giao nhận
                  </h3>
                  <div className="rounded-xl border border-surface-border bg-white p-4 text-sm space-y-2">
                    <p className="flex items-center gap-2 font-semibold text-ink">
                      <User className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                      {selectedOrder.customerName}
                    </p>
                    <p className="flex items-center gap-2 text-ink-body tabular-nums">
                      <Phone className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      {selectedOrder.customerPhone}
                    </p>
                    <p className="flex items-center gap-2 text-ink-muted">
                      <Mail className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      {selectedOrder.customerEmail}
                    </p>
                    {selectedOrder.branchName && (
                      <p className="flex items-center gap-2 text-ink-body">
                        <Building2 className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                        {selectedOrder.branchName}
                      </p>
                    )}
                    {selectedOrder.shippingAddress && (
                      <p className="flex items-start gap-2 text-ink-body">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span>{selectedOrder.shippingAddress}</span>
                      </p>
                    )}
                    {selectedOrder.invoicePdfUrl && (
                      <div className="pt-2">
                        <a
                          href={selectedOrder.invoicePdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          Tải hóa đơn PDF
                        </a>
                      </div>
                    )}
                  </div>
                </section>

                {/* Bookings */}
                {selectedOrder.bookings.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Lịch hẹn dịch vụ ({selectedOrder.bookings.length})
                    </h3>
                    <div className="space-y-3">
                      {selectedOrder.bookings.map((bk) => {
                        const transitions = ALLOWED_BOOKING_TRANSITIONS[bk.status];
                        return (
                          <div
                            key={bk.bookingId}
                            className="rounded-xl border border-surface-border bg-white p-4 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-ink">{bk.serviceName}</p>
                                <p className="text-xs text-ink-muted">
                                  Thú cưng: <strong className="text-ink">{bk.petName}</strong> ·{' '}
                                  {bk.branchName}
                                </p>
                                <p className="text-xs text-ink-body tabular-nums mt-0.5">
                                  {formatDateVi(bk.bookingDate)} · {bk.startTime}–{bk.endTime}
                                </p>
                              </div>
                              <BookingStatusBadge status={bk.status} />
                            </div>

                            {transitions.length > 0 && (
                              <div className="flex flex-wrap items-center gap-2 border-t border-surface-border pt-2.5">
                                <span className="text-[11px] font-medium text-ink-muted">
                                  Cập nhật lịch:
                                </span>
                                {transitions.map((nextBk) => (
                                  <button
                                    key={nextBk}
                                    type="button"
                                    disabled={bookingStatusMutation.isPending}
                                    onClick={() =>
                                      bookingStatusMutation.mutate({
                                        orderId: selectedOrder.orderId,
                                        bookingId: bk.bookingId,
                                        status: nextBk,
                                      })
                                    }
                                    className="rounded-md border border-surface-border bg-surface-subtle px-2 py-1 text-xs font-medium text-ink hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 cursor-pointer"
                                  >
                                    {BOOKING_STATUS_META[nextBk].label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Product Items */}
                {selectedOrder.productItems.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Sản phẩm ({selectedOrder.productItems.length})
                    </h3>
                    <ul className="divide-y divide-surface-border rounded-xl border border-surface-border bg-white">
                      {selectedOrder.productItems.map((item) => (
                        <li
                          key={item.productId}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                        >
                          <span className="text-ink-body">
                            {item.name}{' '}
                            <span className="text-xs text-ink-muted tabular-nums">
                              x{item.quantity}
                            </span>
                          </span>
                          <span className="font-medium text-ink tabular-nums">
                            {formatCurrency(item.unitPrice * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Payment Summary */}
                <section className="rounded-xl border border-surface-border bg-surface-subtle/50 p-4 text-sm space-y-1.5">
                  <div className="flex justify-between text-ink-muted">
                    <span>Tạm tính</span>
                    <span className="tabular-nums">{formatCurrency(selectedOrder.subtotal)}</span>
                  </div>
                  {selectedOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>
                        Giảm giá {selectedOrder.voucherCode ? `(${selectedOrder.voucherCode})` : ''}
                      </span>
                      <span className="tabular-nums">
                        -{formatCurrency(selectedOrder.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-ink-muted">
                    <span>Phí vận chuyển</span>
                    <span className="tabular-nums">{formatCurrency(selectedOrder.shippingFee)}</span>
                  </div>
                  <div className="flex justify-between border-t border-surface-border pt-2 font-semibold text-ink">
                    <span>Tổng thanh toán</span>
                    <span className="font-serif text-base tabular-nums">
                      {formatCurrency(selectedOrder.totalAmount)}
                    </span>
                  </div>
                </section>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
