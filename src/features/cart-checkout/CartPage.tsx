'use client';

import { saleRefresh } from '@common/utils/discount';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarCheck, Check, MapPin, ShoppingBag, ShoppingCart, Tag, Trash2 } from 'lucide-react';
import { Link, useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  Input,
  QuantityInput,
  SeoHead,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import {
  calculateCartTotals,
  formatCurrency,
  formatDateVi,
  FREE_SHIPPING_THRESHOLD,
  getPurchasableStock,
  resolveImageUrl,
} from '@common/utils';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { orderService } from '@services/order.service';
import { useCartStore } from '@stores/cart.store';

export default function CartPage() {
  const navigate = useNavigate();
  const track = useTrackEvent();
  const {
    items,
    deliveryMethod,
    pickupBranchId,
    voucherCode,
    voucherDiscount,
    updateProductQuantity,
    syncCartWithCatalog,
    removeItem,
    setDeliveryMethod,
    setPickupBranchId,
    applyVoucher,
    clearVoucher,
  } = useCartStore();

  const [codeInput, setCodeInput] = useState(voucherCode ?? '');
  const [validating, setValidating] = useState(false);

  const { data: availableVouchers = [], isLoading: loadingVouchers } = useQuery({
    queryKey: ['available-vouchers'], staleTime: 0, refetchOnWindowFocus: true,
    queryFn: () => orderService.getAvailableVouchers(),
  });

  const { data: liveCatalog, isError: catalogFailed, refetch: reloadProducts } = useQuery({
    queryKey: ['cart-catalog-sync'],
    refetchInterval: q => saleRefresh(q.state.data?.items),
    refetchOnWindowFocus: true,
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 200 }),
    staleTime: 0,
  });

  const { data: liveServices } = useQuery({
    queryKey: ['services'],
    queryFn: () => catalogService.getServices(),
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
  });

  const { data: combos = [], isSuccess: combosLoaded } = useQuery({
    queryKey: ['combos'], staleTime: 0, refetchOnWindowFocus: true,
    queryFn: () => catalogService.getCombos(),
  });

  useEffect(() => {
    if (branches.length === 0) return;
    const matched = branches.find(
      (b) => b.id === pickupBranchId || (b as { code?: string }).code === pickupBranchId
    );
    const target = matched ?? branches[0];
    if (target && target.id !== pickupBranchId) {
      setPickupBranchId(target.id);
    }
  }, [branches, pickupBranchId, setPickupBranchId]);

  const bookingItems = items.filter((i) => i.kind === 'BOOKING');
  const productItems = items.filter((i) => i.kind === 'PRODUCT');
  const totals = calculateCartTotals(items, deliveryMethod, voucherDiscount, combos);
  const activeVoucherInfo = availableVouchers.find((v) => v.code === voucherCode);

  const liveProductMap = useMemo(
    () => new Map((liveCatalog?.items ?? []).map((p) => [p.id, p])),
    [liveCatalog?.items]
  );

  const liveServiceMap = useMemo(
    () => new Map((liveServices ?? []).map((s) => [s.id, s])),
    [liveServices]
  );

  const cartQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of productItems) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [productItems]);

  const catalogTruncated = Boolean(
    liveCatalog && liveCatalog.total > liveCatalog.items.length
  );

  const catalogIssues = useMemo(() => {
    if (!liveCatalog) return { hasBlockingIssue: false, hasStalePrice: false, messages: [] as string[] };
    let hasBlockingIssue = false;
    let hasStalePrice = false;
    const messages: string[] = [];

    for (const [productId, totalQty] of cartQtyByProductId.entries()) {
      const live = liveProductMap.get(productId);
      const sample = productItems.find((i) => i.productId === productId)!;
      if (!live) {
        if (!catalogTruncated) {
          hasBlockingIssue = true;
          messages.push(`"${sample.name}" đã ngừng kinh doanh.`);
        }
        continue;
      }
      const liveMax = getPurchasableStock(live);
      if (liveMax <= 0) {
        hasBlockingIssue = true;
        messages.push(`"${live.name}" hiện đã hết hàng hoặc hết suất Flash Sale.`);
      } else if (totalQty > liveMax) {
        hasBlockingIssue = true;
        messages.push(`"${live.name}" vượt số lượng khả dụng (chỉ còn ${liveMax}).`);
      }
    }

    for (const item of productItems) {
      if (combosLoaded && item.comboId && !combos.some(c => c.id === item.comboId && c.productId === item.productId)) {
        hasBlockingIssue = true;
        messages.push('Combo đã ngừng áp dụng. Đồng bộ giỏ hàng để mua lẻ.');
      }
      const live = liveProductMap.get(item.productId);
      if (live && live.price !== item.unitPrice) {
        hasStalePrice = true;
        messages.push(`Giá "${live.name}" đã cập nhật thành ${formatCurrency(live.price)}.`);
      }
    }

    if (liveServices && liveServices.length > 0) {
      for (const bk of bookingItems) {
        const liveSrv = liveServiceMap.get(bk.serviceId);
        if (!liveSrv) {
          hasBlockingIssue = true;
          messages.push(`Dịch vụ "${bk.serviceName}" không còn phục vụ.`);
        } else if (liveSrv.price !== bk.unitPrice) {
          hasStalePrice = true;
          messages.push(`Giá dịch vụ "${liveSrv.name}" đã cập nhật thành ${formatCurrency(liveSrv.price)}.`);
        }
      }
    }

    return { hasBlockingIssue, hasStalePrice, messages };
  }, [combos, combosLoaded, bookingItems, cartQtyByProductId, liveCatalog, liveProductMap, liveServiceMap, liveServices, productItems]);

  const hasOtherDiscount = totals.crossSellSavings > 0 || productItems.some(i => liveProductMap.get(i.productId)?.isFlashSale);

  useEffect(() => {
    if (!voucherCode || loadingVouchers) return;
    const rule = availableVouchers.find((v) => v.code === voucherCode);
    if (!rule) {
      // Private/hidden vouchers may not appear in public availableVouchers; revalidate against backend before clearing.
      let cancelled = false;
      const timer = window.setTimeout(() => {
        orderService
          .validateVoucher(voucherCode, totals.subtotal, hasOtherDiscount)
          .then((res) => {
            if (cancelled) return;
            if (!res.valid) {
              clearVoucher();
              setCodeInput('');
              toast.info(res.message || `Mã giảm giá ${voucherCode} hiện không còn hiệu lực.`);
              return;
            }
            const clamped = Math.min(
              res.discountAmount,
              Math.max(0, totals.subtotal - totals.crossSellSavings)
            );
            if (clamped !== voucherDiscount) {
              applyVoucher(res.code, clamped);
            }
          })
          .catch(() => {
            // Keep voucher intact on transient network failure; CheckoutPage revalidates on submit.
          });
      }, 250);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }
    if (hasOtherDiscount && rule.stackable === false) {
      clearVoucher();
      setCodeInput('');
      toast.info('Đã gỡ mã vì không áp dụng cùng ưu đãi khác.');
      return;
    }
    if (totals.subtotal < rule.minSubtotal) {
      clearVoucher();
      setCodeInput('');
      toast.info(
        `Đã tự động gỡ mã ${rule.code} vì tạm tính chưa đạt tối thiểu ${formatCurrency(rule.minSubtotal)}.`
      );
      return;
    }
    const maxAllowed = Math.max(0, totals.subtotal - totals.crossSellSavings);
    const rawRecomputed = rule.flatDiscount
      ? rule.flatDiscount
      : Math.min(
        Math.round((totals.subtotal * (rule.discountPercent ?? 0)) / 100),
        rule.maxDiscount ?? Number.MAX_SAFE_INTEGER
      );
    const recalculated = Math.min(rawRecomputed, maxAllowed);
    if (recalculated !== voucherDiscount) {
      applyVoucher(rule.code, recalculated);
    }
  }, [
    applyVoucher,
    availableVouchers,
    clearVoucher,
    loadingVouchers,
    hasOtherDiscount,
    totals.crossSellSavings,
    totals.subtotal,
    voucherCode,
    voucherDiscount,
  ]);


  const handleClearVoucher = () => {
    clearVoucher();
    setCodeInput('');
  };

  const handleApplyVoucher = async (rawCode?: string) => {
    const targetCode = (rawCode ?? codeInput).trim();
    if (!targetCode) return;
    setCodeInput(targetCode);
    setValidating(true);
    try {
      const res = await orderService.validateVoucher(targetCode, totals.subtotal, hasOtherDiscount);
      if (res.valid) {
        const clamped = Math.min(res.discountAmount, Math.max(0, totals.subtotal - totals.crossSellSavings));
        applyVoucher(res.code, clamped);
        track({
          eventName: EVENT_NAMES.APPLY_VOUCHER,
          value: clamped,
          metadata: { voucherCode: res.code },
        });
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể kiểm tra mã giảm giá.');
    } finally {
      setValidating(false);
    }
  };

  const handleSyncWithCatalog = () => {
    if (!liveCatalog) return;
    syncCartWithCatalog(liveCatalog.items, liveServices, combosLoaded ? combos : undefined);
    toast.success('Đã đồng bộ giỏ hàng theo giá và tồn kho mới nhất!');
  };

  if (items.length === 0) {
    return (
      <>
        <SeoHead title="Giỏ hàng" description="Giỏ hàng của bạn tại PetCare." noIndex />
        <Container className="py-12">
          <EmptyState
            title="Giỏ hàng đang trống"
            description="Hãy chọn đặt lịch Spa/Khám thú y hoặc thêm thức ăn, phụ kiện chính hãng vào giỏ."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link to={ROUTES.BOOKING} className={buttonVariants({ variant: 'cta' })}>Đặt lịch dịch vụ</Link>
                <Link to={ROUTES.PRODUCTS} className={buttonVariants({ variant: 'secondary' })}>Mua sắm phụ kiện</Link>
              </div>
            }
          />
        </Container>
      </>
    );
  }

  return (
    <>
      <SeoHead title="Giỏ hàng của bạn" description="Giỏ hàng lịch hẹn & phụ kiện PetCare." noIndex />
      <Container className="py-6 sm:py-8 pb-40 min-[390px]:pb-28 lg:pb-8 space-y-6">
        <Breadcrumb items={[{ label: 'Giỏ hàng' }]} />
        <h1 className="inline-flex items-center gap-2.5 sm:gap-3 font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">
          <ShoppingCart className="w-6 h-6 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Giỏ hàng của bạn</span>
        </h1>

        {catalogFailed && <p role="alert" className="text-sm text-red-700">
          Chưa xác minh được giá và tồn kho. <button className="underline" onClick={() => void reloadProducts()}>Thử lại</button>
        </p>}
        {(catalogIssues.hasBlockingIssue || catalogIssues.hasStalePrice) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-600 bg-white px-4 py-3 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5 text-ink">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-red-700">Cần cập nhật giỏ hàng theo kho hiện tại:</div>
                <div className="text-ink-muted">{catalogIssues.messages.join(' ')}</div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={handleSyncWithCatalog}>
              Đồng bộ giỏ hàng
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-5 lg:col-span-8">
            {bookingItems.length > 0 && (
              <Card className="space-y-4">
                <div className="flex items-center gap-2 font-heading text-lg font-bold text-ink">
                  <CalendarCheck className="w-5 h-5 text-ink" /> Lịch hẹn Dịch vụ ({bookingItems.length})
                </div>
                {bookingItems.map((item) => (
                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-4 border-t border-surface-border pt-4">
                    <div className="space-y-1 min-w-0">
                      <div className="font-heading font-semibold text-ink">{item.serviceName}</div>
                      <div className="text-xs text-ink-muted">{item.branchName}</div>
                      <div className="text-xs font-medium text-ink">
                        {formatDateVi(item.bookingDate)} · {item.startTime} - {item.endTime} · Bé: {item.petInfo.petName}
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-heading font-bold text-ink">{formatCurrency(item.unitPrice)}</span>
                      <button type="button" onClick={() => removeItem(item.id)} aria-label="Xóa lịch hẹn" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-surface-subtle hover:text-red-600 transition-colors cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </Card>
            )}

            {productItems.length > 0 && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-heading text-lg font-bold text-ink">
                    <ShoppingBag className="w-5 h-5 text-ink" /> Sản phẩm &amp; Phụ kiện ({productItems.length})
                  </div>
                  {totals.isCrossSellOrder && (
                    <Badge variant="success">
                      {totals.hasActiveCombo ? 'Đang áp dụng giá gói Combo O2O' : 'Đang giảm 10% mua kèm dịch vụ'}
                    </Badge>
                  )}
                </div>
                {productItems.map((item) => {
                  const liveProd = liveProductMap.get(item.productId);
                  const totalQtyForProd = cartQtyByProductId.get(item.productId) ?? item.quantity;
                  const maxStock = liveProd ? getPurchasableStock(liveProd) : liveCatalog ? 0 : 999;
                  const otherRowsQty = Math.max(0, totalQtyForProd - item.quantity);
                  const maxForRow = Math.max(0, maxStock - otherRowsQty);
                  const isMissingOrOut = Boolean(liveCatalog && (!liveProd || maxStock <= 0));
                  const exceedsStock = Boolean(liveProd && maxStock > 0 && totalQtyForProd > maxStock);
                  const priceChanged = Boolean(liveProd && liveProd.price !== item.unitPrice);

                  return (
                    <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-t border-surface-border pt-4">
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <img src={resolveImageUrl(item.imageUrl)} alt={item.name} width={64} height={64} className="h-16 w-16 rounded-xl border border-surface-border object-cover bg-surface-subtle shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 sm:truncate font-heading text-sm font-semibold text-ink">{item.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-bold text-ink">
                              {formatCurrency(item.unitPrice * item.quantity)}
                            </span>
                            {item.quantity > 1 && (
                              <span className="text-xs text-ink-muted">
                                ({formatCurrency(item.unitPrice)} × {item.quantity})
                              </span>
                            )}
                          </div>
                          {isMissingOrOut && (
                            <div className="mt-1 text-xs font-semibold text-red-600">
                              {!liveProd ? 'Sản phẩm đã ngừng kinh doanh' : 'Sản phẩm hiện đã hết hàng'}
                            </div>
                          )}
                          {!isMissingOrOut && exceedsStock && liveProd && (
                            <div className="mt-1 text-xs font-semibold text-red-600">
                              Chỉ còn {maxStock} sản phẩm khả dụng
                            </div>
                          )}
                          {!isMissingOrOut && priceChanged && liveProd && (
                            <div className="mt-1 text-xs font-medium text-amber-700">
                              Giá niêm yết mới: {formatCurrency(liveProd.price)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 shrink-0 pl-[76px] sm:pl-0">
                        <QuantityInput
                          size="sm"
                          value={item.quantity}
                          min={1}
                          max={maxForRow}
                          allowDecrementBelowMin
                          ariaLabel={`Số lượng ${item.name}`}
                          onChange={(nextQty) => updateProductQuantity(item.id, nextQty)}
                          onExceedMax={(allowed) =>
                            toast.error(`Kho chỉ còn tối đa ${allowed} sản phẩm khả dụng.`, {
                              id: `cart-max-${item.id}`,
                            })
                          }
                        />
                        <button type="button" onClick={() => removeItem(item.id)} aria-label="Xóa sản phẩm" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-surface-subtle hover:text-red-600 transition-colors cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                <div className="border-t border-surface-border pt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('PICKUP_AT_BRANCH')}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${deliveryMethod === 'PICKUP_AT_BRANCH'
                      ? 'border-ink bg-surface-subtle ring-1 ring-ink'
                      : 'border-surface-border bg-white hover:border-ink'
                      }`}
                  >
                    <span className="text-sm font-semibold text-ink">
                      {totals.hasBooking ? 'Nhận tại chi nhánh khi đến Spa' : 'Nhận hàng trực tiếp tại chi nhánh'}
                    </span>
                    <span className="mt-0.5 text-xs text-ink-muted">Miễn phí vận chuyển</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('HOME_DELIVERY')}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${deliveryMethod === 'HOME_DELIVERY'
                      ? 'border-ink bg-surface-subtle ring-1 ring-ink'
                      : 'border-surface-border bg-white hover:border-ink'
                      }`}
                  >
                    <span className="text-sm font-semibold text-ink">Giao hàng tận nơi</span>
                    <span className="mt-0.5 text-xs text-ink-muted">
                      {totals.productSubtotal >= FREE_SHIPPING_THRESHOLD
                        ? `Miễn phí cho đơn sản phẩm từ ${formatCurrency(FREE_SHIPPING_THRESHOLD)}`
                        : `Phí giao hàng: 25.000₫ · Mua thêm ${formatCurrency(
                          Math.max(0, FREE_SHIPPING_THRESHOLD - totals.productSubtotal)
                        )} để Freeship`}
                    </span>
                  </button>
                </div>

                {deliveryMethod === 'PICKUP_AT_BRANCH' && !totals.hasBooking && branches.length > 0 && (
                  <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 space-y-2">
                    <label htmlFor="cart-pickup-branch" className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <MapPin className="w-3.5 h-3.5 text-ink" /> Chọn chi nhánh nhận hàng
                    </label>
                    <select
                      id="cart-pickup-branch"
                      value={pickupBranchId}
                      onChange={(e) => setPickupBranchId(e.target.value)}
                      className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:outline-none"
                    >
                      {branches.map((br) => (
                        <option key={br.id} value={br.id}>{br.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </Card>
            )}
          </div>

          <div className="min-w-0 lg:col-span-4">
            <Card className="lg:sticky lg:top-20 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-ink">Tóm tắt Thanh toán</h2>
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <Input
                    id="cart-voucher-code"
                    name="voucherCode"
                    aria-label="Mã giảm giá"
                    placeholder="Nhập mã giảm giá..."
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleApplyVoucher()}
                    isLoading={validating}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <Tag className="w-4 h-4" /> Áp mã
                  </Button>
                </div>
                <div className="space-y-2">
                  {availableVouchers.map((v) => {
                    const isApplied = voucherCode === v.code;
                    const blocked = v.stackable === false && hasOtherDiscount;
                    const eligible = !blocked && totals.subtotal >= v.minSubtotal;
                    const missing = Math.max(0, v.minSubtotal - totals.subtotal);
                    const discountTag = v.flatDiscount
                      ? `-${formatCurrency(v.flatDiscount)}`
                      : `-${v.discountPercent}%`;
                    const conditionText = blocked ? 'Không áp dụng cùng ưu đãi khác' : eligible
                      ? `Đơn từ ${formatCurrency(v.minSubtotal)}${v.maxDiscount ? ` · Tối đa ${formatCurrency(v.maxDiscount)}` : ''}`
                      : `Mua thêm ${formatCurrency(missing)} (Đơn từ ${formatCurrency(v.minSubtotal)})`;
                    return (
                      <button
                        key={v.code}
                        type="button"
                        disabled={!eligible && !isApplied}
                        onClick={() => (isApplied ? handleClearVoucher() : handleApplyVoucher(v.code))}
                        className={`group w-full flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all duration-150 ${isApplied
                          ? 'border-primary bg-white ring-1 ring-primary shadow-sm cursor-pointer'
                          : eligible
                            ? 'border-surface-border bg-white hover:border-primary cursor-pointer active:scale-[0.99]'
                            : 'border-surface-border bg-surface-subtle opacity-60 cursor-not-allowed'
                          }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-ink">{v.code}</span>
                            <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                              {discountTag}
                            </span>
                          </div>
                          <div className="text-[11px] text-ink-muted">{conditionText}
                            {v.newCustomerOnly ? ' · Chỉ đơn đầu tiên' : v.perCustomer ? ' · ' + v.perCustomer + ' lượt/khách' : ''}
                            {!blocked && v.stackable === false && ' · Không cộng dồn'}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${isApplied
                            ? 'bg-primary text-white'
                            : eligible
                              ? 'border border-surface-strong bg-white text-ink group-hover:border-primary group-hover:text-primary'
                              : 'text-ink-muted'
                            }`}
                        >
                          {isApplied ? (
                            <>
                              <Check className="w-3 h-3" /> Đang dùng
                            </>
                          ) : eligible ? (
                            'Áp dụng'
                          ) : (
                            'Chưa đủ'
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {voucherCode && (
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span>
                      Đã áp dụng mã <strong className="font-mono text-ink">{voucherCode}</strong>
                      {activeVoucherInfo ? ` · ${activeVoucherInfo.description}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearVoucher}
                      className="shrink-0 font-semibold text-ink hover:text-red-600 underline cursor-pointer transition-colors"
                    >
                      Gỡ bỏ
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-surface-border pt-3 text-sm">
                <div className="flex justify-between"><span>Tạm tính</span><span>{formatCurrency(totals.subtotal)}</span></div>
                {totals.crossSellSavings > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>{totals.hasActiveCombo ? 'Ưu đãi gói Combo & mua kèm' : 'Giảm 10% mua kèm dịch vụ'}</span>
                    <span>-{formatCurrency(totals.crossSellSavings)}</span>
                  </div>
                )}
                {totals.voucherDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Mã giảm giá ({voucherCode})</span>
                    <span>-{formatCurrency(totals.voucherDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between"><span>Phí vận chuyển</span><span>{totals.shippingFee === 0 ? 'Miễn phí' : formatCurrency(totals.shippingFee)}</span></div>
                <div className="flex justify-between border-t border-surface-border pt-3 font-heading text-lg font-bold text-ink">
                  <span>Tổng thanh toán</span>
                  <span>{formatCurrency(totals.finalTotal)}</span>
                </div>
              </div>

              <Button
                variant="cta"
                size="lg"
                fullWidth
                disabled={catalogIssues.hasBlockingIssue || catalogIssues.hasStalePrice || (productItems.length > 0 && (!liveCatalog || catalogFailed))}
                onClick={() => navigate(ROUTES.CHECKOUT)}
              >
                Tiến hành thanh toán
              </Button>
            </Card>
          </div>
        </div>
      </Container>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 backdrop-blur-md pl-[4.5rem] pr-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-lg flex-col items-stretch gap-2 min-[390px]:flex-row min-[390px]:items-center min-[390px]:justify-between">
          <div className="min-w-0 flex flex-wrap items-center justify-between gap-x-2 min-[390px]:block">
            <div className="text-[11px] font-medium text-ink-muted">Tổng thanh toán</div>
            <div className="font-heading text-base font-bold text-ink">
              {formatCurrency(totals.finalTotal)}
            </div>
          </div>
          <Button
            variant="cta"
            size="md"
            disabled={catalogIssues.hasBlockingIssue || catalogIssues.hasStalePrice || (productItems.length > 0 && (!liveCatalog || catalogFailed))}
            onClick={() => navigate(ROUTES.CHECKOUT)}
            className="shrink-0"
          >
            Thanh toán ngay
          </Button>
        </div>
      </div>
    </>
  );
}
