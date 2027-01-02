'use client';

import { useEffect, useMemo, useState } from 'react';
import { UNASSIGNED_BRANCH, UNASSIGNED_BRANCH_LABEL } from '../utils/drilldown';
import { useNavigate, useSearchParams } from '@lib/router-compat';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import {
  ROUTES, canCollectAtCounter, deliveryLabels, matchesOrderStatus, orderLabel, paid, paymentLabel, paymentNames, productAction,
  ORDER_STATUS_META,
  type OrderStatus,
} from '@common/constants';
import type { AdminOrderRecord, AnalyticsOrderSegment } from '@common/types';
import { formatCurrency, formatDateTimeVi, formatDateVi, getTodayIsoDate, matchesVietnameseQuery } from '@common/utils';
import { adminService } from '@services/admin.service';
import { branchService } from '@services/branch.service';
import { getCategoryLabel, orderMatchesBranch, toVnClockParts } from '../utils/timeAnalytics';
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
  StatusBadge,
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
import { ExportMenu } from '../components/ExportMenu';
import { exportCsvFile } from '../utils/csvExport';

import { ExceptionActions, OrderConfirmation, OrderHistory, VisitActions, needsConfirmation, type Command } from './OrderActions';
import { apiRequest } from '@lib/apiClient';
import { useAuthStore } from '@stores/auth.store';

function ProgressBadge({ order }: { order: AdminOrderRecord }) {
  const tone = order.refundStatus === 'PENDING' ? 'amber'
    : order.refundStatus === 'REFUNDED' ? 'emerald'
      : order.fulfillmentStatus === 'DELIVERY_FAILED' || order.bookings.some(b => b.status === 'NO_SHOW') ? 'rose'
        : order.status === 'COMPLETED' ? 'emerald' : order.status === 'CANCELLED' ? 'slate'
          : order.status === 'FAILED' ? 'rose' : order.status === 'PENDING_PAYMENT' ? 'amber' : 'sky';
  return <StatusBadge tone={tone} withDot>{orderLabel(order)}</StatusBadge>;
}

const VALID_ORDER_STATUSES: Array<OrderStatus | 'ALL'> = [
  'ALL',
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
];

