'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  MapPin,
  PawPrint,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Truck,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from '@lib/router-compat';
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
  BOOKING_STATUS_META,
  ORDER_STATUS_META,
  ROUTES,
  canCancelOrder,
  deliveryLabels,
  matchesOrderStatus,
  orderLabel,
  paid,
  paymentLabel,
  paymentNames,
  routeHelpers,
  type OrderStatus,
} from '@common/constants';
import type { OrderRecord, ProductCartItem, ReviewItem } from '@common/types';
import {
  cn,
  formatCurrency,
  formatDateTimeVi,
  formatDateVi,
  getPurchasableStock,
  matchesVietnameseQuery,
  resolveImageUrl,
} from '@common/utils';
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
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);
  const addProduct = useCartStore((s) => s.addProduct);

  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ReviewModalTarget | null>(null);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) {
      setSearch(q);
    }
  }, [searchParams]);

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

  // Fallback catalog hydration if an older API response / mock record omits slug or imageUrl
  const needsProductCatalog = useMemo(
    () => orders.some((o) => o.productItems.some((it) => !it.slug || !it.imageUrl)),
    [orders]
  );
  const needsServiceCatalog = useMemo(
    () => orders.some((o) => o.bookings.some((bk) => !bk.serviceSlug || !bk.serviceImageUrl)),
    [orders]
  );

  const { data: fallbackProducts } = useQuery({
    queryKey: ['orders-fallback-products'],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 200 }),
    enabled: needsProductCatalog,
    staleTime: 5 * 60_000,
  });

  const { data: fallbackServices } = useQuery({
    queryKey: ['orders-fallback-services'],
    queryFn: () => catalogService.getServices(),
    enabled: needsServiceCatalog,
    staleTime: 5 * 60_000,
  });

  const productMetaById = useMemo(() => {
    const map = new Map<string, { slug: string; imageUrl: string }>();
    for (const p of fallbackProducts?.items ?? []) {
      map.set(p.id, { slug: p.slug, imageUrl: p.imageUrl });
    }
    return map;
  }, [fallbackProducts]);

  const serviceMetaById = useMemo(() => {
    const map = new Map<string, { slug: string; imageUrl: string }>();
    for (const s of fallbackServices ?? []) {
      map.set(s.id, { slug: s.slug, imageUrl: s.imageUrl });
    }
    return map;
  }, [fallbackServices]);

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
    const q = search.trim();
    return orders.filter((ord) => {
      if (!matchesOrderStatus(ord, statusFilter)) return false;
      if (q) {
        const haystack = [
          ord.orderCode,
          ...ord.productItems.map((i) => i.name),
          ...ord.bookings.map((b) => `${b.serviceName} ${b.petName} ${b.branchName}`),
        ].join(' ');
        if (!matchesVietnameseQuery(haystack, q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  return (
    <div className="space-y-5">
      <SeoHead title="Đơn hàng của tôi" description="Theo dõi trạng thái đơn hàng & hóa đơn điện tử PetCare." noIndex />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-semibold text-ink">Đơn hàng của tôi</h1>
                {!isLoading && (
                  <span className="rounded-full bg-surface-subtle border border-surface-border px-2 py-0.5 text-xs font-semibold text-ink-muted">
                    {orders.length} đơn
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-muted">
                Nhấn vào sản phẩm hoặc dịch vụ trong đơn để xem chi tiết, đánh giá hoặc mua lại.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-3 w-4 h-4 text-zinc-400" />
            <Input
              id="my-orders-search"
              name="orderCode"
              aria-label="Tìm theo mã đơn hàng, tên sản phẩm hoặc dịch vụ"
              placeholder="Tìm mã đơn (#PC...), sản phẩm, dịch vụ..."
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
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'ALL')}
        >
          {FILTER_TABS.map((tab) => (
            <option key={tab.value} value={tab.value}>
              {tab.value === 'ALL' ? 'Tất cả đơn hàng' : tab.label} (
              {orders.filter((order) => matchesOrderStatus(order, tab.value)).length})
            </option>
          ))}
        </select>

        <div className="hidden flex-wrap gap-1.5 border-t border-surface-border pt-3 sm:flex">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            const count =
              tab.value === 'ALL'
                ? orders.length
                : orders.filter((o) => matchesOrderStatus(o, tab.value)).length;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]',
                  active
                    ? 'border-primary bg-primary text-white shadow-sm'
                    : 'border-surface-border bg-white text-ink-body hover:border-primary/60 hover:text-primary'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px]',
                    active ? 'bg-white/20 text-white' : 'bg-surface-subtle text-ink-muted'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={orders.length === 0 ? 'Bạn chưa có đơn hàng nào' : 'Không tìm thấy đơn hàng phù hợp'}
          description={
            orders.length === 0
              ? 'Đặt lịch Spa đầu tiên hoặc mua thức ăn, phụ kiện chính hãng để trải nghiệm ưu đãi O2O.'
              : 'Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm.'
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
        <div className="space-y-5">
          {filtered.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const isOrderPaid = paid(order);
            const canCancel = canCancelOrder(order);
            const canInvoice = isOrderPaid;
            const canReviewOrder =
              isOrderPaid && (order.fulfillmentStatus === 'DELIVERED' || order.status === 'COMPLETED');

            return (
              <article
                key={order.orderId}
                className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-shadow hover:shadow-md"
              >
                {/* Order Header Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border bg-surface-subtle/70 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-surface-border px-2.5 py-1 font-mono text-xs sm:text-sm font-bold text-ink">
                      #{order.orderCode}
                    </span>
                    <Badge variant={statusMeta.variant}>{orderLabel(order)}</Badge>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        isOrderPaid
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : order.status === 'CANCELLED' || order.status === 'FAILED'
                            ? 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                      )}
                    >
                      {paymentLabel(order)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <CreditCard className="size-3.5 shrink-0" aria-hidden="true" />
                      {paymentNames[order.paymentMethod ?? 'VNPAY']}
                    </span>
                    {order.productItems.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        {order.deliveryMethod === 'PICKUP_AT_BRANCH' ? (
                          <>
                            <Store className="size-3.5 shrink-0" aria-hidden="true" />
                            Nhận tại chi nhánh
                          </>
                        ) : (
                          <>
                            <Truck className="size-3.5 shrink-0" aria-hidden="true" />
                            Giao tận nơi
                          </>
                        )}
                      </span>
                    )}
                    <span className="text-ink-muted/80">{formatDateTimeVi(order.createdAt)}</span>
                  </div>
                </div>

                {/* Order Items Body */}
                <div className="divide-y divide-surface-border px-4 sm:px-5">
                  {/* Product Items */}
                  {order.productItems.length > 0 && (
                    <div className="py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          <ShoppingBag className="size-3.5 text-primary" aria-hidden="true" />
                          Sản phẩm ({order.productItems.length})
                        </span>
                        {order.bookings.length > 0 &&
                          order.fulfillmentStatus &&
                          matchesOrderStatus(order, 'PROCESSING') && (
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                              {deliveryLabels[order.fulfillmentStatus]}
                            </span>
                          )}
                      </div>

                      <div className="divide-y divide-surface-border/80 rounded-xl border border-surface-border bg-white overflow-hidden">
                        {order.productItems.map((item, idx) => {
                          const fallback = productMetaById.get(item.productId);
                          const slug = item.slug || fallback?.slug || null;
                          const imageSrc = resolveImageUrl(item.imageUrl || fallback?.imageUrl);
                          const detailHref = slug ? routeHelpers.productDetail(slug) : null;
                          const existingReview = canReviewOrder
                            ? findReviewForOrderItem(order.orderId, 'PRODUCT', item.productId)
                            : null;

                          const thumbnailEl = (
                            <div className="relative size-16 sm:size-20 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-surface-subtle">
                              <img
                                src={imageSrc}
                                alt={item.name}
                                loading="lazy"
                                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <span className="absolute bottom-1 right-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                ×{item.quantity}
                              </span>
                            </div>
                          );

                          return (
                            <div
                              key={`${item.productId}-${idx}`}
                              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5 hover:bg-surface-subtle/40 transition-colors"
                            >
                              {detailHref ? (
                                <Link
                                  to={detailHref}
                                  className="group flex min-w-0 flex-1 items-center gap-3.5"
                                >
                                  {thumbnailEl}
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-start gap-1">
                                      <h3 className="line-clamp-2 text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                                        {item.name}
                                      </h3>
                                      <ChevronRight
                                        className="mt-0.5 size-4 shrink-0 text-ink-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100"
                                        aria-hidden="true"
                                      />
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                                      <span>Đơn giá: {formatCurrency(item.unitPrice)}</span>
                                      <span>·</span>
                                      <span>Số lượng: {item.quantity}</span>
                                    </div>
                                    <span className="inline-block text-[11px] font-medium text-primary/90 group-hover:underline">
                                      Xem chi tiết sản phẩm
                                    </span>
                                  </div>
                                </Link>
                              ) : (
                                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                                  {thumbnailEl}
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <h3 className="line-clamp-2 text-sm font-semibold text-ink">
                                      {item.name}
                                    </h3>
                                    <div className="text-xs text-ink-muted">
                                      {formatCurrency(item.unitPrice)} × {item.quantity}
                                    </div>
                                  </div>
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-3 border-t border-surface-border/60 pt-2.5 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:pt-0 sm:shrink-0">
                                <div className="font-heading text-sm sm:text-base font-bold text-ink whitespace-nowrap">
                                  {formatCurrency(item.unitPrice * item.quantity)}
                                </div>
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
                                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                                      existingReview
                                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500'
                                        : 'border-primary bg-white text-primary hover:bg-primary hover:text-white'
                                    )}
                                  >
                                    {existingReview ? (
                                      <>
                                        <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Xem đánh giá
                                      </>
                                    ) : (
                                      <>
                                        <Star className="w-3.5 h-3.5" aria-hidden="true" /> Đánh giá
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

                  {/* Service Bookings */}
                  {order.bookings.length > 0 && (
                    <div className="py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          <CalendarCheck className="size-3.5 text-primary" aria-hidden="true" />
                          Dịch vụ đặt lịch ({order.bookings.length})
                        </span>
                        <Link
                          to={ROUTES.ACCOUNT_BOOKINGS}
                          className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors"
                        >
                          <QrCode className="size-3.5" aria-hidden="true" />
                          Xem vé QR Check-in
                        </Link>
                      </div>

                      <div className="divide-y divide-surface-border/80 rounded-xl border border-surface-border bg-white overflow-hidden">
                        {order.bookings.map((bk) => {
                          const fallback = bk.serviceId ? serviceMetaById.get(bk.serviceId) : undefined;
                          const serviceSlug = bk.serviceSlug || fallback?.slug || null;
                          const serviceImageSrc = resolveImageUrl(
                            bk.serviceImageUrl || fallback?.imageUrl,
                            '/images/srv-grooming-korean.webp'
                          );
                          const detailHref = serviceSlug
                            ? routeHelpers.serviceDetail(serviceSlug)
                            : null;
                          const bookingStatus = BOOKING_STATUS_META[bk.status];
                          const canReviewBooking =
                            isOrderPaid && Boolean(bk.serviceId) && bk.status === 'COMPLETED';
                          const existingReview =
                            canReviewBooking && bk.serviceId
                              ? findReviewForOrderItem(order.orderId, 'SERVICE', bk.serviceId)
                              : null;

                          const thumbnailEl = (
                            <div className="size-16 sm:size-20 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-surface-subtle">
                              <img
                                src={serviceImageSrc}
                                alt={bk.serviceName}
                                loading="lazy"
                                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                          );

                          const serviceBody = (
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                                  {bk.serviceName}
                                </h3>
                                <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle border border-surface-border px-2 py-0.5 text-[11px] font-medium text-ink-body">
                                  <PawPrint className="size-3 text-primary" aria-hidden="true" />
                                  Bé {bk.petName}
                                </span>
                                <Badge variant={bookingStatus.variant}>{bookingStatus.label}</Badge>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                                  {bk.branchName}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                                  {formatDateVi(bk.bookingDate)} · {bk.startTime} - {bk.endTime}
                                </span>
                              </div>

                              {detailHref && (
                                <span className="inline-block text-[11px] font-medium text-primary/90 group-hover:underline">
                                  Xem chi tiết dịch vụ
                                </span>
                              )}
                            </div>
                          );

                          return (
                            <div
                              key={bk.bookingId}
                              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5 hover:bg-surface-subtle/40 transition-colors"
                            >
                              {detailHref ? (
                                <Link
                                  to={detailHref}
                                  className="group flex min-w-0 flex-1 items-center gap-3.5"
                                >
                                  {thumbnailEl}
                                  {serviceBody}
                                </Link>
                              ) : (
                                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                                  {thumbnailEl}
                                  {serviceBody}
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-3 border-t border-surface-border/60 pt-2.5 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:pt-0 sm:shrink-0">
                                {typeof bk.unitPrice === 'number' && (
                                  <div className="font-heading text-sm sm:text-base font-bold text-ink whitespace-nowrap">
                                    {formatCurrency(bk.unitPrice)}
                                  </div>
                                )}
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
                                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer shrink-0',
                                      existingReview
                                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500'
                                        : 'border-primary bg-white text-primary hover:bg-primary hover:text-white'
                                    )}
                                  >
                                    {existingReview ? (
                                      <>
                                        <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Xem đánh giá
                                      </>
                                    ) : (
                                      <>
                                        <Star className="w-3.5 h-3.5" aria-hidden="true" /> Đánh giá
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
                </div>

                {/* Order Footer Summary & Actions */}
                <div className="flex flex-col gap-3 border-t border-surface-border bg-surface-subtle/40 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs text-ink-muted">Tổng thanh toán:</span>
                      <span className="font-heading text-lg font-bold text-primary">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                    {(order.discountAmount > 0 ||
                      (order.productItems.length > 0 && order.deliveryMethod === 'HOME_DELIVERY')) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-ink-muted">
                        <span>Tạm tính: {formatCurrency(order.subtotal)}</span>
                        {order.discountAmount > 0 && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <Tag className="size-3" aria-hidden="true" />
                            Giảm {formatCurrency(order.discountAmount)}
                            {order.voucherCode
                              ? order.productItems.length > 0 && order.bookings.length > 0
                                ? ` (gồm mã ${order.voucherCode} & ưu đãi O2O)`
                                : ` (${order.voucherCode})`
                              : ''}
                          </span>
                        )}
                        {order.productItems.length > 0 && order.deliveryMethod === 'HOME_DELIVERY' && (
                          <span>
                            Phí ship:{' '}
                            {order.shippingFee === 0 ? 'Miễn phí' : formatCurrency(order.shippingFee)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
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
              </article>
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
                <div className="font-heading text-base font-bold text-ink">BEOKIE PETCARE O2O</div>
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
              {invoiceOrder.productItems.length > 0 && invoiceOrder.deliveryMethod === 'HOME_DELIVERY' && (
                <div className="flex justify-between text-ink-muted">
                  <span>Phí vận chuyển</span>
                  <span>
                    {invoiceOrder.shippingFee === 0 ? 'Miễn phí' : formatCurrency(invoiceOrder.shippingFee)}
                  </span>
                </div>
              )}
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
