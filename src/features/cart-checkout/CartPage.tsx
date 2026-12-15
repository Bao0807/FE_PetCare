import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  Input,
  SeoHead,
} from '@common/components';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import { calculateCartTotals, formatCurrency, formatDateVi } from '@common/utils';
import { orderService } from '@services/order.service';
import { useCartStore } from '@stores/cart.store';

export default function CartPage() {
  const navigate = useNavigate();
  const track = useTrackEvent();
  const {
    items,
    deliveryMethod,
    voucherCode,
    voucherDiscount,
    updateProductQuantity,
    removeItem,
    setDeliveryMethod,
    applyVoucher,
    clearVoucher,
  } = useCartStore();

  const [codeInput, setCodeInput] = useState(voucherCode ?? '');
  const [validating, setValidating] = useState(false);

  const { data: availableVouchers = [] } = useQuery({
    queryKey: ['available-vouchers'],
    queryFn: () => orderService.getAvailableVouchers(),
  });

  const bookingItems = items.filter((i) => i.kind === 'BOOKING');
  const productItems = items.filter((i) => i.kind === 'PRODUCT');
  const totals = calculateCartTotals(items, deliveryMethod, voucherDiscount);
  const activeVoucherInfo = availableVouchers.find((v) => v.code === voucherCode);

  const handleApplyVoucher = async (rawCode?: string) => {
    const targetCode = (rawCode ?? codeInput).trim();
    if (!targetCode) return;
    setCodeInput(targetCode);
    setValidating(true);
    try {
      const res = await orderService.validateVoucher(targetCode, totals.subtotal);
      if (res.valid) {
        applyVoucher(res.code, res.discountAmount);
        track({
          eventName: EVENT_NAMES.APPLY_VOUCHER,
          value: res.discountAmount,
          metadata: { voucherCode: res.code },
        });
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } finally {
      setValidating(false);
    }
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
                <Link to={ROUTES.BOOKING}><Button variant="primary">Đặt lịch dịch vụ</Button></Link>
                <Link to={ROUTES.PRODUCTS}><Button variant="secondary">Mua sắm phụ kiện</Button></Link>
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
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Giỏ hàng' }]} />
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Giỏ hàng của bạn
        </h1>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            {bookingItems.length > 0 && (
              <Card className="space-y-4">
                <div className="flex items-center gap-2 font-heading text-lg font-bold text-ink">
                  <CalendarCheck className="w-5 h-5 text-ink" /> Lịch hẹn Dịch vụ ({bookingItems.length})
                </div>
                {bookingItems.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-4 border-t border-surface-border pt-4">
                    <div className="space-y-1">
                      <div className="font-heading font-semibold text-ink">{item.serviceName}</div>
                      <div className="text-xs text-ink-muted">{item.branchName}</div>
                      <div className="text-xs font-medium text-ink">
                        {formatDateVi(item.bookingDate)} · {item.startTime} - {item.endTime} · Bé: {item.petInfo.petName}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-heading font-bold text-ink">{formatCurrency(item.unitPrice)}</span>
                      <button type="button" onClick={() => removeItem(item.id)} aria-label="Xóa lịch hẹn" className="text-zinc-400 hover:text-red-600 transition-colors cursor-pointer">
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
                  {totals.isCrossSellOrder && <Badge variant="success">Đang giảm 10% mua kèm dịch vụ</Badge>}
                </div>
                {productItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-4 border-t border-surface-border pt-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={item.imageUrl} alt={item.name} width={64} height={64} className="h-16 w-16 rounded-xl border border-surface-border object-cover bg-surface-subtle shrink-0" />
                      <div className="min-w-0">
                        <div className="truncate font-heading text-sm font-semibold text-ink">{item.name}</div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-bold text-ink">
                            {formatCurrency(item.unitPrice * item.quantity)}
                          </span>
                          {item.quantity > 1 && (
                            <span className="text-xs text-ink-muted">
                              ({formatCurrency(item.unitPrice)} × {item.quantity})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center rounded-full border border-surface-strong">
                        <button type="button" onClick={() => updateProductQuantity(item.id, item.quantity - 1)} aria-label="Giảm số lượng" className="h-8 w-8 font-semibold cursor-pointer">-</button>
                        <span className="w-7 text-center text-sm font-semibold">{item.quantity}</span>
                        <button type="button" onClick={() => updateProductQuantity(item.id, item.quantity + 1)} aria-label="Tăng số lượng" className="h-8 w-8 font-semibold cursor-pointer">+</button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.id)} aria-label="Xóa sản phẩm" className="text-zinc-400 hover:text-red-600 transition-colors cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="border-t border-surface-border pt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('PICKUP_AT_BRANCH')}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      deliveryMethod === 'PICKUP_AT_BRANCH'
                        ? 'border-ink bg-surface-subtle ring-1 ring-ink'
                        : 'border-surface-border bg-white hover:border-ink'
                    }`}
                  >
                    <span className="text-sm font-semibold text-ink">Nhận tại chi nhánh khi đến Spa</span>
                    <span className="mt-0.5 text-xs text-ink-muted">Miễn phí vận chuyển</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('HOME_DELIVERY')}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      deliveryMethod === 'HOME_DELIVERY'
                        ? 'border-ink bg-surface-subtle ring-1 ring-ink'
                        : 'border-surface-border bg-white hover:border-ink'
                    }`}
                  >
                    <span className="text-sm font-semibold text-ink">Giao hàng tận nơi</span>
                    <span className="mt-0.5 text-xs text-ink-muted">
                      {totals.shippingFee === 0
                        ? 'Miễn phí cho đơn từ 499.000₫'
                        : `Phí giao hàng: ${formatCurrency(totals.shippingFee)}`}
                    </span>
                  </button>
                </div>
              </Card>
            )}
          </div>

          <div className="lg:col-span-4">
            <Card className="sticky top-20 space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">Tóm tắt Thanh toán</h2>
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
                    variant="primary"
                    size="sm"
                    onClick={() => handleApplyVoucher()}
                    isLoading={validating}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <Tag className="w-4 h-4" /> Áp mã
                  </Button>
                </div>
                <div className="space-y-1.5">
                  {availableVouchers.map((v) => {
                    const isApplied = voucherCode === v.code;
                    const eligible = totals.subtotal >= v.minSubtotal;
                    const missing = Math.max(0, v.minSubtotal - totals.subtotal);
                    const valueLabel = v.flatDiscount
                      ? `Giảm ${formatCurrency(v.flatDiscount)}`
                      : `Giảm ${v.discountPercent}%${v.maxDiscount ? ` (tối đa ${formatCurrency(v.maxDiscount)})` : ''}`;
                    return (
                      <button
                        key={v.code}
                        type="button"
                        disabled={!eligible && !isApplied}
                        onClick={() => handleApplyVoucher(v.code)}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                          isApplied
                            ? 'border-emerald-700 bg-white ring-1 ring-emerald-700 cursor-pointer'
                            : eligible
                              ? 'border-surface-border bg-surface-subtle hover:border-ink cursor-pointer'
                              : 'border-surface-border bg-white opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-ink">{v.code}</span>
                            <span className="text-xs font-semibold text-emerald-700">{valueLabel}</span>
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            {eligible
                              ? `Đơn từ ${formatCurrency(v.minSubtotal)}`
                              : `Mua thêm ${formatCurrency(missing)} để dùng (Đơn từ ${formatCurrency(v.minSubtotal)})`}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isApplied
                              ? 'bg-emerald-700 text-white'
                              : eligible
                                ? 'bg-ink text-white'
                                : 'border border-surface-border bg-surface-subtle text-ink-muted'
                          }`}
                        >
                          {isApplied ? 'Đang dùng' : eligible ? 'Áp dụng' : 'Chưa đủ'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {voucherCode && (
                  <div className="flex items-start justify-between gap-2 text-xs text-emerald-700 font-medium">
                    <span>
                      Đang dùng <strong>{voucherCode}</strong>
                      {activeVoucherInfo ? ` — ${activeVoucherInfo.description}` : ''}
                    </span>
                    <button type="button" onClick={clearVoucher} className="shrink-0 underline cursor-pointer">
                      Gỡ bỏ
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-surface-border pt-3 text-sm">
                <div className="flex justify-between"><span>Tạm tính</span><span>{formatCurrency(totals.subtotal)}</span></div>
                {totals.crossSellSavings > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Giảm 10% mua kèm dịch vụ</span>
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
                  <span className="text-primary">{formatCurrency(totals.finalTotal)}</span>
                </div>
              </div>

              <Button variant="cta" size="lg" fullWidth onClick={() => navigate(ROUTES.CHECKOUT)}>
                Tiến hành thanh toán
              </Button>
            </Card>
          </div>
        </div>
      </Container>
    </>
  );
}
