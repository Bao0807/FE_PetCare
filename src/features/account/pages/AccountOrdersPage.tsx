'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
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
  canConfirmSimulatedRefund,
  canContinueVnpayPayment,
  deliveryLabels,
  getRemainingHoldSeconds,
  isExpiredPendingOrder,
  matchesOrderStatus,
  orderLabel,
  paid,
  paymentLabel,
  paymentNames,
  routeHelpers,
  type OrderStatus,
} from '@common/constants';
import type { Branch, OrderRecord, PetService, Product, CartItem, ReviewItem } from '@common/types';
import {
  cn,
  formatCurrency,
  formatDateTimeVi,
  formatDateVi,
  getPurchasableStock,
  matchesVietnameseQuery,
  resolveImageUrl,
} from '@common/utils';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';
import { toVnClockParts } from '@features/dashboard/utils/timeAnalytics';
import { hasBookingInCart, planReorderProducts } from '../utils/reorder';
import { OrderItemReviewModal, type ReviewModalTarget } from '../components/OrderItemReviewModal';

const FILTER_TABS: Array<{ value: OrderStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'COMPLETED', label: 'Hoàn tất' },
  { value: 'CANCELLED', label: 'Đã hủy' },
  { value: 'FAILED', label: 'Thất bại' },
];

interface ReorderProductCheck {
  productId: string;
  name: string;
  comboId?: string;
  comboNotice?: string;
  matched: number;
  addedQty: number;
  oldPrice: number;
  livePrice: number | null;
  liveProduct: Product | null;
  status: 'OK' | 'PRICE_CHANGED' | 'PARTIAL_STOCK' | 'OUT_OF_STOCK';
  reason: string;
}

interface ReorderBookingCheck {
  booking: OrderRecord['bookings'][number];
  oldPrice: number | null;
  livePrice: number | null;
  liveService: PetService | null;
  liveBranch: Branch | null;
  status: 'OK' | 'PRICE_CHANGED' | 'SLOT_FULL' | 'SLOT_PAST' | 'UNAVAILABLE';
  reason: string;
}

interface ReorderCheckState {
  cart: CartItem[];
  order: OrderRecord;
  products: ReorderProductCheck[];
  bookings: ReorderBookingCheck[];
}

function formatHoldCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function AccountOrdersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const addProduct = useCartStore((s) => s.addProduct);
  const addBooking = useCartStore((s) => s.addBooking);
  const setDeliveryMethod = useCartStore((s) => s.setDeliveryMethod);
  const setPickupBranchId = useCartStore((s) => s.setPickupBranchId);

  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [refundConfirmTarget, setRefundConfirmTarget] = useState<OrderRecord | null>(null);
  const [reorderCheck, setReorderCheck] = useState<ReorderCheckState | null>(null);
  const [reorderingOrderId, setReorderingOrderId] = useState<string | null>(null);
  const [continuingOrderId, setContinuingOrderId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ReviewModalTarget | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) {
      setSearch(q);
    }
  }, [searchParams]);

  const { data: orders = [], isLoading, dataUpdatedAt } = useQuery({
    queryKey: ['my-orders', user?.id],
    refetchInterval: 20000,
    queryFn: () => orderService.getMyOrders(),
    enabled: Boolean(user),
  });

  const hasActivePendingVnpay = useMemo(
    () =>
      orders.some(
        (ord) =>
          ord.status === 'PENDING_PAYMENT' &&
          (ord.paymentMethod ?? 'VNPAY') === 'VNPAY' &&
          getRemainingHoldSeconds(ord, nowMs, dataUpdatedAt) > 0
      ),
    [orders, nowMs, dataUpdatedAt]
  );

  useEffect(() => {
    if (!hasActivePendingVnpay) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasActivePendingVnpay]);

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
    queryFn: () => catalogService.completeCatalog(),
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
      toast.success(
        updated.refundStatus === 'PENDING'
          ? `Đã hủy đơn #${updated.orderCode} và chuyển thanh toán sang Chờ xác nhận hoàn tiền.`
          : `Đã hủy đơn hàng #${updated.orderCode}.`
      );
      setCancelTarget(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể hủy đơn hàng.'),
  });

  const confirmRefundMutation = useMutation({
    mutationFn: (orderId: string) => orderService.confirmRefundSimulated(orderId),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);
      toast.success(`Đã xác nhận nhận tiền hoàn mô phỏng cho đơn #${updated.orderCode}.`);
      setRefundConfirmTarget(null);
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Không thể xác nhận hoàn tiền.'),
  });

  const handleContinuePayment = async (order: OrderRecord) => {
    if (continuingOrderId) return;
    setContinuingOrderId(order.orderId);
    try {
      const res = await orderService.continuePayment(order.orderId);
      const targetUrl = new URL(res.vnpayPaymentUrl, window.location.origin);
      if (targetUrl.origin === window.location.origin) {
        window.location.href = targetUrl.pathname + targetUrl.search + targetUrl.hash;
      } else {
        window.location.href = targetUrl.href;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tiếp tục thanh toán đơn hàng.');
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    } finally {
      setContinuingOrderId(null);
    }
  };

  const applyCheckedReorderToCart = (state: ReorderCheckState, destination: 'CART' | 'BOOKING') => {
    if (state.cart !== useCartStore.getState().items) {
      setReorderCheck(null);
      toast.info('Giỏ hàng vừa thay đổi. Vui lòng kiểm tra lại đơn.');
      return;
    }
    const validProducts = state.products.filter((p) => p.addedQty > 0 && p.liveProduct);
    const validBookings = state.bookings.filter(
      (b) => (b.status === 'OK' || b.status === 'PRICE_CHANGED') && b.liveService && b.liveBranch
        && !hasBookingInCart(b.booking, state.cart)
    );

    for (const p of validProducts) {
      const liveProd = p.liveProduct!;
      addProduct(
        {
          productId: liveProd.id,
          slug: liveProd.slug,
          name: liveProd.name,
          imageUrl: liveProd.imageUrl,
          unitPrice: liveProd.price,
          quantity: p.addedQty,
          comboId: p.comboId,
        },
        getPurchasableStock(liveProd)
      );
    }

    for (const b of validBookings) {
      addBooking({
        serviceId: b.liveService!.id,
        serviceSlug: b.liveService!.slug,
        serviceName: b.liveService!.name,
        imageUrl: b.liveService!.imageUrl,
        branchId: b.liveBranch!.id,
        branchName: b.liveBranch!.name,
        bookingDate: b.booking.bookingDate,
        startTime: b.booking.startTime,
        endTime: b.booking.endTime,
        unitPrice: b.liveService!.price,
        petInfo: {
          petName: b.booking.petName,
          petType: b.booking.petType ?? 'DOG',
          weightKg: Number(b.booking.petWeightKg ?? 5),
          notes: b.booking.petNotes ?? undefined,
        },
      });
    }

    if (!state.cart.length) {
      setDeliveryMethod(state.order.deliveryMethod);
      if (validBookings[0]?.liveBranch) setPickupBranchId(validBookings[0].liveBranch.id);
    }

    setReorderCheck(null);
    setDetailOrderId(null);

    if (destination === 'BOOKING') {
      const nextBk = state.bookings.find(
        (b) => b.status === 'SLOT_FULL' || b.status === 'SLOT_PAST' || b.status === 'UNAVAILABLE'
      );
      const q = new URLSearchParams();
      if (nextBk?.booking.serviceId) q.set('serviceId', nextBk.booking.serviceId);
      if (nextBk?.booking.branchId) q.set('branchId', nextBk.booking.branchId);
      if (validProducts.length > 0) {
        toast.info('Đã thêm các sản phẩm còn hàng vào giỏ. Vui lòng chọn khung giờ dịch vụ mới.');
      }
      navigate(`${ROUTES.BOOKING}${q.toString() ? `?${q.toString()}` : ''}`);
      return;
    }

    const totalAdded = validProducts.length + validBookings.length;
    if (totalAdded > 0) {
      toast.success(`Đã đưa ${totalAdded} mục hợp lệ từ đơn #${state.order.orderCode} vào giỏ hàng!`);
    }
    navigate(ROUTES.CART);
  };

  const handleReorder = async (order: OrderRecord) => {
    if ((order.productItems.length === 0 && order.bookings.length === 0) || reorderingOrderId) return;
    setReorderingOrderId(order.orderId);
    try {
      const cart = useCartStore.getState().items;
      const [catalog, services, branches, combos] = await Promise.all([
        order.productItems.length > 0 ? catalogService.completeCatalog() : Promise.resolve(null),
        order.bookings.length > 0 ? catalogService.getServices() : Promise.resolve([]),
        order.bookings.length > 0 ? branchService.getBranches() : Promise.resolve([]),
        order.productItems.some(p => p.comboId) || cart.some(p => p.kind === 'PRODUCT' && p.comboId)
          ? catalogService.getCombos() : Promise.resolve([]),
      ]);

      const liveProdMap = new Map((catalog?.items ?? []).map((p) => [p.id, p]));
      const liveSrvMap = new Map(services.map((s) => [s.id, s]));
      const liveBranchMap = new Map(branches.map((b) => [b.id, b]));

      const vnNow = toVnClockParts(new Date().toISOString());
      const todayIso = vnNow.dateStr;
      const nowTime = vnNow.dateTimeKey.slice(11, 16);

      const bookingChecks: ReorderBookingCheck[] = [];
      const slotCache = new Map<string, Awaited<ReturnType<typeof branchService.getTimeSlots>>>();

      for (const bk of order.bookings) {
        const liveSrv = bk.serviceId ? liveSrvMap.get(bk.serviceId) ?? null : null;
        const liveBranch = bk.branchId ? liveBranchMap.get(bk.branchId) ?? null : null;

        if (!liveSrv || !liveBranch || !liveBranch.servicesAvailable.includes(liveSrv.id)) {
          bookingChecks.push({
            booking: bk,
            oldPrice: bk.unitPrice ?? null,
            livePrice: liveSrv?.price ?? null,
            liveService: liveSrv,
            liveBranch,
            status: 'UNAVAILABLE',
            reason: 'Dịch vụ hoặc chi nhánh không còn hỗ trợ lịch này',
          });
          continue;
        }

        const isPastDate =
          bk.bookingDate < todayIso || (bk.bookingDate === todayIso && bk.startTime <= nowTime);
        if (isPastDate) {
          bookingChecks.push({
            booking: bk,
            oldPrice: bk.unitPrice ?? null,
            livePrice: liveSrv.price,
            liveService: liveSrv,
            liveBranch,
            status: 'SLOT_PAST',
            reason: `Khung giờ ${bk.startTime} ngày ${formatDateVi(bk.bookingDate)} đã qua`,
          });
          continue;
        }

        const slotKey = `${liveBranch.id}|${liveSrv.id}|${bk.bookingDate}`;
        let daySlots = slotCache.get(slotKey);
        if (!daySlots) {
          try {
            daySlots = await branchService.getTimeSlots(liveBranch.id, liveSrv.id, bk.bookingDate);
          } catch {
            daySlots = [];
          }
          slotCache.set(slotKey, daySlots);
        }

        const matchedSlot = daySlots.find((s) => s.startTime === bk.startTime);
        if (!matchedSlot || !matchedSlot.available || matchedSlot.isPast) {
          bookingChecks.push({
            booking: bk,
            oldPrice: bk.unitPrice ?? null,
            livePrice: liveSrv.price,
            liveService: liveSrv,
            liveBranch,
            status: 'SLOT_FULL',
            reason: `Khung giờ ${bk.startTime} ngày ${formatDateVi(bk.bookingDate)} đã hết chỗ`,
          });
          continue;
        }

        if (typeof bk.unitPrice === 'number' && liveSrv.price !== bk.unitPrice) {
          bookingChecks.push({
            booking: bk,
            oldPrice: bk.unitPrice,
            livePrice: liveSrv.price,
            liveService: liveSrv,
            liveBranch,
            status: 'PRICE_CHANGED',
            reason: `Giá dịch vụ cập nhật ${formatCurrency(bk.unitPrice)} → ${formatCurrency(liveSrv.price)}`,
          });
          continue;
        }

        bookingChecks.push({
          booking: bk,
          oldPrice: bk.unitPrice ?? liveSrv.price,
          livePrice: liveSrv.price,
          liveService: liveSrv,
          liveBranch,
          status: 'OK',
          reason: `Còn chỗ (${bk.startTime} ${formatDateVi(bk.bookingDate)})`,
        });
      }

      const products = planReorderProducts(order.productItems, cart, combos, id => {
        const live = liveProdMap.get(id);
        return live ? getPurchasableStock(live) : 0;
      });
      const productChecks = products.map<ReorderProductCheck>(({ item, combo, matched, addedQty }) => {
        const live = liveProdMap.get(item.productId) ?? null;
        const hasService = combo && bookingChecks.some(b => b.booking.serviceId === combo.serviceId
          && (b.status === 'OK' || b.status === 'PRICE_CHANGED'));
        const comboNotice = !item.comboId ? undefined
          : !combo ? 'Combo không còn áp dụng. Sản phẩm sẽ tính theo giá bán lẻ.'
          : !hasService ? 'Chọn lại lịch dịch vụ phù hợp để hưởng ưu đãi Combo.'
          : `Giá Combo hiện tại ${formatCurrency(combo.comboPrice)}. Giỏ hàng sẽ áp dụng ưu đãi tốt hơn.`;
        const base = {
          productId: item.productId, name: live?.name ?? item.name, matched, addedQty,
          comboId: combo?.id, comboNotice, oldPrice: item.unitPrice,
          livePrice: live?.price ?? null, liveProduct: live,
        };
        if (!live || !getPurchasableStock(live)) {
          return { ...base, status: 'OUT_OF_STOCK', reason: live ? 'Hết hàng hoặc hết suất Flash Sale' : 'Đã ngừng kinh doanh' };
        }
        if (matched + addedQty < item.quantity) {
          return { ...base, status: 'PARTIAL_STOCK', reason: `Chỉ có thể thêm ${addedQty}/${item.quantity - matched} sản phẩm còn thiếu` };
        }
        if (live.price !== item.unitPrice) {
          return { ...base, status: 'PRICE_CHANGED', reason: `Giá cũ ${formatCurrency(item.unitPrice)}` };
        }
        return { ...base, status: 'OK', reason: matched ? `Đã có ${matched} trong giỏ` : 'Còn hàng' };
      });
      const checkState: ReorderCheckState = { order, products: productChecks, bookings: bookingChecks, cart };
      const hasIssue = productChecks.some(p => p.status !== 'OK' || p.comboNotice)
        || bookingChecks.some(b => b.status !== 'OK');
      const alreadyPresent = products.every(p => p.matched === p.item.quantity)
        && bookingChecks.every(b => hasBookingInCart(b.booking, cart));
      if (alreadyPresent && !hasIssue) {
        navigate(ROUTES.CART);
        return;
      }
      if (hasIssue || bookingChecks.length || cart.length) {
        setReorderCheck(checkState);
        return;
      }

      applyCheckedReorderToCart(checkState, 'CART');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể kiểm tra giá, tồn kho và khung giờ để đặt lại.');
    } finally {
      setReorderingOrderId(null);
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

  const detailOrder = useMemo(
    () => (detailOrderId ? orders.find((o) => o.orderId === detailOrderId) ?? null : null),
    [detailOrderId, orders]
  );

  return (
    <div className="space-y-4">
      <SeoHead
        title="Đơn hàng của tôi"
        description="Theo dõi trạng thái đơn hàng & hóa đơn điện tử Beokie PetCare."
        noIndex
      />

      <section
        aria-label="Danh sách đơn hàng của tôi"
        className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm"
      >
        <header className="space-y-3.5 border-b border-surface-border bg-white px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-surface-subtle text-ink">
                <ShoppingBag className="size-4" aria-hidden="true" />
              </span>
              <h1 className="font-serif text-xl font-semibold tracking-tight text-ink">
                Đơn hàng của tôi
              </h1>
              {!isLoading && (
                <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted tabular-nums">
                  {orders.length} đơn
                </span>
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-3 w-4 h-4 text-zinc-400" />
              <Input
                id="my-orders-search"
                name="orderCode"
                aria-label="Tìm theo mã đơn hàng, tên sản phẩm hoặc dịch vụ"
                placeholder="Tìm mã đơn (#PC...), sản phẩm..."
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

          <div className="hidden gap-1.5 overflow-x-auto no-scrollbar border-t border-surface-border pt-3 pb-0.5 sm:flex sm:flex-wrap sm:overflow-visible sm:pb-0">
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
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 grid size-11 place-items-center rounded-full border border-surface-border bg-surface-subtle text-ink-muted">
              <ShoppingBag className="size-5" aria-hidden="true" />
            </div>
            <p className="font-heading text-sm font-semibold text-ink">
              {orders.length === 0 ? 'Bạn chưa có đơn hàng nào' : 'Không tìm thấy đơn hàng phù hợp'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted leading-relaxed">
              {orders.length === 0
                ? 'Đặt lịch Spa đầu tiên hoặc mua thức ăn, phụ kiện chính hãng để trải nghiệm ưu đãi O2O.'
                : 'Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm.'}
            </p>
            {orders.length === 0 && (
              <Link
                to={ROUTES.PRODUCTS}
                className="mt-4 inline-flex min-h-9 items-center justify-center rounded-full bg-primary px-5 py-1.5 font-heading text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
              >
                Khám phá sản phẩm
              </Link>
            )}
          </div>
        ) : (
          <>
            <ul className="max-h-[min(40rem,70dvh)] overflow-y-auto divide-y divide-surface-border petcare-scrollbar">
              {filtered.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status];
                const isOrderPaid = paid(order);
                const primaryProduct = order.productItems[0] ?? null;
                const primaryBooking = order.bookings[0] ?? null;
                const totalEntries = order.productItems.length + order.bookings.length;
                const extraCount = Math.max(0, totalEntries - 1);

                const previewTitle = primaryProduct
                  ? primaryProduct.name
                  : primaryBooking
                    ? `${primaryBooking.serviceName} · Bé ${primaryBooking.petName}`
                    : `Đơn hàng #${order.orderCode}`;

                const fallbackProd = primaryProduct
                  ? productMetaById.get(primaryProduct.productId)
                  : undefined;
                const fallbackSrv = primaryBooking?.serviceId
                  ? serviceMetaById.get(primaryBooking.serviceId)
                  : undefined;
                const previewImage = primaryProduct
                  ? resolveImageUrl(primaryProduct.imageUrl || fallbackProd?.imageUrl)
                  : resolveImageUrl(
                      primaryBooking?.serviceImageUrl || fallbackSrv?.imageUrl,
                      '/images/srv-grooming-korean.webp'
                    );

                const summaryParts: string[] = [];
                if (order.productItems.length > 0) {
                  summaryParts.push(`${order.productItems.length} sản phẩm`);
                }
                if (order.bookings.length > 0) {
                  summaryParts.push(`${order.bookings.length} lịch hẹn`);
                }

                const previewSubline =
                  totalEntries > 1
                    ? `Gồm ${summaryParts.join(' · ')}`
                    : primaryBooking
                      ? `${primaryBooking.branchName} · ${formatDateVi(primaryBooking.bookingDate)} (${primaryBooking.startTime})`
                      : `Số lượng ×${primaryProduct?.quantity ?? 1} · ${
                          order.deliveryMethod === 'PICKUP_AT_BRANCH'
                            ? 'Nhận tại chi nhánh'
                            : 'Giao tận nơi'
                        }`;

                const hasConfirmedBooking = order.bookings.some((b) => b.status === 'CONFIRMED');
                const remainingHold = getRemainingHoldSeconds(order, nowMs, dataUpdatedAt);
                const canContinuePay = canContinueVnpayPayment(order, nowMs, dataUpdatedAt);
                const expiredHold = isExpiredPendingOrder(order, nowMs, dataUpdatedAt);
                const canConfirmRefund = user?.role === 'CUSTOMER' && canConfirmSimulatedRefund(order);
                const canReorderOrder =
                  (order.productItems.length > 0 || order.bookings.length > 0) &&
                  (order.status === 'FAILED' || order.status === 'CANCELLED' || expiredHold);
                const canBuyAgain =
                  order.productItems.length > 0 && order.status === 'COMPLETED';
                const canCancelCard = canCancelOrder(order) && !expiredHold;

                return (
                  <li key={order.orderId} className="bg-white transition-colors hover:bg-surface-subtle/40">
                    <div className="px-4 py-4 sm:px-6 space-y-3">
                      {/* Top Header Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs sm:text-sm font-bold text-ink">
                            #{order.orderCode}
                          </span>
                          <Badge variant={statusMeta.variant}>
                            {expiredHold && order.status === 'PENDING_PAYMENT' ? 'Đã hết hạn giữ chỗ' : orderLabel(order)}
                          </Badge>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
                              isOrderPaid
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : order.refundStatus === 'REFUNDED'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : order.status === 'CANCELLED' || order.status === 'FAILED'
                                    ? order.refundStatus === 'PENDING'
                                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                                      : 'border-zinc-200 bg-zinc-100 text-zinc-600'
                                    : 'border-amber-200 bg-amber-50 text-amber-800'
                            )}
                          >
                            {paymentLabel(order)}
                          </span>
                          {canContinuePay && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                              <Clock className="size-3" aria-hidden="true" />
                              Giữ chỗ {formatHoldCountdown(remainingHold)}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-ink-muted tabular-nums">
                          {formatDateTimeVi(order.createdAt)}
                        </span>
                      </div>

                      {/* Clickable Compact Summary Row */}
                      <button
                        type="button"
                        onClick={() => setDetailOrderId(order.orderId)}
                        className="group flex w-full items-center gap-3.5 rounded-xl border border-surface-border/80 bg-surface-subtle/35 p-3 text-left transition-colors hover:border-surface-strong hover:bg-surface-subtle/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <div className="relative size-14 sm:size-16 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-white">
                          <img
                            src={previewImage}
                            alt={previewTitle}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                          {extraCount > 0 && (
                            <span className="absolute bottom-1 right-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                              +{extraCount}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <h2 className="truncate font-heading text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                              {previewTitle}
                            </h2>
                            <ChevronRight
                              className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="truncate text-xs text-ink-muted">{previewSubline}</p>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="text-[11px] text-ink-muted">Tổng thanh toán</div>
                          <div className="font-heading text-sm sm:text-base font-bold text-primary tabular-nums whitespace-nowrap">
                            {formatCurrency(order.totalAmount)}
                          </div>
                        </div>
                      </button>

                      {/* Compact Bottom Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                          <span className="inline-flex items-center gap-1">
                            <CreditCard className="size-3 shrink-0" aria-hidden="true" />
                            {paymentNames[order.paymentMethod ?? 'VNPAY']}
                          </span>
                          {order.discountAmount > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <Tag className="size-3 shrink-0" aria-hidden="true" />
                              Giảm {formatCurrency(order.discountAmount)}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {hasConfirmedBooking && (
                            <Link
                              to={ROUTES.ACCOUNT_BOOKINGS}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-surface-strong bg-white px-3 text-xs font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
                            >
                              <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                              Vé QR
                            </Link>
                          )}
                          {canContinuePay && (
                            <Button
                              variant="cta"
                              size="sm"
                              isLoading={continuingOrderId === order.orderId}
                              onClick={() => void handleContinuePayment(order)}
                            >
                              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" /> Tiếp tục thanh toán
                            </Button>
                          )}
                          {canConfirmRefund && (
                            <Button
                              variant="cta"
                              size="sm"
                              onClick={() => setRefundConfirmTarget(order)}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Xác nhận đã nhận tiền hoàn (mô phỏng)
                            </Button>
                          )}
                          {(canReorderOrder || canBuyAgain) && (
                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={reorderingOrderId === order.orderId}
                              onClick={() => void handleReorder(order)}
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> {canReorderOrder ? 'Đặt lại' : 'Mua lại'}
                            </Button>
                          )}
                          {canCancelCard && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-700 hover:bg-red-50"
                              onClick={() => setCancelTarget(order)}
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Hủy đơn
                            </Button>
                          )}
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setDetailOrderId(order.orderId)}
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Xem chi tiết
                          </Button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="flex items-center justify-between border-t border-surface-border bg-surface-subtle/40 px-4 py-2.5 text-[11px] text-ink-muted sm:px-6">
              <span className="tabular-nums">Hiển thị {filtered.length} đơn hàng</span>
              {filtered.length > 3 && <span>Cuộn xuống để xem các đơn hàng khác</span>}
            </footer>
          </>
        )}
      </section>

      {/* Full Order Details Modal */}
      <Modal
        open={
          Boolean(detailOrder) &&
          !invoiceOrder &&
          !cancelTarget &&
          !refundConfirmTarget &&
          !reorderCheck &&
          !reviewTarget
        }
        onClose={() => setDetailOrderId(null)}
        title={detailOrder ? `Chi tiết đơn hàng #${detailOrder.orderCode}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {detailOrder &&
          (() => {
            const isOrderPaid = paid(detailOrder);
            const detailRemainingHold = getRemainingHoldSeconds(detailOrder, nowMs, dataUpdatedAt);
            const detailCanContinuePay = canContinueVnpayPayment(detailOrder, nowMs, dataUpdatedAt);
            const detailExpiredHold = isExpiredPendingOrder(detailOrder, nowMs, dataUpdatedAt);
            const detailCanConfirmRefund = user?.role === 'CUSTOMER' && canConfirmSimulatedRefund(detailOrder);
            const detailCanReorder =
              (detailOrder.productItems.length > 0 || detailOrder.bookings.length > 0) &&
              (detailOrder.status === 'FAILED' || detailOrder.status === 'CANCELLED' || detailExpiredHold);
            const detailCanBuyAgain =
              detailOrder.productItems.length > 0 && detailOrder.status === 'COMPLETED';
            const canCancel = canCancelOrder(detailOrder) && !detailExpiredHold;
            const canReviewOrder =
              isOrderPaid &&
              (detailOrder.fulfillmentStatus === 'DELIVERED' || detailOrder.status === 'COMPLETED');

            return (
              <div className="space-y-5 text-xs sm:text-sm">
                {/* Meta summary */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-subtle/60 p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={ORDER_STATUS_META[detailOrder.status].variant}>
                      {detailExpiredHold && detailOrder.status === 'PENDING_PAYMENT'
                        ? 'Đã hết hạn giữ chỗ'
                        : orderLabel(detailOrder)}
                    </Badge>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
                        isOrderPaid || detailOrder.refundStatus === 'REFUNDED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : detailOrder.refundStatus === 'PENDING'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : detailOrder.status === 'CANCELLED' || detailOrder.status === 'FAILED'
                              ? 'border-zinc-200 bg-zinc-100 text-zinc-600'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                      )}
                    >
                      {paymentLabel(detailOrder)}
                    </span>
                    {detailCanContinuePay && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                        <Clock className="size-3" aria-hidden="true" />
                        Còn {formatHoldCountdown(detailRemainingHold)} giữ chỗ
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <CreditCard className="size-3.5" aria-hidden="true" />
                      {paymentNames[detailOrder.paymentMethod ?? 'VNPAY']}
                    </span>
                    {detailOrder.productItems.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        {detailOrder.deliveryMethod === 'PICKUP_AT_BRANCH' ? (
                          <>
                            <Store className="size-3.5" aria-hidden="true" /> Nhận tại chi nhánh
                          </>
                        ) : (
                          <>
                            <Truck className="size-3.5" aria-hidden="true" /> Giao tận nơi
                          </>
                        )}
                      </span>
                    )}
                    <span className="tabular-nums">{formatDateTimeVi(detailOrder.createdAt)}</span>
                  </div>
                </div>

                {detailOrder.shippingAddress && (
                  <div className="rounded-xl border border-surface-border bg-white px-3.5 py-2.5 text-xs text-ink-muted">
                    Địa chỉ nhận hàng: <strong className="text-ink">{detailOrder.shippingAddress}</strong>
                  </div>
                )}

                {/* Product Items */}
                {detailOrder.productItems.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        <ShoppingBag className="size-3.5 text-primary" aria-hidden="true" />
                        Sản phẩm ({detailOrder.productItems.length})
                      </span>
                      {detailOrder.fulfillmentStatus &&
                        matchesOrderStatus(detailOrder, 'PROCESSING') && (
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                            {deliveryLabels[detailOrder.fulfillmentStatus]}
                          </span>
                        )}
                    </div>

                    <div className="divide-y divide-surface-border rounded-xl border border-surface-border bg-white overflow-hidden">
                      {detailOrder.productItems.map((item, idx) => {
                        const fallback = productMetaById.get(item.productId);
                        const slug = item.slug || fallback?.slug || null;
                        const imageSrc = resolveImageUrl(item.imageUrl || fallback?.imageUrl);
                        const detailHref = slug ? routeHelpers.productDetail(slug) : null;
                        const existingReview = canReviewOrder
                          ? findReviewForOrderItem(detailOrder.orderId, 'PRODUCT', item.productId)
                          : null;

                        const thumb = (
                          <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-surface-border bg-surface-subtle">
                            <img src={imageSrc} alt={item.name} className="size-full object-cover" />
                            <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[10px] font-bold text-white">
                              ×{item.quantity}
                            </span>
                          </div>
                        );

                        return (
                          <div
                            key={`${item.productId}-${idx}`}
                            className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            {detailHref ? (
                              <Link
                                to={detailHref}
                                onClick={() => setDetailOrderId(null)}
                                className="group flex min-w-0 flex-1 items-center gap-3"
                              >
                                {thumb}
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <h3 className="line-clamp-2 text-xs sm:text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                                    {item.name}
                                  </h3>
                                  <div className="text-xs text-ink-muted tabular-nums">
                                    {formatCurrency(item.unitPrice)} × {item.quantity}
                                  </div>
                                </div>
                              </Link>
                            ) : (
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                {thumb}
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <h3 className="line-clamp-2 text-xs sm:text-sm font-semibold text-ink">
                                    {item.name}
                                  </h3>
                                  <div className="text-xs text-ink-muted tabular-nums">
                                    {formatCurrency(item.unitPrice)} × {item.quantity}
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                              <span className="font-heading text-sm font-bold text-ink tabular-nums whitespace-nowrap">
                                {formatCurrency(item.unitPrice * item.quantity)}
                              </span>
                              {canReviewOrder && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReviewTarget({
                                      orderId: detailOrder.orderId,
                                      orderCode: detailOrder.orderCode,
                                      targetType: 'PRODUCT',
                                      targetId: item.productId,
                                      targetName: item.name,
                                      existingReview,
                                    })
                                  }
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                                    existingReview
                                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500'
                                      : 'border-primary bg-white text-primary hover:bg-primary hover:text-white'
                                  )}
                                >
                                  {existingReview ? (
                                    <>
                                      <Eye className="size-3" aria-hidden="true" /> Xem đánh giá
                                    </>
                                  ) : (
                                    <>
                                      <Star className="size-3" aria-hidden="true" /> Đánh giá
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
                {detailOrder.bookings.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        <CalendarCheck className="size-3.5 text-primary" aria-hidden="true" />
                        Dịch vụ đặt lịch ({detailOrder.bookings.length})
                      </span>
                      <Link
                        to={ROUTES.ACCOUNT_BOOKINGS}
                        onClick={() => setDetailOrderId(null)}
                        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors"
                      >
                        <QrCode className="size-3.5" aria-hidden="true" />
                        Mở vé QR Check-in
                      </Link>
                    </div>

                    <div className="divide-y divide-surface-border rounded-xl border border-surface-border bg-white overflow-hidden">
                      {detailOrder.bookings.map((bk) => {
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
                            ? findReviewForOrderItem(detailOrder.orderId, 'SERVICE', bk.serviceId)
                            : null;

                        const thumb = (
                          <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-surface-border bg-surface-subtle">
                            <img
                              src={serviceImageSrc}
                              alt={bk.serviceName}
                              className="size-full object-cover"
                            />
                          </div>
                        );

                        const body = (
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="text-xs sm:text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                                {bk.serviceName}
                              </h3>
                              <span className="inline-flex items-center gap-1 rounded-full border border-surface-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-body">
                                <PawPrint className="size-3 text-primary" aria-hidden="true" />
                                Bé {bk.petName}
                              </span>
                              <Badge variant={bookingStatus.variant}>{bookingStatus.label}</Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-muted">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3" aria-hidden="true" />
                                {bk.branchName}
                              </span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarClock className="size-3" aria-hidden="true" />
                                {formatDateVi(bk.bookingDate)} · {bk.startTime} - {bk.endTime}
                              </span>
                            </div>
                          </div>
                        );

                        return (
                          <div
                            key={bk.bookingId}
                            className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            {detailHref ? (
                              <Link
                                to={detailHref}
                                onClick={() => setDetailOrderId(null)}
                                className="group flex min-w-0 flex-1 items-center gap-3"
                              >
                                {thumb}
                                {body}
                              </Link>
                            ) : (
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                {thumb}
                                {body}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                              {typeof bk.unitPrice === 'number' && (
                                <span className="font-heading text-sm font-bold text-ink tabular-nums whitespace-nowrap">
                                  {formatCurrency(bk.unitPrice)}
                                </span>
                              )}
                              {canReviewBooking && bk.serviceId && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReviewTarget({
                                      orderId: detailOrder.orderId,
                                      orderCode: detailOrder.orderCode,
                                      targetType: 'SERVICE',
                                      targetId: bk.serviceId!,
                                      targetName: bk.serviceName,
                                      existingReview,
                                    })
                                  }
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer shrink-0',
                                    existingReview
                                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500'
                                      : 'border-primary bg-white text-primary hover:bg-primary hover:text-white'
                                  )}
                                >
                                  {existingReview ? (
                                    <>
                                      <Eye className="size-3" aria-hidden="true" /> Xem đánh giá
                                    </>
                                  ) : (
                                    <>
                                      <Star className="size-3" aria-hidden="true" /> Đánh giá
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

                {/* Totals breakdown */}
                <div className="space-y-1.5 rounded-xl border border-surface-border bg-surface-subtle/40 p-3.5 text-xs sm:text-sm">
                  <div className="flex justify-between text-ink-muted">
                    <span>Tạm tính</span>
                    <span className="tabular-nums">{formatCurrency(detailOrder.subtotal)}</span>
                  </div>
                  {detailOrder.discountAmount > 0 && (
                    <div className="flex justify-between font-medium text-emerald-700">
                      <span>
                        Giảm giá{' '}
                        {detailOrder.voucherCode
                          ? detailOrder.productItems.length > 0 && detailOrder.bookings.length > 0
                            ? `(gồm mã ${detailOrder.voucherCode} & ưu đãi O2O)`
                            : `(${detailOrder.voucherCode})`
                          : ''}
                      </span>
                      <span className="tabular-nums">-{formatCurrency(detailOrder.discountAmount)}</span>
                    </div>
                  )}
                  {detailOrder.productItems.length > 0 &&
                    detailOrder.deliveryMethod === 'HOME_DELIVERY' && (
                      <div className="flex justify-between text-ink-muted">
                        <span>Phí vận chuyển</span>
                        <span className="tabular-nums">
                          {detailOrder.shippingFee === 0
                            ? 'Miễn phí'
                            : formatCurrency(detailOrder.shippingFee)}
                        </span>
                      </div>
                    )}
                  <div className="flex justify-between border-t border-surface-border pt-2 font-heading text-base font-bold text-ink">
                    <span>Tổng thanh toán</span>
                    <span className="text-primary tabular-nums">
                      {formatCurrency(detailOrder.totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Refund status / Sandbox confirm callout */}
                {detailOrder.paymentMethod === 'VNPAY' && detailOrder.refundStatus && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3.5 text-xs text-amber-950 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {detailOrder.refundStatus === 'PENDING'
                          ? 'Chờ xác nhận hoàn tiền (VNPay Sandbox)'
                          : 'Đã hoàn tiền (mô phỏng VNPay Sandbox)'}
                      </span>
                      {detailCanConfirmRefund && (
                        <Button
                          variant="cta"
                          size="sm"
                          onClick={() => setRefundConfirmTarget(detailOrder)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Xác nhận đã nhận tiền hoàn (mô phỏng)
                        </Button>
                      )}
                    </div>
                    <p className="text-amber-900 leading-relaxed">
                      {detailOrder.refundStatus === 'PENDING'
                        ? 'Chỉ chủ đơn hàng mới có nút xác nhận hoàn tiền mô phỏng trên Sandbox. Thao tác chỉ cập nhật trạng thái đơn, không chuyển tiền thật và không hoàn tồn kho lần nữa.'
                        : 'Bạn đã xác nhận hoàn tiền mô phỏng cho giao dịch này.'}
                    </p>
                  </div>
                )}

                {/* Modal Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                  <div>
                    {canCancel && (
                      <Button variant="ghost" size="sm" onClick={() => setCancelTarget(detailOrder)}>
                        <XCircle className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                        <span className="text-red-600">Hủy đơn hàng</span>
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isOrderPaid && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenInvoice(detailOrder)}
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Xem / In hóa đơn
                      </Button>
                    )}
                    {detailCanContinuePay && (
                      <Button
                        variant="cta"
                        size="sm"
                        isLoading={continuingOrderId === detailOrder.orderId}
                        onClick={() => void handleContinuePayment(detailOrder)}
                      >
                        <CreditCard className="w-3.5 h-3.5" aria-hidden="true" /> Tiếp tục thanh toán
                      </Button>
                    )}
                    {(detailCanReorder || detailCanBuyAgain) && (
                      <Button
                        variant={detailCanContinuePay ? 'secondary' : 'cta'}
                        size="sm"
                        isLoading={reorderingOrderId === detailOrder.orderId}
                        onClick={() => void handleReorder(detailOrder)}
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> {detailCanReorder ? 'Đặt lại' : 'Mua lại'}
                      </Button>
                    )}
                    <Button variant="secondary" size="sm" onClick={() => setDetailOrderId(null)}>
                      Đóng
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
      </Modal>

      {/* Electronic Invoice Modal */}
      <Modal
        open={Boolean(invoiceOrder)}
        onClose={() => setInvoiceOrder(null)}
        title={invoiceOrder ? `Chi tiết thanh toán #${invoiceOrder.orderCode}` : ''}
        maxWidthClass="max-w-xl"
      >
        {invoiceOrder && (
          <div className="invoice-print space-y-4 text-xs sm:text-sm">
            <h1 className="hidden text-lg font-bold tracking-tight text-[#162e48] print:block">Chi tiết thanh toán</h1>
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-surface-border bg-surface-subtle p-4">
              <div className="flex items-center gap-3">
                <img src="/icon-96.png" width={48} height={48} alt="" />
                <div>
                  <div className="text-base font-bold text-[#162e48]">Beokie PetCare</div>
                  <div className="font-mono text-xs font-semibold text-[#08796f]">#{invoiceOrder.orderCode}</div>
                </div>
              </div>
              <div className="text-right space-y-1">
                <Badge variant={ORDER_STATUS_META[invoiceOrder.status].variant}>
                  {orderLabel(invoiceOrder)}
                </Badge>
                <div className="text-xs text-ink-muted">{formatDateTimeVi(invoiceOrder.createdAt)}</div>
                <div className="text-xs font-semibold">{paymentLabel(invoiceOrder)} · {paymentNames[invoiceOrder.paymentMethod ?? 'VNPAY']}</div>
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
                    {bk.unitPrice != null && <strong className="whitespace-nowrap">{formatCurrency(bk.unitPrice)}</strong>}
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
              <div className="flex justify-between gap-3 border-t border-surface-border pt-2.5 font-heading text-base font-bold text-[#08796f]">
                <span>Tổng thanh toán</span>
                <span>{formatCurrency(invoiceOrder.totalAmount)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-surface-border pt-3 print:hidden">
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
            <p className="text-sm text-ink-body leading-relaxed">
              Bạn có chắc muốn hủy đơn hàng{' '}
              <strong className="font-mono text-ink">#{cancelTarget.orderCode}</strong>?
              {paid(cancelTarget) && (cancelTarget.paymentMethod ?? 'VNPAY') === 'VNPAY'
                ? ' Tồn kho sản phẩm và khung giờ dịch vụ sẽ được hoàn trả về hệ thống; trạng thái thanh toán chuyển sang Chờ xác nhận hoàn tiền để bạn xác nhận trên Sandbox.'
                : ' Tồn kho sản phẩm và khung giờ lịch hẹn (nếu có) sẽ được hoàn trả lại hệ thống.'}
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

      {/* Owner-only Simulated Sandbox Refund Confirm Modal */}
      <Modal
        open={Boolean(refundConfirmTarget)}
        onClose={() => setRefundConfirmTarget(null)}
        title="Xác nhận hoàn tiền mô phỏng (Sandbox)"
        maxWidthClass="max-w-md"
      >
        {refundConfirmTarget && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body leading-relaxed">
              Xác nhận bạn đã nhận khoản tiền hoàn mô phỏng cho đơn hàng{' '}
              <strong className="font-mono text-ink">#{refundConfirmTarget.orderCode}</strong> (
              <strong className="text-ink">{formatCurrency(refundConfirmTarget.totalAmount)}</strong>)?
            </p>
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              Thao tác này chỉ cập nhật trạng thái thanh toán sang <strong>Đã hoàn tiền</strong> trên môi trường VNPay Sandbox — không thực hiện chuyển tiền thật và không hoàn tồn kho lần nữa.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRefundConfirmTarget(null)}>
                Đóng
              </Button>
              <Button
                variant="cta"
                isLoading={confirmRefundMutation.isPending}
                onClick={() => confirmRefundMutation.mutate(refundConfirmTarget.orderId)}
              >
                Xác nhận đã nhận tiền hoàn (mô phỏng)
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reorder Check (Price, Stock & Booking Slot) Modal */}
      <Modal
        open={Boolean(reorderCheck)}
        onClose={() => setReorderCheck(null)}
        title={reorderCheck ? `Kiểm tra đặt lại đơn #${reorderCheck.order.orderCode}` : ''}
        maxWidthClass="max-w-lg"
      >
        {reorderCheck &&
          (() => {
            const validProductCount = reorderCheck.products.filter((p) => p.addedQty > 0).length;
            const validBookingCount = reorderCheck.bookings.filter(
              (b) => (b.status === 'OK' || b.status === 'PRICE_CHANGED')
                && !hasBookingInCart(b.booking, reorderCheck.cart)
            ).length;
            const hasInvalidSlot = reorderCheck.bookings.some(
              (b) => b.status === 'SLOT_FULL' || b.status === 'SLOT_PAST' || b.status === 'UNAVAILABLE'
            );
            const hasAnyValid = validProductCount > 0 || validBookingCount > 0;

            return (
              <div className="space-y-4 text-xs sm:text-sm">
                <p className="text-xs text-ink-muted leading-relaxed">
                  {reorderCheck.cart.length
                    ? 'Giữ nguyên giỏ hiện tại và chỉ thêm số lượng còn thiếu. Lịch đã có trong giỏ sẽ được giữ nguyên.'
                    : 'Kiểm tra giá, số lượng và lịch hẹn trước khi thêm vào giỏ.'}
                </p>

                {reorderCheck.products.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Sản phẩm
                    </div>
                    <ul className="divide-y divide-surface-border rounded-xl border border-surface-border bg-white overflow-hidden">
                      {reorderCheck.products.map((p, i) => (
                        <li key={i} className="flex items-start justify-between gap-3 p-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-ink">{p.name}</div>
                            <div
                              className={cn(
                                'text-xs',
                                p.status === 'OUT_OF_STOCK'
                                  ? 'text-red-700'
                                  : p.status === 'OK'
                                    ? 'text-emerald-700'
                                    : 'text-amber-800'
                              )}
                            >
                              {p.reason}
                            </div>
                            {p.comboNotice && <p className="text-xs text-amber-800">{p.comboNotice}</p>}
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <div className="font-semibold text-ink">{p.addedQty ? `+${p.addedQty}` : 'Không thêm'}</div>
                            {p.livePrice !== null && (
                              <div className="text-xs text-ink-muted">{formatCurrency(p.livePrice)}</div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {reorderCheck.bookings.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Lịch hẹn dịch vụ
                    </div>
                    <ul className="divide-y divide-surface-border rounded-xl border border-surface-border bg-white overflow-hidden">
                      {reorderCheck.bookings.map((b) => (
                        <li key={b.booking.bookingId} className="flex items-start justify-between gap-3 p-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-ink">
                              {b.booking.serviceName} · Bé {b.booking.petName}
                            </div>
                            <div
                              className={cn(
                                'text-xs flex items-center gap-1',
                                b.status === 'OK'
                                  ? 'text-emerald-700'
                                  : b.status === 'PRICE_CHANGED'
                                    ? 'text-amber-800'
                                    : 'text-red-700'
                              )}
                            >
                              {(b.status === 'SLOT_FULL' ||
                                b.status === 'SLOT_PAST' ||
                                b.status === 'UNAVAILABLE') && (
                                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{b.status === 'OK' && hasBookingInCart(b.booking, reorderCheck.cart) ? 'Đã có trong giỏ' : b.reason}</span>
                            </div>
                          </div>
                          {b.livePrice !== null && (
                            <span className="shrink-0 font-semibold text-ink tabular-nums">
                              {formatCurrency(b.livePrice)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2 border-t border-surface-border pt-3">
                  <Button variant="secondary" size="sm" onClick={() => setReorderCheck(null)}>
                    Đóng
                  </Button>
                  {!hasAnyValid && reorderCheck.cart.length > 0 && (
                    <Button variant="secondary" size="sm" onClick={() => navigate(ROUTES.CART)}>Xem giỏ hàng</Button>
                  )}
                  {hasInvalidSlot && (
                    <Button
                      variant={hasAnyValid ? 'secondary' : 'cta'}
                      size="sm"
                      onClick={() => applyCheckedReorderToCart(reorderCheck, 'BOOKING')}
                    >
                      Chọn khung giờ mới
                    </Button>
                  )}
                  {hasAnyValid && (
                    <Button
                      variant="cta"
                      size="sm"
                      onClick={() => applyCheckedReorderToCart(reorderCheck, 'CART')}
                    >
                      {reorderCheck.cart.length ? 'Thêm phần còn thiếu' : hasInvalidSlot ? 'Đưa mục hợp lệ vào giỏ' : 'Đưa vào giỏ hàng'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}
      </Modal>

      {/* Order Item Review Create / View / Edit / Delete Modal */}
      <OrderItemReviewModal target={reviewTarget} onClose={() => setReviewTarget(null)} />
    </div>
  );
}