export default function OrdersPage({ counter = false }: { counter?: boolean }) {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const staff = user?.role === 'STAFF';
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const handleGoBack = () => {
    const fallback = staff ? ROUTES.STAFF_CHECKIN : ROUTES.ADMIN_DASHBOARD;
    if (typeof window !== 'undefined' && document.referrer) {
      try {
        const refOrigin = new URL(document.referrer).origin;
        if (refOrigin === window.location.origin && window.history.length > 1) {
          navigate(-1);
          return;
        }
      } catch {
        // Invalid referrer URL — use safe deterministic fallback
      }
    }
    navigate(fallback);
  };

  const initialStatus = searchParams.get('status') as OrderStatus | null;
  const initialPayment = searchParams.get('paymentMethod') as
    | 'ALL'
    | 'VNPAY'
    | 'PAY_AT_STORE' | 'COD'
    | null;
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>(
    initialStatus && VALID_ORDER_STATUSES.includes(initialStatus) ? initialStatus : 'ALL'
  );
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'VNPAY' | 'PAY_AT_STORE' | 'COD'>(
    initialPayment === 'COD' || initialPayment === 'VNPAY' || initialPayment === 'PAY_AT_STORE' ? initialPayment : 'ALL'
  );
  const [branchFilter, setBranchFilter] = useState<string>(
    () => searchParams.get('branchId') || 'ALL'
  );
  const [confirmation, setConfirmation] = useState<Command | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() => searchParams.get('open'));

  const utmFilter = searchParams.get('utm') || 'ALL';
  const monthFilter = searchParams.get('month') || '';
  const fromDateFilter = searchParams.get('from') || '';
  const toDateFilter = searchParams.get('to') || '';
  const categoryFilter = searchParams.get('category') || 'ALL';
  const revenueOnly = searchParams.get('revenueOnly') === '1';
  const segmentFilter = searchParams.get('segment') || 'ALL';

  useEffect(() => {
    const paramStatus = searchParams.get('status') as OrderStatus | null;
    setStatusFilter(
      paramStatus && VALID_ORDER_STATUSES.includes(paramStatus) ? paramStatus : 'ALL'
    );
    setBranchFilter(searchParams.get('branchId') || 'ALL');
    const paramPay = searchParams.get('paymentMethod');
    setPaymentFilter(paramPay === 'COD' || paramPay === 'VNPAY' || paramPay === 'PAY_AT_STORE' ? paramPay : 'ALL');
    const paramQ = searchParams.get('q');
    if (paramQ !== null) setSearch(paramQ);
    const paramOpen = searchParams.get('open');
    if (paramOpen !== null) setSelectedOrderId(paramOpen || null);
  }, [searchParams]);

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    staleTime: 5 * 60_000,
  });

  const ordersQuery = useQuery({
    queryKey: [
      'admin-orders', user?.id, counter,
      {
        utmFilter,
        fromDateFilter,
        toDateFilter,
        categoryFilter,
        segmentFilter,
      },
    ],
    queryFn: () =>
      counter ? apiRequest<AdminOrderRecord[]>('/operations/orders') : adminService.getOrders({
        utmSource: utmFilter !== 'ALL' ? utmFilter : undefined,
        from: fromDateFilter || undefined,
        to: toDateFilter || undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        segment: segmentFilter !== 'ALL' ? (segmentFilter as AnalyticsOrderSegment) : undefined,
      }),
    staleTime: 5_000,
    refetchInterval: selectedOrderId ? 12_000 : 30_000,
  });

  const update = useMutation({
    mutationFn: ({ orderId, ...body }: Command & { orderId: string }) =>
      apiRequest<AdminOrderRecord>('/operations/orders/' + orderId, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: async updated => {
      setConfirmation(null);
      toast.success(updated.status === 'COMPLETED' ? 'Đơn đã hoàn tất' : 'Đã cập nhật đơn #' + updated.orderCode,
        { id: 'order-update', duration: 1800 });
      await Promise.all(['admin-orders', 'admin-analytics', 'my-orders', 'time-slots', 'order-history', 'my-notifications', 'products', 'admin-products']
        .map(key => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: err => {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật đơn hàng.');
      void ordersQuery.refetch();
    },
  });

  const allOrders = useMemo(() => {
    const data = ordersQuery.data ?? [];
    return revenueOnly
      ? data.filter((o) => o.revenueRecognized ?? ['PAID', 'COMPLETED'].includes(o.status))
      : data;
  }, [ordersQuery.data, revenueOnly]);

  const orders = useMemo(() => {
    return allOrders.filter((o) => {
      if (!matchesOrderStatus(o, statusFilter)) return false;
      if (paymentFilter !== 'ALL' && (o.paymentMethod ?? 'VNPAY') !== paymentFilter) return false;
      if (!orderMatchesBranch(o, branchFilter)) return false;
      // getOrders already applies the report's date, channel, category and segment filters.
      if (monthFilter && toVnClockParts(o.createdAt).dateStr.slice(0, 7) !== monthFilter) return false;
      if (search.trim()) {
        const haystack = `${o.orderCode} ${o.customerName} ${o.customerPhone} ${o.customerEmail}`;
        if (!matchesVietnameseQuery(haystack, search)) return false;
      }
      return true;
    });
  }, [
    allOrders,
    statusFilter,
    paymentFilter,
    branchFilter,
    monthFilter,
    search,
  ]);

  const removeSearchParam = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const hasDrilldownParams =
    utmFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    revenueOnly ||
    Boolean(monthFilter) ||
    Boolean(fromDateFilter) ||
    Boolean(toDateFilter) ||
    segmentFilter !== 'ALL';

  const orderCounts = useMemo(
    () => ({
      all: allOrders.length,
      pending: allOrders.filter((o) => o.status === 'PENDING_PAYMENT').length,
      processing: allOrders.filter(o => matchesOrderStatus(o, 'PROCESSING')).length,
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
      label: 'Đang xử lý',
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
    () => ordersQuery.data?.find(o => o.orderId === selectedOrderId || o.orderCode === selectedOrderId) ?? null,
    [ordersQuery.data, selectedOrderId]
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
      `beokie-orders-${getTodayIsoDate()}.csv`,
      [
        'Mã đơn',
        'Thời gian tạo',
        'Khách hàng',
        'Số điện thoại',
        'Email',
        'Chi nhánh',
        'Phương thức',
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
        paymentNames[o.paymentMethod ?? 'VNPAY'],
        paymentLabel(o),
        o.utmSource ?? 'direct',
        o.totalAmount,
        orderLabel(o),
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
      cell: ({ row }) => <ProgressBadge order={row.original} />,
    },
    {
      accessorKey: 'totalAmount',
      header: 'Tổng tiền',
      meta: { align: 'right', className: 'w-[13%]' },
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <span className="font-semibold text-ink tabular-nums whitespace-nowrap">
            {formatCurrency(row.original.totalAmount)}
          </span>
          <p className="text-xs text-ink-muted">{paymentLabel(row.original)}</p>
        </div>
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

  const nextProduct = selectedOrder && productAction(selectedOrder);
  const canHandleGoods = selectedOrder && (!staff || selectedOrder.deliveryMethod !== 'HOME_DELIVERY');
  function run(action: string, bookingId?: string) {
    if (!selectedOrder || update.isPending) return;
    if (needsConfirmation(action)) setConfirmation({ action, bookingId });
    else update.mutate({ orderId: selectedOrder.orderId, action, bookingId });
  }

  return (
    <div className={counter ? 'mx-auto max-w-screen-xl space-y-5 px-4 py-6' : 'space-y-5'}>
      {counter && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline cursor-pointer"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại trang trước
          </button>
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-serif text-2xl font-semibold text-ink">Quản lý đơn tại quầy</h1>
          </div>
        </div>
      )}
      <QuickFilterCards
        items={quickFilterItems}
        activeKey={statusFilter}
        onSelect={handleStatusFilterChange}
        ariaLabel="Lọc nhanh trạng thái đơn hàng"
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className={staff ? 'grid flex-1 gap-3 sm:grid-cols-3' : 'grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]'}>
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
            onValueChange={(v) => setPaymentFilter(v as 'ALL' | 'VNPAY' | 'PAY_AT_STORE' | 'COD')}
          >
            <SelectTrigger aria-label="Lọc theo phương thức thanh toán">
              <SelectValue placeholder="Thanh toán" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi hình thức thanh toán</SelectItem>
              <SelectItem value="VNPAY">VNPay Online</SelectItem>
              <SelectItem value="COD">COD</SelectItem>
              <SelectItem value="PAY_AT_STORE">Thanh toán tại quầy</SelectItem>
            </SelectContent>
          </Select>

          {!staff && <Select
            value={branchFilter}
            onValueChange={(val) => {
              setBranchFilter(val);
              const next = new URLSearchParams(searchParams);
              if (val === 'ALL') next.delete('branchId');
              else next.set('branchId', val);
              setSearchParams(next, { replace: true });
            }}
          >
            <SelectTrigger aria-label="Lọc theo chi nhánh">
              <SelectValue placeholder="Tất cả chi nhánh" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả chi nhánh</SelectItem>
              <SelectItem value={UNASSIGNED_BRANCH}>{UNASSIGNED_BRANCH_LABEL}</SelectItem>
              {(branchesQuery.data ?? []).map((br) => (
                <SelectItem key={br.id} value={br.id}>
                  {br.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>}
        </div>

        {!staff && <ExportMenu
          disabled={orders.length === 0}
          count={orders.length}
          onCsv={handleExportCsv}
          onExcel={async () => {
            const { exportOrders } = await import('../utils/excelExport');
            await exportOrders(orders, getTodayIsoDate());
          }}
        />}
      </div>

      {hasDrilldownParams && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-surface-border bg-white px-4 py-2.5 text-xs">
          <span className="font-medium text-ink-muted">Bộ lọc từ Tổng quan:</span>
          {monthFilter && (
            <button
              type="button"
              onClick={() => removeSearchParam('month')}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
            >
              <span>Tháng: {monthFilter}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {(fromDateFilter || toDateFilter) && (
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.delete('from');
                next.delete('to');
                setSearchParams(next, { replace: true });
              }}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
            >
              <span>
                Ngày: {fromDateFilter || '...'} → {toDateFilter || '...'}
              </span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {utmFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => removeSearchParam('utm')}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
            >
              <span>UTM: {utmFilter}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {categoryFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => removeSearchParam('category')}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
            >
              <span>Danh mục: {getCategoryLabel(categoryFilter)}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {revenueOnly && (
            <button
              type="button"
              onClick={() => removeSearchParam('revenueOnly')}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
            >
              <span>Đơn ghi nhận doanh thu</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {segmentFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => removeSearchParam('segment')}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
            >
              <span>
                Loại đơn:{' '}
                {segmentFilter === 'CROSS_SELL'
                  ? 'Cross-sell'
                  : segmentFilter === 'BOOKING_ONLY'
                    ? 'Chỉ dịch vụ'
                    : 'Chỉ sản phẩm'}
              </span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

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
          if (!open) { setSelectedOrderId(null); setConfirmation(null); }
        }}
      >
        <DialogContent variant="sheet-right">
          {selectedOrder && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2.5 pr-8">
                  <DialogTitle className="font-mono">Đơn #{selectedOrder.orderCode}</DialogTitle>
                  <ProgressBadge order={selectedOrder} />
                </div>
                <DialogDescription>
                  Tạo lúc {formatDateTimeVi(selectedOrder.createdAt)} ·{' '}
                  {paymentNames[selectedOrder.paymentMethod ?? 'VNPAY']} · {paymentLabel(selectedOrder)}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                {canCollectAtCounter(selectedOrder) && canHandleGoods && (
                  <Button variant="cta" size="sm" disabled={update.isPending} onClick={() => run('PAID')}>
                    Xác nhận đã thu {formatCurrency(selectedOrder.totalAmount)}
                  </Button>
                )}

                {/* Customer Info */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Khách hàng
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
                    {selectedOrder.branchName && !selectedOrder.bookings.length && (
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
                    {paid(selectedOrder) && selectedOrder.invoicePdfUrl && (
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

                            <VisitActions booking={bk} pending={update.isPending} run={run} collected={paid(selectedOrder)} />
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
                      Sản phẩm · {selectedOrder.deliveryMethod === 'HOME_DELIVERY' ? 'Giao tận nơi' : 'Nhận tại quầy'}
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
                    <div className="flex flex-wrap items-center gap-2 empty:hidden">
                      {selectedOrder.fulfillmentStatus && selectedOrder.bookings.length > 0 && (
                        <StatusBadge tone="sky" withDot>{deliveryLabels[selectedOrder.fulfillmentStatus]}</StatusBadge>
                      )}
                      {nextProduct && canHandleGoods && (
                        <Button variant={canCollectAtCounter(selectedOrder) ? 'secondary' : 'cta'} size="sm" className="ml-auto"
                          disabled={update.isPending || (nextProduct.action === 'DELIVERED' && !paid(selectedOrder))}
                          onClick={() => run(nextProduct.action)}>
                          {nextProduct.label}
                        </Button>
                      )}
                    </div>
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
                  {selectedOrder.productItems.length > 0 && selectedOrder.deliveryMethod === 'HOME_DELIVERY' && <div className="flex justify-between text-ink-muted">
                    <span>Phí vận chuyển</span>
                    <span className="tabular-nums">{formatCurrency(selectedOrder.shippingFee)}</span>
                  </div>}
                  <div className="flex justify-between border-t border-surface-border pt-2 font-semibold text-ink">
                    <span>Tổng thanh toán</span>
                    <span className="font-serif text-base tabular-nums">
                      {formatCurrency(selectedOrder.totalAmount)}
                    </span>
                  </div>
                </section>
                <OrderHistory key={selectedOrder.orderId} order={selectedOrder} />
                {selectedOrder.paymentMethod === 'VNPAY' && selectedOrder.refundStatus && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                    <strong className="block font-semibold">
                      {selectedOrder.refundStatus === 'PENDING' ? 'Chờ xác nhận hoàn tiền (VNPay Sandbox)' : 'Đã xác nhận hoàn tiền (VNPay Sandbox)'}
                    </strong>
                    <span>
                      {selectedOrder.refundStatus === 'PENDING'
                        ? 'Chỉ chủ đơn hàng mới có thao tác Xác nhận đã nhận tiền hoàn (mô phỏng) trên trang Đơn hàng của tôi. Quản trị và nhân viên chỉ xem trạng thái đối soát.'
                        : 'Chủ đơn hàng đã xác nhận hoàn tiền mô phỏng cho giao dịch này.'}
                    </span>
                  </div>
                )}
                {!staff && <ExceptionActions order={selectedOrder} pending={update.isPending} run={run} />}
                {confirmation && (
                  <OrderConfirmation order={selectedOrder} command={confirmation} pending={update.isPending}
                    close={() => setConfirmation(null)}
                    submit={command => update.mutate({ orderId: selectedOrder.orderId, ...command })} />
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
