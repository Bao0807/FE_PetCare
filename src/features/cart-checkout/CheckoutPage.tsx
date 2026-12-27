import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import { flushEvents, getAttribution, getOrCreateSessionId } from '@lib/tracker';
import { catalogService } from '@services/catalog.service';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

function createCheckoutSchema(requireShippingAddress: boolean) {
  return z
    .object({
      customerName: z.string().trim().min(2, 'Vui lòng nhập họ tên'),
      customerEmail: z.string().trim().email('Email nhận xác nhận & mã QR không hợp lệ'),
      customerPhone: z
        .string()
        .trim()
        .refine((val) => /^0\d{8,10}$/.test(val.replace(/[\s.-]/g, '')), {
          message: 'Số điện thoại Việt Nam không hợp lệ (VD: 0909123456)',
        }),
      shippingAddress: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      if (requireShippingAddress && (!data.shippingAddress || data.shippingAddress.trim().length < 10)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['shippingAddress'],
          message: 'Vui lòng nhập địa chỉ giao hàng cụ thể (tối thiểu 10 ký tự)',
        });
      }
    });
}

type CheckoutForm = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress?: string;
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const track = useTrackEvent();
  const user = useAuthStore((s) => s.user);
  const { items, deliveryMethod, pickupBranchId, voucherCode, voucherDiscount, clearVoucher } = useCartStore();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VNPAY');
  const [isRedirecting, setIsRedirecting] = useState(false);

  const { data: combos = [] } = useQuery({
    queryKey: ['combos'],
    queryFn: () => catalogService.getCombos(),
  });

  const totals = calculateCartTotals(items, deliveryMethod, voucherDiscount, combos);
  const totalQuantity = items.reduce((sum, item) => sum + (item.kind === 'PRODUCT' ? item.quantity : 1), 0);
  const requireShippingAddress = deliveryMethod === 'HOME_DELIVERY' && totals.hasProduct;
  const schema = useMemo(() => createCheckoutSchema(requireShippingAddress), [requireShippingAddress]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: user?.fullName ?? '',
      customerEmail: user?.email ?? '',
      customerPhone: user?.phone ?? '',
      shippingAddress: user?.defaultAddress ?? '',
    },
  });

  useEffect(() => {
    if (items.length === 0) {
      navigate(ROUTES.CART, { replace: true });
      return;
    }
    track({
      eventName: EVENT_NAMES.BEGIN_CHECKOUT,
      value: totals.finalTotal,
      metadata: { itemCount: totalQuantity, isCrossSell: totals.isCrossSellOrder },
    });
  }, [items.length, navigate, totalQuantity, totals.finalTotal, totals.isCrossSellOrder, track]);

  const onSubmit = async (values: CheckoutForm) => {
    if (items.length === 0 || isRedirecting) return;
    try {
      if (voucherCode) {
        const voucherCheck = await orderService.validateVoucher(voucherCode, totals.subtotal);
        if (!voucherCheck.valid) {
          clearVoucher();
          toast.error(`Mã ${voucherCode} không còn hợp lệ: ${voucherCheck.message}`);
          return;
        }
      }

      const attribution = getAttribution();
      const response = await orderService.checkout({
        ...values,
        deliveryMethod: totals.hasProduct ? deliveryMethod : 'PICKUP_AT_BRANCH',
        pickupBranchId: totals.hasProduct && !totals.hasBooking && deliveryMethod === 'PICKUP_AT_BRANCH' ? pickupBranchId : undefined,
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

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['time-slots'] }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
      ]);

      setIsRedirecting(true);
      const paymentUrl = new URL(response.vnpayPaymentUrl, window.location.origin);
      if (paymentUrl.origin === window.location.origin) {
        navigate(paymentUrl.pathname + paymentUrl.search + paymentUrl.hash, { replace: true });
      } else {
        // Give in-flight funnel events time to reach the API before leaving for the gateway.
        await Promise.race([
          flushEvents(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1000)),
        ]);
        window.location.href = paymentUrl.href;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể khởi tạo thanh toán');
    }
  };

  return (
    <>
      <SeoHead title="Thanh toán đơn hàng" description="Xác nhận thông tin và thanh toán đơn hàng PetCare." noIndex />
      <Container className="py-6 sm:py-8 pb-24 lg:pb-8 space-y-6">
        <Breadcrumb items={[{ label: 'Giỏ hàng', path: ROUTES.CART }, { label: 'Thanh toán' }]} />
        <h1 className="inline-flex items-center gap-2.5 sm:gap-3 font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">
          <CreditCard className="w-6 h-6 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Xác nhận thông tin &amp; Thanh toán</span>
        </h1>
        <form id="checkout-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Card className="space-y-4">
              <h2 className="font-serif text-xl font-semibold text-ink">Thông tin khách hàng &amp; nhận vé QR</h2>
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
                {...register('customerEmail')}
                error={errors.customerEmail?.message}
              />
              <Input
                label="Số điện thoại *"
                placeholder="0909 123 456"
                {...register('customerPhone')}
                error={errors.customerPhone?.message}
              />
              {requireShippingAddress && (
                <Input
                  label="Địa chỉ giao hàng tận nơi *"
                  placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                  {...register('shippingAddress')}
                  error={errors.shippingAddress?.message}
                />
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="font-serif text-xl font-semibold text-ink">Phương thức thanh toán</h2>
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
            <h2 className="font-serif text-xl font-semibold text-ink">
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
                  {!totals.hasProduct
                    ? 'Thực hiện tại chi nhánh đã đặt'
                    : deliveryMethod === 'PICKUP_AT_BRANCH'
                      ? 'Nhận tại chi nhánh'
                      : 'Giao hàng tận nơi'}
                </span>
              </div>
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
              <div className="flex justify-between">
                <span>Phí vận chuyển</span>
                <span>{totals.shippingFee === 0 ? 'Miễn phí' : formatCurrency(totals.shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-surface-border pt-3 font-heading text-xl font-bold text-ink">
                <span>Tổng thanh toán</span>
                <span>{formatCurrency(totals.finalTotal)}</span>
              </div>
            </div>
            <Button type="submit" variant="cta" size="lg" fullWidth isLoading={isSubmitting || isRedirecting}>
              <ShieldCheck className="w-4 h-4" />
              {paymentMethod === 'VNPAY' ? 'Thanh toán qua VNPay' : 'Xác nhận đặt lịch & đơn hàng'}
            </Button>
          </Card>
        </form>
      </Container>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 backdrop-blur-md px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-ink-muted">Tổng thanh toán</div>
            <div className="font-heading text-base font-bold text-ink">
              {formatCurrency(totals.finalTotal)}
            </div>
          </div>
          <Button
            type="submit"
            form="checkout-form"
            variant="cta"
            size="md"
            isLoading={isSubmitting || isRedirecting}
            className="shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            {paymentMethod === 'VNPAY' ? 'Thanh toán VNPay' : 'Xác nhận đơn'}
          </Button>
        </div>
      </div>
    </>
  );
}
