'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, ShoppingBag, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation } from '@lib/router-compat';
import { toast } from 'sonner';
import { Badge, Button, Card, Container, SeoHead, Skeleton } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import type { OrderRecord } from '@common/types';
import { formatCurrency, formatDateVi } from '@common/utils';
import { ApiError } from '@lib/apiClient';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';

interface VerifyResultState {
  success: boolean;
  lateConflict?: boolean;
  order: OrderRecord | null;
  message: string;
}

export default function VnpayReturnPage() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const clearCart = useCartStore((s) => s.clearCart);
  const verifiedSearchRef = useRef<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifyResultState | null>(null);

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
    const rawSearch = (typeof window !== 'undefined' ? window.location.search : location.search) || '';
    if (!rawSearch || rawSearch === '?') {
      setResult({
        success: false,
        order: null,
        message: 'Thiếu thông tin tham số giao dịch thanh toán. Vui lòng kiểm tra lại trong đơn hàng của bạn.',
      });
      setLoading(false);
      return;
    }

    if (verifiedSearchRef.current === rawSearch) {
      return;
    }
    verifiedSearchRef.current = rawSearch;

    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const res = await orderService.verifyVnpayReturn(rawSearch);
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
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 409 && err.details && typeof err.details === 'object') {
          const details = err.details as {
            lateConflict?: boolean;
            order?: OrderRecord | null;
            message?: string;
          };
          if (details.lateConflict) {
            setResult({
              success: false,
              lateConflict: true,
              order: details.order ?? null,
              message:
                details.message ||
                'Đơn hàng đã hết thời gian giữ chỗ trước khi thanh toán hoàn tất. Hệ thống đã ghi nhận yêu cầu hoàn tiền tự động.',
            });
            return;
          }
        }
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
  }, [clearCart, location.search, queryClient]);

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
                {result.order.paymentMethod !== 'VNPAY'
                  ? 'Đặt đơn thành công!'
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
        ) : result?.lateConflict ? (
          <Card className="mx-auto max-w-lg space-y-4 text-center">
            <AlertTriangle className="mx-auto h-14 w-14 text-amber-600" />
            {result.order && <Badge variant="warning">Đơn hàng #{result.order.orderCode} · Chờ hoàn tiền</Badge>}
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
              Đơn hàng đã hết thời gian giữ chỗ
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">{result.message}</p>
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 text-left">
              Nếu tài khoản của bạn đã bị trừ tiền từ VNPay, giao dịch đã được ghi nhận ở trạng thái{' '}
              <strong>Chờ hoàn tiền</strong>. Đội ngũ Beokie PetCare sẽ đối soát và hoàn tiền trong 1–3 ngày làm việc hoặc hỗ trợ ngay qua mục Tin nhắn hỗ trợ.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              {user && (
                <Link to={ROUTES.ACCOUNT_ORDERS} className={buttonVariants({ variant: 'cta', size: 'md' })}>
                  Xem đơn hàng của tôi
                </Link>
              )}
              <Link to={ROUTES.ACCOUNT_MESSAGES} className={buttonVariants({ variant: 'secondary', size: 'md' })}>
                Liên hệ hỗ trợ
              </Link>
              <Link to={ROUTES.HOME} className={buttonVariants({ variant: 'ghost', size: 'md' })}>
                Về trang chủ
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="mx-auto max-w-lg space-y-4 text-center">
            <XCircle className="mx-auto h-14 w-14 text-red-600" />
            <h1 className="font-serif text-3xl font-semibold text-ink">Thanh toán chưa hoàn tất</h1>
            <p className="text-sm text-ink-muted">{result?.message ?? 'Vui lòng thử thanh toán lại.'}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link to={ROUTES.CART} className={buttonVariants({ variant: 'cta', size: 'md' })}>
                Quay lại giỏ hàng
              </Link>
              {user && (
                <Link to={ROUTES.ACCOUNT_ORDERS} className={buttonVariants({ variant: 'secondary', size: 'md' })}>
                  Đơn hàng của tôi
                </Link>
              )}
              <Link to={ROUTES.HOME} className={buttonVariants({ variant: 'ghost', size: 'md' })}>
                Về trang chủ
              </Link>
            </div>
          </Card>
        )}
      </Container>
    </>
  );
}
