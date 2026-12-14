import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { CreditCard, ShieldCheck, Store } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Breadcrumb, Button, Card, Container, Input, SeoHead } from '@common/components';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { PaymentMethod } from '@common/types';
import { calculateCartTotals, cn, formatCurrency, formatDateVi } from '@common/utils';
import { getAttribution, getOrCreateSessionId } from '@lib/tracker';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

const checkoutSchema = z.object({
  customerName: z.string().min(2, 'Vui lòng nhập họ tên'),
  customerEmail: z.string().email('Email nhận xác nhận & mã QR không hợp lệ'),
  customerPhone: z.string().min(9, 'Số điện thoại không hợp lệ'),
  shippingAddress: z.string().optional(),
});

type CheckoutForm = z.infer<typeof checkoutSchema>;

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const track = useTrackEvent();
  const user = useAuthStore((s) => s.user);
  const { items, deliveryMethod, voucherCode, voucherDiscount } = useCartStore();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VNPAY');

  const totals = calculateCartTotals(items, deliveryMethod, voucherDiscount);
  const totalQuantity = items.reduce((sum, item) => sum + (item.kind === 'PRODUCT' ? item.quantity : 1), 0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: user?.fullName ?? '',
      customerEmail: user?.email ?? '',
      customerPhone: user?.phone ?? '',
      shippingAddress: '',
    },
  });

  useEffect(() => {
    if (items.length === 0) {
      navigate(ROUTES.CART);
      return;
    }
    track({
      eventName: EVENT_NAMES.BEGIN_CHECKOUT,
      value: totals.finalTotal,
      metadata: { itemCount: totalQuantity, isCrossSell: totals.isCrossSellOrder },
    });
  }, [items.length, navigate, totalQuantity, totals.finalTotal, totals.isCrossSellOrder, track]);

  const onSubmit = async (values: CheckoutForm) => {
    try {
      const attribution = getAttribution();
      const response = await orderService.checkout({
        ...values,
        deliveryMethod,
        paymentMethod,
        voucherCode: voucherCode ?? undefined,
        productItems: items
          .filter((i) => i.kind === 'PRODUCT')
          .map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            isCrossSell: i.isCrossSell,
            comboId: i.comboId,
          })),
        bookingItems: items
          .filter((i) => i.kind === 'BOOKING')
          .map((i) => ({
            serviceId: i.serviceId,
            branchId: i.branchId,
            bookingDate: i.bookingDate,
            startTime: i.startTime,
            endTime: i.endTime,
            petInfo: i.petInfo,
          })),
        attribution: {
          sessionId: getOrCreateSessionId(),
          utmSource: attribution.utmSource,
          utmMedium: attribution.utmMedium,
          utmCampaign: attribution.utmCampaign,
          refCode: attribution.refCode,
        },
      });

      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });

      if (response.vnpayPaymentUrl.startsWith('http')) {
        window.location.href = response.vnpayPaymentUrl;
      } else {
        navigate(response.vnpayPaymentUrl);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể khởi tạo thanh toán');
    }
  };

  return (
    <>
      <SeoHead title="Thanh toán đơn hàng" description="Xác nhận thông tin và thanh toán đơn hàng PetCare." noIndex />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Giỏ hàng', path: ROUTES.CART }, { label: 'Thanh toán' }]} />
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Xác nhận thông tin &amp; Thanh toán
        </h1>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Card className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">Thông tin khách hàng &amp; nhận vé QR</h2>
              <Input
                label="Họ và tên *"
                placeholder="Nguyễn Minh Anh"
                {...register('customerName')}
                error={errors.customerName?.message}
              />
              <Input
                label="Email nhận xác nhận & mã QR Check-in *"
                type="email"
                placeholder="email@example.com"
                helperText="Hệ thống sẽ gửi Email tự động kèm mã QR ngay sau khi đơn được xác nhận."
                {...register('customerEmail')}
                error={errors.customerEmail?.message}
              />
              <Input
                label="Số điện thoại *"
                placeholder="0909 123 456"
                {...register('customerPhone')}
                error={errors.customerPhone?.message}
              />
              {deliveryMethod === 'HOME_DELIVERY' && totals.hasProduct && (
                <Input
                  label="Địa chỉ giao hàng tận nơi"
                  placeholder="Số nhà, đường, phường/xã, quận/huyện..."
                  {...register('shippingAddress')}
                />
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="font-heading text-lg font-bold text-ink">Phương thức thanh toán</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('VNPAY')}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer',
                    paymentMethod === 'VNPAY'
                      ? 'border-ink bg-surface-subtle ring-1 ring-ink'
                      : 'border-surface-border bg-white hover:border-ink'
                  )}
                >
                  <CreditCard className="w-5 h-5 text-ink shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-ink">Thanh toán VNPay</div>
                    <div className="text-xs text-ink-muted">Thẻ ATM, QR Pay hoặc Visa/Mastercard</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('PAY_AT_STORE')}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer',
                    paymentMethod === 'PAY_AT_STORE'
                      ? 'border-ink bg-surface-subtle ring-1 ring-ink'
                      : 'border-surface-border bg-white hover:border-ink'
                  )}
                >
                  <Store className="w-5 h-5 text-ink shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-ink">Thanh toán tại chi nhánh / COD</div>
                    <div className="text-xs text-ink-muted">Giữ chỗ trước, trả tiền khi đến Spa hoặc nhận hàng</div>
                  </div>
                </button>
              </div>
            </Card>
          </div>

          <Card className="space-y-4 lg:col-span-5 h-fit">
            <h2 className="font-heading text-lg font-bold text-ink">
              Chi tiết đơn hàng ({totalQuantity} mục)
            </h2>
            <ul className="divide-y divide-surface-border text-xs sm:text-sm max-h-64 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    {item.kind === 'BOOKING' ? (
                      <>
                        <div className="font-semibold text-ink">{item.serviceName}</div>
                        <div className="text-xs text-ink-muted">
                          {item.branchName} · {formatDateVi(item.bookingDate)} ({item.startTime})
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-medium text-ink">{item.name}</div>
                        <div className="text-xs text-ink-muted">Số lượng: ×{item.quantity}</div>
                      </>
                    )}
                  </div>
                  <span className="font-semibold text-ink whitespace-nowrap">
                    {formatCurrency(item.kind === 'PRODUCT' ? item.unitPrice * item.quantity : item.unitPrice)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-surface-border pt-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-ink-muted">Phương thức nhận hàng</span>
                <span className="font-medium text-ink text-right">
                  {deliveryMethod === 'PICKUP_AT_BRANCH' ? 'Nhận tại chi nhánh' : 'Giao hàng tận nơi'}
                </span>
              </div>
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
              <div className="flex justify-between">
                <span>Phí vận chuyển</span>
                <span>{totals.shippingFee === 0 ? 'Miễn phí' : formatCurrency(totals.shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-surface-border pt-3 font-heading text-xl font-bold text-ink">
                <span>Tổng thanh toán</span>
                <span className="text-primary">{formatCurrency(totals.finalTotal)}</span>
              </div>
            </div>
            <Button type="submit" variant="cta" size="lg" fullWidth isLoading={isSubmitting}>
              <ShieldCheck className="w-4 h-4" />
              {paymentMethod === 'VNPAY' ? 'Thanh toán qua VNPay' : 'Xác nhận đặt lịch & đơn hàng'}
            </Button>
          </Card>
        </form>
      </Container>
    </>
  );
}
