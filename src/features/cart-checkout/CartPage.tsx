import { useState } from 'react';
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
import { calculateCartTotals, formatCurrency } from '@common/utils';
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

  const bookingItems = items.filter((i) => i.kind === 'BOOKING');
  const productItems = items.filter((i) => i.kind === 'PRODUCT');
  const totals = calculateCartTotals(items, deliveryMethod, voucherDiscount);

  const handleApplyVoucher = async () => {
    if (!codeInput.trim()) return;
    setValidating(true);
    try {
      const res = await orderService.validateVoucher(codeInput, totals.subtotal);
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
        <SeoHead title="Giỏ hàng" description="Giỏ hàng hợp nhất PetCare O2O." noIndex />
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
      <SeoHead title="Giỏ hàng hợp nhất" description="Giỏ hàng hợp nhất lịch hẹn & phụ kiện PetCare." noIndex />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Giỏ hàng' }]} />
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Giỏ hàng Hợp nhất O2O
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
                      <div className="text-xs font-semibold text-primary">
                        {item.bookingDate} · {item.startTime} - {item.endTime} · Bé: {item.petInfo.petName}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-heading font-bold text-primary">{formatCurrency(item.unitPrice)}</span>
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
                        <div className="text-sm font-bold text-primary">{formatCurrency(item.unitPrice)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-full border border-surface-strong">
                        <button type="button" onClick={() => updateProductQuantity(item.id, item.quantity - 1)} className="h-8 w-8 font-semibold cursor-pointer">-</button>
                        <span className="w-7 text-center text-sm font-semibold">{item.quantity}</span>
                        <button type="button" onClick={() => updateProductQuantity(item.id, item.quantity + 1)} className="h-8 w-8 font-semibold cursor-pointer">+</button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.id)} aria-label="Xóa sản phẩm" className="text-zinc-400 hover:text-red-600 transition-colors cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="border-t border-surface-border pt-4 flex flex-wrap gap-4 text-sm">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-ink">
                    <input
                      type="radio"
                      checked={deliveryMethod === 'PICKUP_AT_BRANCH'}
                      onChange={() => setDeliveryMethod('PICKUP_AT_BRANCH')}
                      className="accent-ink"
                    />
                    Nhận tại chi nhánh khi đến Spa (Miễn phí ship)
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-ink">
                    <input
                      type="radio"
                      checked={deliveryMethod === 'HOME_DELIVERY'}
                      onChange={() => setDeliveryMethod('HOME_DELIVERY')}
                      className="accent-ink"
                    />
                    Giao hàng tận nơi ({totals.shippingFee === 0 ? 'Miễn phí' : formatCurrency(totals.shippingFee)})
                  </label>
                </div>
              </Card>
            )}
          </div>

          <div className="lg:col-span-4">
            <Card className="sticky top-20 space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">Tóm tắt Thanh toán</h2>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input placeholder="Mã: PETCARE15, COMBO50K..." value={codeInput} onChange={(e) => setCodeInput(e.target.value)} />
                  <Button variant="primary" size="sm" onClick={handleApplyVoucher} isLoading={validating} className="shrink-0">
                    <Tag className="w-4 h-4" /> Áp mã
                  </Button>
                </div>
                {voucherCode && (
                  <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
                    <span>Đang dùng mã {voucherCode}</span>
                    <button type="button" onClick={clearVoucher} className="underline cursor-pointer">Gỡ bỏ</button>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-surface-border pt-3 text-sm">
                <div className="flex justify-between"><span>Tạm tính</span><span>{formatCurrency(totals.subtotal)}</span></div>
                {totals.crossSellSavings > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Ưu đãi Cross-sell (-10%)</span>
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
                Tiến hành thanh toán VNPay
              </Button>
            </Card>
          </div>
        </div>
      </Container>
    </>
  );
}
