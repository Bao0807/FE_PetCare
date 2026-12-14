import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, LogOut, QrCode, ShoppingBag } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  Modal,
  SeoHead,
} from '@common/components';
import { BOOKING_STATUS_META, ORDER_STATUS_META, ROUTES } from '@common/constants';
import { formatCurrency, formatDateTimeVi, formatDateVi } from '@common/utils';
import { orderService } from '@services/order.service';
import { useAuthStore } from '@stores/auth.store';

export default function AccountOrdersPage() {
  const { user, logout } = useAuthStore();
  const [selectedQr, setSelectedQr] = useState<{ title: string; orderCode: string; token: string } | null>(null);

  const { data: orders = [] } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => orderService.getMyOrders(),
  });

  return (
    <>
      <SeoHead title="Đơn hàng & Lịch hẹn của tôi" description="Quản lý lịch hẹn và đơn hàng PetCare." noIndex />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Đơn hàng & Lịch hẹn' }]} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Đơn hàng &amp; Lịch hẹn của tôi
            </h1>
            {user && (
              <p className="text-sm text-ink-muted">
                {user.fullName} · {user.email} · Mã giới thiệu: <strong className="text-ink">{user.referralCode}</strong>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(user?.role === 'STAFF' || user?.role === 'ADMIN') && (
              <Link to={ROUTES.STAFF_CHECKIN}>
                <Button variant="secondary" size="sm">
                  <QrCode className="w-4 h-4" /> Check-in QR
                </Button>
              </Link>
            )}
            {user?.role === 'ADMIN' && (
              <Link to={ROUTES.ADMIN_DASHBOARD}>
                <Button variant="primary" size="sm">
                  <BarChart3 className="w-4 h-4" /> Bảng điều khiển
                </Button>
              </Link>
            )}
            {user && (
              <Button variant="ghost" size="sm" onClick={logout}>
                <LogOut className="w-4 h-4" /> Đăng xuất
              </Button>
            )}
          </div>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            title="Bạn chưa có đơn hàng hay lịch hẹn nào"
            description="Đặt lịch Spa đầu tiên hoặc mua phụ kiện thú cưng để nhận mã QR check-in ngay."
            action={<Link to={ROUTES.BOOKING}><Button variant="cta">Đặt lịch ngay</Button></Link>}
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.status];
              return (
                <Card key={order.orderId} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-bold text-ink">#{order.orderCode}</span>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-ink-muted">{formatDateTimeVi(order.createdAt)}</div>
                      <div className="font-heading font-bold text-ink">{formatCurrency(order.totalAmount)}</div>
                    </div>
                  </div>
                  {order.bookings.map((bk) => (
                    <div
                      key={bk.bookingId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-border bg-surface-subtle p-3.5 text-sm"
                    >
                      <div>
                        <div className="font-heading font-semibold text-ink">{bk.serviceName} (Bé {bk.petName})</div>
                        <div className="text-xs text-ink-muted">{bk.branchName} · {formatDateVi(bk.bookingDate)} ({bk.startTime} - {bk.endTime})</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={BOOKING_STATUS_META[bk.status].variant}>{BOOKING_STATUS_META[bk.status].label}</Badge>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setSelectedQr({ title: bk.serviceName, orderCode: order.orderCode, token: bk.qrToken })}
                        >
                          <QrCode className="w-4 h-4" /> Mã QR
                        </Button>
                      </div>
                    </div>
                  ))}
                  {order.productItems.length > 0 && (
                    <div className="rounded-xl border border-surface-border bg-surface-subtle p-3.5 text-sm space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                        <ShoppingBag className="w-3.5 h-3.5 text-ink" /> Sản phẩm trong đơn
                      </div>
                      {order.productItems.map((item) => (
                        <div key={item.productId} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span>{item.name} <strong>×{item.quantity}</strong></span>
                          <span className="font-semibold text-ink">{formatCurrency(item.unitPrice * item.quantity)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <Modal open={Boolean(selectedQr)} onClose={() => setSelectedQr(null)} title="Mã QR Check-in tại chi nhánh">
          {selectedQr && (
            <div className="flex flex-col items-center gap-4 text-center">
              <p className="text-sm text-ink-muted">
                Đưa mã QR này cho lễ tân khi đến chi nhánh PetCare cho dịch vụ <strong className="text-ink">{selectedQr.title}</strong>.
              </p>
              <div className="rounded-2xl border border-surface-border bg-white p-4">
                <QRCodeSVG value={selectedQr.token} size={200} />
              </div>
              <Badge variant="dark">Mã đơn hàng: #{selectedQr.orderCode}</Badge>
            </div>
          )}
        </Modal>
      </Container>
    </>
  );
}
