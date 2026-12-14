import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Breadcrumb, Button, Card, Container, Input, SeoHead } from '@common/components';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import { calculateCartTotals, formatCurrency } from '@common/utils';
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
  const track = useTrackEvent();
  const user = useAuthStore((s) => s.user);
  const { items, deliveryMethod, voucherCode, voucherDiscount } = useCartStore();
  const totals = calculateCartTotals(items, deliveryMethod, voucherDiscount);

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
      metadata: { itemCount: items.length, isCrossSell: totals.isCrossSellOrder },
    });
  }, [items.length, navigate, totals.finalTotal, totals.isCrossSellOrder, track]);

  const onSubmit = async (values: CheckoutForm) => {
    try {
      const attribution = getAttribution();
      const response = await orderService.checkout({
        ...values,
        deliveryMethod,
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

      if (response.vnpayPaymentUrl.startsWith('http')) {
        window.location.href = response.vnpayPaymentUrl;
      } else {
        navigate(response.vnpayPaymentUrl);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể khởi tạo thanh toán VNPay');
    }
  };

  return (
    <>
      <SeoHead title="Thanh toán VNPay Sandbox" description="Thanh toán đơn hàng PetCare O2O." noIndex />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Giỏ hàng', path: ROUTES.CART }, { label: 'Thanh toán' }]} />
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Xác nhận thông tin &amp; Thanh toán VNPay
        </h1>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-7">
            <h2 className="font-heading text-lg font-bold text-ink">Thông tin khách hàng &amp; nhận Email QR</h2>
            <Input label="Họ và tên *" {...register('customerName')} error={errors.customerName?.message} />
            <Input
              label="Email nhận xác nhận + mã QR Check-in *"
              type="email"
              helperText="Hệ thống sẽ gửi Gmail tự động kèm mã QR sau khi VNPay xác nhận."
              {...register('customerEmail')}
              error={errors.customerEmail?.message}
            />
            <Input label="Số điện thoại *" {...register('customerPhone')} error={errors.customerPhone?.message} />
            {deliveryMethod === 'HOME_DELIVERY' && totals.hasProduct && (
              <Input label="Địa chỉ giao hàng tận nơi" placeholder="Số nhà, đường, phường/xã, quận/huyện..." {...register('shippingAddress')} />
            )}
          </Card>

          <Card className="space-y-4 lg:col-span-5 h-fit">
            <h2 className="font-heading text-lg font-bold text-ink">Chi tiết thanh toán</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span>Tổng số mục</span><span>{items.length}</span></div>
              <div className="flex justify-between"><span>Tạm tính</span><span>{formatCurrency(totals.subtotal)}</span></div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Tổng ưu đãi</span>
                <span>-{formatCurrency(totals.crossSellSavings + totals.voucherDiscount)}</span>
              </div>
              <div className="flex justify-between"><span>Phí vận chuyển</span><span>{totals.shippingFee === 0 ? 'Miễn phí' : formatCurrency(totals.shippingFee)}</span></div>
              <div className="flex justify-between border-t border-surface-border pt-3 font-heading text-xl font-bold text-ink">
                <span>Thanh toán VNPay</span>
                <span className="text-primary">{formatCurrency(totals.finalTotal)}</span>
              </div>
            </div>
            <Button type="submit" variant="cta" size="lg" fullWidth isLoading={isSubmitting}>
              <ShieldCheck className="w-4 h-4" /> Thanh toán qua VNPay Sandbox
            </Button>
          </Card>
        </form>
      </Container>
    </>
  );
}
