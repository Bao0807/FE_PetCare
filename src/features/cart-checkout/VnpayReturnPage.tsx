'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, ShoppingBag, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation } from '@lib/router-compat';
import { downloadBookingTicket } from '@common/utils/bookingTicket';
import { Badge, Button, Card, Container, SeoHead, Skeleton } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import type { OrderRecord } from '@common/types';
import { formatCurrency, formatDateVi } from '@common/utils';
import { ApiError } from '@lib/apiClient';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';
import { clearPurchasedCart } from './pendingCart';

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
  const hydrated = useAuthStore(s => s.hasHydrated);
  const pending = useRef<{ search: string; request: ReturnType<typeof orderService.verifyVnpayReturn> } | null>(null);

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifyResultState | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const rawSearch = window.location.search;
    if (!rawSearch || rawSearch === '?') {
      setResult({
        success: false,
        order: null,
        message: 'Thiếu thông tin tham số giao dịch thanh toán. Vui lòng kiểm tra lại trong đơn hàng của bạn.',
      });
      setLoading(false);
      return;
    }

    if (pending.current?.search !== rawSearch) {
      pending.current = { search: rawSearch, request: orderService.verifyVnpayReturn(rawSearch) };
    }
    const { request } = pending.current;

    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const res = await request;
        if (!active) return;
        setResult(res);
        if (res.order) {
          if (res.success) clearPurchasedCart(res.order.orderId);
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
            void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
            void queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
            setResult({
              success: false,
              lateConflict: true,
              order: details.order ?? null,
              message:
                details.message ||
                'Đơn hàng đã hết thời gian giữ chỗ hoặc bị hủy trước khi thanh toán hoàn tất. Giao dịch đã được ghi nhận để đối soát (Chờ xác nhận hoàn tiền).',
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
  }, [hydrated, location.search, queryClient]);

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
                  onClick={() => downloadBookingTicket(`qr-svg-${bk.bookingId}`, bk, result.order!.orderCode)}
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
        ) : result?.lateConflict || result?.order?.refundStatus ? (
          <Card className="mx-auto max-w-lg space-y-4 text-center">
            {result.order?.refundStatus === 'REFUNDED'
              ? <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-700" />
              : <AlertTriangle className="mx-auto h-14 w-14 text-amber-600" />}
            {result.order && <Badge variant="neutral">Đơn hàng #{result.order.orderCode}</Badge>}
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
              {result.order?.refundStatus === 'REFUNDED'
                ? 'Đã hoàn tiền (mô phỏng VNPay Sandbox)'
                : 'Chờ xác nhận hoàn tiền (VNPay Sandbox)'}
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">{result.message}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link to={ROUTES.ACCOUNT_MESSAGES} className={buttonVariants({ variant: 'cta', size: 'md' })}>
                Liên hệ hỗ trợ
              </Link>
              {user && (
                <Link to={ROUTES.ACCOUNT_ORDERS} className={buttonVariants({ variant: 'secondary', size: 'md' })}>
                  Xem đơn hàng của tôi
                </Link>
              )}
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
