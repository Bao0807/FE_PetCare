import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, ShoppingBag, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, Container, SeoHead, Skeleton } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { OrderRecord } from '@common/types';
import { formatCurrency, formatDateVi } from '@common/utils';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

export default function VnpayReturnPage() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const track = useTrackEvent();
  const user = useAuthStore((s) => s.user);
  const clearCart = useCartStore((s) => s.clearCart);

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<{ success: boolean; order: OrderRecord | null; message: string } | null>(null);

  const handleDownloadQr = (bookingId: string, orderCode: string) => {
    const svg = document.getElementById(`qr-svg-${bookingId}`);
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `petcare-qr-${orderCode}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Đã tải xuống vé QR check-in!');
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await orderService.verifyVnpayReturn(location.search);
        if (!active) return;
        setResult(res);
        if (res.success && res.order) {
          const clearedKey = `petcare_cart_cleared_${res.order.orderId}`;
          let alreadyCleared = false;
          try {
            alreadyCleared = sessionStorage.getItem(clearedKey) === '1';
            if (!alreadyCleared) {
              sessionStorage.setItem(clearedKey, '1');
            }
          } catch {
            alreadyCleared = false;
          }
          if (!alreadyCleared) {
            clearCart();
          }
          void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
          void queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
          void queryClient.invalidateQueries({ queryKey: ['time-slots'] });
          void queryClient.invalidateQueries({ queryKey: ['products'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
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
      } catch (err) {
        if (!active) return;
        setResult({
          success: false,
          order: null,
          message: err instanceof Error ? err.message : 'Không thể xác minh kết quả giao dịch.',
        });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [clearCart, location.search, queryClient, track]);

  return (
    <>
      <SeoHead title="Kết quả Thanh toán" description="Xác nhận giao dịch PetCare." noIndex />
      <Container className="py-12">
        {loading ? (
          <Skeleton className="mx-auto h-72 max-w-2xl" />
        ) : result?.success && result.order ? (
          <Card className="mx-auto max-w-2xl space-y-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700 text-white">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <Badge variant="neutral">Đơn hàng #{result.order.orderCode}</Badge>
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
                {result.order.paymentMethod === 'PAY_AT_STORE'
                  ? 'Đặt lịch & xác nhận đơn thành công!'
                  : 'Thanh toán thành công!'}
              </h1>
              <p className="text-sm text-ink-muted">{result.message}</p>
              <p className="font-heading text-xl font-bold text-ink pt-1">
                {formatCurrency(result.order.totalAmount)}
              </p>
            </div>

            {result.order.bookings.map((bk) => (
              <div
                key={bk.bookingId}
                className="mx-auto flex flex-col items-center gap-3 rounded-2xl border border-dashed border-surface-strong bg-surface-subtle p-5"
              >
                <div className="font-heading font-bold text-ink">{bk.serviceName}</div>
                <div className="text-xs text-ink-muted">
                  {bk.branchName} · {formatDateVi(bk.bookingDate)} ({bk.startTime} - {bk.endTime}) · Bé {bk.petName}
                </div>
                <div className="rounded-xl border border-surface-border bg-white p-3">
                  <QRCodeSVG id={`qr-svg-${bk.bookingId}`} value={bk.qrToken} size={160} />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDownloadQr(bk.bookingId, result.order!.orderCode)}
                >
                  <Download className="w-3.5 h-3.5" /> Lưu ảnh QR
                </Button>
                <p className="text-xs font-medium text-ink-muted">
                  Đưa mã QR này cho lễ tân tại chi nhánh để check-in nhanh (Mã đơn #{result.order?.orderCode})
                </p>
              </div>
            ))}

            {result.order.productItems.length > 0 && (
              <div className="rounded-2xl border border-surface-border bg-surface-subtle p-4 text-left space-y-2.5">
                <div className="flex items-center gap-2 font-heading text-sm font-bold text-ink">
                  <ShoppingBag className="w-4 h-4 text-ink" /> Sản phẩm đã mua ({result.order.productItems.length})
                </div>
                <ul className="divide-y divide-surface-border text-sm">
                  {result.order.productItems.map((item, idx) => (
                    <li key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-ink-body">
                        {item.name} <strong className="text-ink-muted">×{item.quantity}</strong>
                      </span>
                      <span className="font-semibold text-ink whitespace-nowrap">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-muted">
                  Phương thức nhận hàng:{' '}
                  <strong className="text-ink">
                    {result.order.deliveryMethod === 'PICKUP_AT_BRANCH'
                      ? 'Nhận trực tiếp tại chi nhánh'
                      : 'Giao hàng tận nơi'}
                  </strong>
                </p>
                {result.order.shippingAddress && (
                  <p className="text-xs text-ink-muted">
                    Địa chỉ giao: <strong className="text-ink">{result.order.shippingAddress}</strong>
                  </p>
                )}
              </div>
            )}

            {!user && (
              <div className="rounded-xl border border-surface-border bg-surface-subtle px-4 py-3 text-xs text-ink-muted">
                Bạn đang đặt hàng với tư cách khách vãng lai — hãy lưu lại ảnh QR (nếu có lịch hẹn) và kiểm tra Email xác nhận đơn hàng.
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3">
              {user ? (
                result.order.bookings.length > 0 ? (
                  <>
                    <Link
                      to={ROUTES.ACCOUNT_BOOKINGS}
                      className={buttonVariants({ variant: 'cta', size: 'md' })}
                    >
                      Xem vé QR lịch hẹn
                    </Link>
                    <Link
                      to={result.order.productItems.length > 0 ? ROUTES.ACCOUNT_ORDERS : ROUTES.HOME}
                      className={buttonVariants({ variant: 'secondary', size: 'md' })}
                    >
                      {result.order.productItems.length > 0 ? 'Xem đơn hàng' : 'Về trang chủ'}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to={ROUTES.ACCOUNT_ORDERS}
                      className={buttonVariants({ variant: 'cta', size: 'md' })}
                    >
                      Xem đơn hàng của tôi
                    </Link>
                    <Link
                      to={ROUTES.HOME}
                      className={buttonVariants({ variant: 'secondary', size: 'md' })}
                    >
                      Tiếp tục mua sắm
                    </Link>
                  </>
                )
              ) : (
                <>
                  <Link
                    to={ROUTES.HOME}
                    className={buttonVariants({ variant: 'cta', size: 'md' })}
                  >
                    Tiếp tục khám phá PetCare
                  </Link>
                  <Link
                    to={`${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.ACCOUNT_ORDERS)}`}
                    className={buttonVariants({ variant: 'secondary', size: 'md' })}
                  >
                    Đăng nhập tài khoản
                  </Link>
                </>
              )}
            </div>
          </Card>
        ) : (
          <Card className="mx-auto max-w-lg space-y-4 text-center">
            <XCircle className="mx-auto h-14 w-14 text-red-600" />
            <h1 className="font-serif text-3xl font-semibold text-ink">Thanh toán chưa hoàn tất</h1>
            <p className="text-sm text-ink-muted">{result?.message ?? 'Vui lòng thử thanh toán lại.'}</p>
            <Link to={ROUTES.CART} className={buttonVariants({ variant: 'cta', size: 'md' })}>
              Quay lại giỏ hàng
            </Link>
          </Card>
        )}
      </Container>
    </>
  );
}
