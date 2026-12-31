import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Star,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SeoHead,
  Skeleton,
} from '@common/components';
import {
  BOOKING_STATUS_META, ORDER_STATUS_META, ROUTES, canCancelOrder, deliveryLabels,
  matchesOrderStatus, orderLabel, paid, paymentLabel, paymentNames, type OrderStatus,
} from '@common/constants';
import type { OrderRecord, ProductCartItem, ReviewItem } from '@common/types';
import { cn, formatCurrency, formatDateTimeVi, formatDateVi, getPurchasableStock } from '@common/utils';
import { catalogService } from '@services/catalog.service';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';
import { OrderItemReviewModal, type ReviewModalTarget } from '../components/OrderItemReviewModal';

const FILTER_TABS: Array<{ value: OrderStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'COMPLETED', label: 'Hoàn tất' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

export default function AccountOrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);
  const addProduct = useCartStore((s) => s.addProduct);

  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ReviewModalTarget | null>(null);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['my-orders', user?.id],
    refetchInterval: 20000,
    queryFn: () => orderService.getMyOrders(),
    enabled: Boolean(user),
  });

  const { data: myReviews = [] } = useQuery({
    queryKey: ['my-reviews', user?.id],
    queryFn: () => catalogService.getMyReviews(),
    enabled: Boolean(user),
  });

  const findReviewForOrderItem = (
    orderId: string,
    targetType: 'PRODUCT' | 'SERVICE',
    targetId: string
  ): ReviewItem | null => {
    const exactMatch = myReviews.find(
      (r) => r.orderId === orderId && r.targetType === targetType && r.targetId === targetId
    );
    if (exactMatch) return exactMatch;
    return (
      myReviews.find(
        (r) => !r.orderId && r.targetType === targetType && r.targetId === targetId
      ) ?? null
    );
  };

  const cancelMutation = useMutation({
    mutationFn: (orderId: string) => orderService.cancelMyOrder(orderId),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['time-slots'] }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);
      toast.success(`Đã hủy đơn hàng #${updated.orderCode}.`);
      setCancelTarget(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể hủy đơn hàng.'),
  });

  const handleReorder = async (order: OrderRecord) => {
    if (order.productItems.length === 0) return;
    try {
      const catalog = await catalogService.getProducts({ page: 1, pageSize: 200 });
      const liveMap = new Map(catalog.items.map((p) => [p.id, p]));
      let added = 0;
      const skipped: string[] = [];

      for (const item of order.productItems) {
        const liveProd = liveMap.get(item.productId);
        const liveMax = liveProd ? getPurchasableStock(liveProd) : 0;
        if (!liveProd || liveMax <= 0) {
          skipped.push(item.name);
          continue;
        }
        const alreadyInCart = cartItems
          .filter((ci): ci is ProductCartItem => ci.kind === 'PRODUCT' && ci.productId === item.productId)
          .reduce((sum, ci) => sum + ci.quantity, 0);
        const canAdd = Math.max(0, liveMax - alreadyInCart);
        const qtyToAdd = Math.min(item.quantity, canAdd);
        if (qtyToAdd <= 0) {
          skipped.push(liveProd.name);
          continue;
        }
        addProduct(
          {
            productId: liveProd.id,
            slug: liveProd.slug,
            name: liveProd.name,
            imageUrl: liveProd.imageUrl,
            unitPrice: liveProd.price,
            quantity: qtyToAdd,
          },
          liveMax
        );
        added += 1;
      }

      if (added === 0) {
        toast.error('Các sản phẩm trong đơn này hiện đã hết hàng hoặc vượt giới hạn tồn kho.');
        return;
      }

      toast.success(
        skipped.length > 0
          ? `Đã thêm ${added} sản phẩm từ đơn #${order.orderCode} (bỏ qua ${skipped.length} sản phẩm hết hàng).`
          : `Đã thêm ${added} sản phẩm từ đơn #${order.orderCode} vào giỏ hàng!`,
        {
          action: {
            label: 'Xem giỏ',
            onClick: () => navigate(ROUTES.CART),
          },
        }
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể kiểm tra tồn kho để mua lại.');
    }
  };

  const handleOpenInvoice = (order: OrderRecord) => {
    if (order.invoicePdfUrl) {
      window.open(order.invoicePdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setInvoiceOrder(order);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((ord) => {
      if (!matchesOrderStatus(ord, statusFilter)) return false;
      if (q && !ord.orderCode.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, search, statusFilter]);

  return (
    <div className="space-y-5">
      <SeoHead title="Đơn hàng của tôi" description="Theo dõi trạng thái đơn hàng & hóa đơn điện tử PetCare." noIndex />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <h1 className="font-serif text-xl font-semibold text-ink">Đơn hàng của tôi</h1>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-3 w-4 h-4 text-zinc-400" />
            <Input
              id="my-orders-search"
              name="orderCode"
              aria-label="Tìm theo mã đơn hàng"
              placeholder="Tìm mã đơn (#PC...)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10"
            />
          </div>
        </div>

        <select
          aria-label="Lọc trạng thái đơn"
          className="h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-base text-ink sm:hidden"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as OrderStatus | 'ALL')}
        >
          {FILTER_TABS.map(tab => (
            <option key={tab.value} value={tab.value}>
              {tab.value === 'ALL' ? 'Tất cả đơn hàng' : tab.label} ({orders.filter(order => matchesOrderStatus(order, tab.value)).length})
            </option>
          ))}
        </select>
        <div className="hidden flex-wrap gap-1.5 border-t border-surface-border pt-3 sm:flex">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            const count =
              tab.value === 'ALL'
                ? orders.length
                : orders.filter(o => matchesOrderStatus(o, tab.value)).length;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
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
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={orders.length === 0 ? 'Bạn chưa có đơn hàng nào' : 'Không tìm thấy đơn hàng phù hợp'}
          description={
            orders.length === 0
              ? 'Đặt lịch Spa đầu tiên hoặc mua thức ăn, phụ kiện chính hãng để trải nghiệm ưu đãi O2O.'
              : 'Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm mã đơn.'
          }
          action={
            <Link
              to={ROUTES.PRODUCTS}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-5 py-2 font-heading text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
            >
              Khám phá sản phẩm
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const canCancel = canCancelOrder(order);
            const canInvoice = paid(order);
            const canReviewOrder = paid(order) && (order.fulfillmentStatus === 'DELIVERED' || order.status === 'COMPLETED');

            return (
              <Card key={order.orderId} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-ink">#{order.orderCode}</span>
                    <Badge variant={statusMeta.variant}>{orderLabel(order)}</Badge>
                    <span className="text-xs text-ink-muted">· {formatDateTimeVi(order.createdAt)}</span>
                  </div>
                  <div className="font-heading text-base font-bold text-ink">
                    {formatCurrency(order.totalAmount)}
                  </div>
                </div>

                {order.productItems.length > 0 && (
                  <div className="space-y-2 text-xs sm:text-sm">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                      <ShoppingBag className="w-3.5 h-3.5 text-ink" /> Sản phẩm ({order.productItems.length})
                      {order.bookings.length > 0 && order.fulfillmentStatus && matchesOrderStatus(order, 'PROCESSING') && (
                        <span>· {deliveryLabels[order.fulfillmentStatus]}</span>
                      )}
                    </div>
                    <div className="divide-y divide-surface-border rounded-xl border border-surface-border bg-surface-subtle px-3.5">
                      {order.productItems.map((item, idx) => {
                        const existingReview = canReviewOrder
                          ? findReviewForOrderItem(order.orderId, 'PRODUCT', item.productId)
                          : null;
                        return (
                          <div
                            key={`${item.productId}-${idx}`}
                            className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                          >
                            <span className="text-ink min-w-0 flex-1">
                              {item.name} <strong className="text-ink-muted">×{item.quantity}</strong>
                            </span>
                            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:shrink-0">
                              <span className="font-semibold text-ink whitespace-nowrap">
                                {formatCurrency(item.unitPrice * item.quantity)}
                              </span>
                              {canReviewOrder && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReviewTarget({
                                      orderId: order.orderId,
                                      orderCode: order.orderCode,
                                      targetType: 'PRODUCT',
                                      targetId: item.productId,
                                      targetName: item.name,
                                      existingReview,
                                    })
                                  }
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                                    existingReview
                                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500'
                                      : 'border-primary bg-white text-primary hover:bg-primary hover:text-white'
                                  )}
                                >
                                  {existingReview ? (
                                    <>
                                      <Eye className="w-3 h-3" aria-hidden="true" /> Xem đánh giá
                                    </>
                                  ) : (
                                    <>
                                      <Star className="w-3 h-3" aria-hidden="true" /> Đánh giá
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {order.bookings.length > 0 && (
                  <div className="space-y-2 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                        <CalendarCheck className="w-3.5 h-3.5 text-ink" /> Dịch vụ đặt lịch ({order.bookings.length})
                      </span>
                      <Link to={ROUTES.ACCOUNT_BOOKINGS} className="text-xs font-semibold text-primary hover:underline">
                        Xem vé QR Check-in
                      </Link>
                    </div>
                    <div className="divide-y divide-surface-border rounded-xl border border-surface-border bg-surface-subtle px-3.5">
                      {order.bookings.map((bk) => {
                        const canReviewBooking =
                          paid(order) && Boolean(bk.serviceId) && bk.status === 'COMPLETED';
                        const existingReview =
                          canReviewBooking && bk.serviceId
                            ? findReviewForOrderItem(order.orderId, 'SERVICE', bk.serviceId)
                            : null;
                        return (
                          <div
                            key={bk.bookingId}
                            className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-ink">
                                {bk.serviceName}{' '}
                                <span className="text-ink-muted font-normal">(Bé {bk.petName})</span>
                              </div>
                              <div className="text-xs text-ink-muted">
                                {BOOKING_STATUS_META[bk.status].label} · {bk.branchName} · {formatDateVi(bk.bookingDate)} ({bk.startTime} - {bk.endTime})
                              </div>
                            </div>
                            {canReviewBooking && bk.serviceId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReviewTarget({
                                    orderId: order.orderId,
                                    orderCode: order.orderCode,
                                    targetType: 'SERVICE',
                                    targetId: bk.serviceId!,
                                    targetName: bk.serviceName,
                                    existingReview,
                                  })
                                }
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer shrink-0',
                                  existingReview
                                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500'
                                    : 'border-primary bg-white text-primary hover:bg-primary hover:text-white'
                                )}
                              >
                                {existingReview ? (
                                  <>
                                    <Eye className="w-3 h-3" aria-hidden="true" /> Xem đánh giá
                                  </>
                                ) : (
                                  <>
                                    <Star className="w-3 h-3" aria-hidden="true" /> Đánh giá
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                  <div className="text-xs text-ink-muted">
                    {paymentNames[order.paymentMethod ?? 'VNPAY']} · {paymentLabel(order)}
                    {order.productItems.length > 0 && (order.deliveryMethod === 'PICKUP_AT_BRANCH' ? ' · Nhận tại chi nhánh' : ' · Giao tận nơi')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canInvoice && (
                      <Button variant="secondary" size="sm" onClick={() => handleOpenInvoice(order)}>
                        <FileText className="w-3.5 h-3.5" /> Xem / In hóa đơn
                      </Button>
                    )}
                    {order.productItems.length > 0 && (
                      <Button variant="cta" size="sm" onClick={() => handleReorder(order)}>
                        <RotateCcw className="w-3.5 h-3.5" /> Mua lại
                      </Button>
                    )}
                    {canCancel && (
                      <Button variant="ghost" size="sm" onClick={() => setCancelTarget(order)}>
                        <XCircle className="w-3.5 h-3.5 text-red-600" />
                        <span className="text-red-600">Hủy đơn</span>
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Electronic Invoice Modal */}
      <Modal
        open={Boolean(invoiceOrder)}
        onClose={() => setInvoiceOrder(null)}
        title={invoiceOrder ? `Hóa đơn điện tử #${invoiceOrder.orderCode}` : ''}
        maxWidthClass="max-w-xl"
      >
        {invoiceOrder && (
          <div className="space-y-4 text-xs sm:text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-surface-border bg-surface-subtle p-4">
              <div className="space-y-1">
                <div className="font-heading text-base font-bold text-ink">PETCARE O2O VIETNAM</div>
                <div className="text-xs text-ink-muted">Chứng từ giao dịch điện tử có mã xác thực</div>
                <div className="font-mono text-xs font-semibold text-ink">
                  Mã xác thực: PC-INV-{invoiceOrder.orderCode}
                </div>
              </div>
              <div className="text-right space-y-1">
                <Badge variant={ORDER_STATUS_META[invoiceOrder.status].variant}>
                  {orderLabel(invoiceOrder)}
                </Badge>
                <div className="text-xs text-ink-muted">{formatDateTimeVi(invoiceOrder.createdAt)}</div>
              </div>
            </div>

            {invoiceOrder.bookings.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">Dịch vụ đặt lịch</div>
                {invoiceOrder.bookings.map((bk) => (
                  <div key={bk.bookingId} className="flex justify-between gap-3 py-1.5 border-b border-surface-border">
                    <div>
                      <div className="font-semibold text-ink">{bk.serviceName} (Bé {bk.petName})</div>
                      <div className="text-xs text-ink-muted">
                        {bk.branchName} · {formatDateVi(bk.bookingDate)} ({bk.startTime} - {bk.endTime})
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {invoiceOrder.productItems.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">Sản phẩm &amp; Phụ kiện</div>
                {invoiceOrder.productItems.map((it, idx) => (
                  <div key={`${it.productId}-${idx}`} className="flex justify-between gap-3 py-1.5 border-b border-surface-border">
                    <span>
                      {it.name} <strong>×{it.quantity}</strong>
                    </span>
                    <span className="font-semibold text-ink whitespace-nowrap">
                      {formatCurrency(it.unitPrice * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {invoiceOrder.shippingAddress && (
              <div className="rounded-xl border border-surface-border bg-surface-subtle px-3.5 py-2 text-xs text-ink-muted">
                Địa chỉ giao hàng: <strong className="text-ink">{invoiceOrder.shippingAddress}</strong>
              </div>
            )}

            <div className="space-y-1.5 pt-1 text-xs sm:text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>Tạm tính</span>
                <span>{formatCurrency(invoiceOrder.subtotal)}</span>
              </div>
              {invoiceOrder.discountAmount > 0 && (
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Giảm giá {invoiceOrder.voucherCode ? `(${invoiceOrder.voucherCode})` : ''}</span>
                  <span>-{formatCurrency(invoiceOrder.discountAmount)}</span>
                </div>
              )}
              {invoiceOrder.productItems.length > 0 && invoiceOrder.deliveryMethod === 'HOME_DELIVERY' && <div className="flex justify-between text-ink-muted">
                <span>Phí vận chuyển</span>
                <span>
                  {invoiceOrder.shippingFee === 0 ? 'Miễn phí' : formatCurrency(invoiceOrder.shippingFee)}
                </span>
              </div>}
              <div className="flex justify-between border-t border-surface-border pt-2.5 font-heading text-base font-bold text-ink">
                <span>Tổng thanh toán</span>
                <span>{formatCurrency(invoiceOrder.totalAmount)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-surface-border pt-3">
              <Button variant="secondary" onClick={() => setInvoiceOrder(null)}>
                Đóng
              </Button>
              <Button variant="cta" onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> In / Lưu PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Confirm Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Xác nhận hủy đơn hàng"
        maxWidthClass="max-w-md"
      >
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body">
              Bạn có chắc muốn hủy đơn hàng <strong className="font-mono text-ink">#{cancelTarget.orderCode}</strong>? Nếu đơn có lịch hẹn Spa, khung giờ sẽ được hoàn trả lại hệ thống.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCancelTarget(null)}>
                Giữ lại đơn
              </Button>
              <Button
                variant="danger"
                isLoading={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(cancelTarget.orderId)}
              >
                Xác nhận hủy đơn
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Order Item Review Create / View / Edit / Delete Modal */}
      <OrderItemReviewModal target={reviewTarget} onClose={() => setReviewTarget(null)} />
    </div>
  );
}
