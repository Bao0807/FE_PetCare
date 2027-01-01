'use client';

import { CalendarCheck, Home, ShoppingBag } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Card, Container, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { isInternalRole } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';

export default function NotFoundPage() {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  return (
    <>
      <SeoHead
        title="404 — Không tìm thấy trang"
        description="Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển."
        noIndex
      />
      <Container className="py-16 sm:py-24">
        <Card className="mx-auto max-w-lg text-center space-y-5 py-10">
          <div className="inline-flex items-center justify-center rounded-full border border-surface-border bg-surface-subtle px-3.5 py-1 font-mono text-xs font-bold text-ink">
            LỖI 404
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
              Không tìm thấy trang bạn yêu cầu
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Đường dẫn có thể đã bị thay đổi, hết hạn hoặc nhập sai chính tả. Hãy chọn điểm đến bên dưới để tiếp tục trải nghiệm PetCare.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              to={ROUTES.HOME}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 font-heading text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
            >
              <Home className="w-4 h-4" /> Về trang chủ
            </Link>
            {!isInternal && (
              <Link
                to={ROUTES.BOOKING}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-surface-strong bg-white px-5 py-2 font-heading text-sm font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
              >
                <CalendarCheck className="w-4 h-4" /> Đặt lịch Spa
              </Link>
            )}
            <Link
              to={ROUTES.PRODUCTS}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-surface-strong bg-white px-5 py-2 font-heading text-sm font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
            >
              <ShoppingBag className="w-4 h-4" /> Xem sản phẩm
            </Link>
          </div>
        </Card>
      </Container>
    </>
  );
}
