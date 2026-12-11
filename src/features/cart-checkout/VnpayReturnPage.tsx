import { useEffect, useState } from 'react';
import { CheckCircle2, ShoppingBag, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation } from 'react-router-dom';
import { Badge, Button, Card, Container, SeoHead, Skeleton } from '@common/components';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { OrderRecord } from '@common/types';
import { formatCurrency } from '@common/utils';
import { orderService } from '@services/order.service';
import { useCartStore } from '@stores/cart.store';

export default function VnpayReturnPage() {
  const location = useLocation();
  const track = useTrackEvent();
  const clearCart = useCartStore((s) => s.clearCart);

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<{ success: boolean; order: OrderRecord | null; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await orderService.verifyVnpayReturn(location.search);
        if (!active) return;
        setResult(res);
        if (res.success && res.order) {
          clearCart();
          track({
            eventName: EVENT_NAMES.PURCHASE,
            entityType: 'ORDER',
            entityId: res.order.orderId,
            orderId: res.order.orderId,
            value: res.order.totalAmount,
            metadata: {
              hasBooking: res.order.bookings.length > 0,
              hasProduct: res.order.productItems.length > 0,
              voucherCode: res.order.voucherCode,
            },
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [clearCart, location.search, track]);

  return (
    <>
      <SeoHead title="Kết quả Thanh toán" description="Xác nhận giao dịch PetCare." noIndex />
      <Container className="py-12">
        {loading ? (
          <Skeleton className="mx-auto h-72 max-w-2xl" />
        ) : result?.success && result.order ? (
          <Card className="mx-auto max-w-2xl space-y-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <Badge variant="success">Đơn hàng #{result.order.orderCode}</Badge>
              <h1 className="font-heading text-2xl font-extrabold text-ink">Thanh toán thành công!</h1>
              <p className="text-sm text-ink-muted">{result.message}</p>
              <p className="font-heading text-xl font-extrabold text-cta pt-1">
                {formatCurrency(result.order.totalAmount)}
              </p>
            </div>

            {result.order.bookings.map((bk) => (
              <div key={bk.bookingId} className="mx-auto flex flex-col items-center gap-3 rounded-2xl border border-teal-100 bg-primary-soft p-5">
                <div className="font-heading font-extrabold text-ink">{bk.serviceName}</div>
                <div className="text-xs text-ink-muted">
                  {bk.branchName} · {bk.bookingDate} ({bk.startTime} - {bk.endTime}) · Bé {bk.petName}
                </div>
                <div className="rounded-xl bg-white p-3 shadow-sm">
                  <QRCodeSVG value={bk.qrToken} size={160} />
                </div>
                <p className="text-xs font-semibold text-ink">
                  Đưa mã QR này cho lễ tân tại chi nhánh để check-in nhanh (Mã đơn #{result.order?.orderCode})
                </p>
              </div>
            ))}

            {result.order.productItems.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-surface-subtle p-4 text-left space-y-2.5">
                <div className="flex items-center gap-2 font-heading text-sm font-extrabold text-ink">
                  <ShoppingBag className="w-4 h-4 text-primary" /> Sản phẩm đã mua ({result.order.productItems.length})
                </div>
                <ul className="divide-y divide-slate-200/70 text-sm">
                  {result.order.productItems.map((item) => (
                    <li key={item.productId} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-ink-body">
                        {item.name} <strong className="text-ink-muted">×{item.quantity}</strong>
                      </span>
                      <span className="font-bold text-ink whitespace-nowrap">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-muted">
                  Phương thức nhận hàng:{' '}
                  <strong>
                    {result.order.deliveryMethod === 'PICKUP_AT_BRANCH'
                      ? 'Nhận trực tiếp tại chi nhánh khi đến lịch hẹn'
                      : 'Giao hàng tận nơi'}
                  </strong>
                </p>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3">
              <Link to={ROUTES.ACCOUNT_ORDERS}><Button variant="primary">Xem đơn hàng &amp; lịch hẹn</Button></Link>
              <Link to={ROUTES.HOME}><Button variant="secondary">Tiếp tục mua sắm</Button></Link>
            </div>
          </Card>
        ) : (
          <Card className="mx-auto max-w-lg space-y-4 text-center">
            <XCircle className="mx-auto h-14 w-14 text-red-500" />
            <h1 className="font-heading text-2xl font-extrabold text-ink">Thanh toán chưa hoàn tất</h1>
            <p className="text-sm text-ink-muted">{result?.message ?? 'Vui lòng thử thanh toán lại.'}</p>
            <Link to={ROUTES.CART} className="inline-block"><Button variant="cta">Quay lại giỏ hàng</Button></Link>
          </Card>
        )}
      </Container>
    </>
  );
}
