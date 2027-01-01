'use client';

import { ArrowRight, CalendarCheck, Gift, Zap } from 'lucide-react';
import { Link } from '@lib/router-compat';
import {
  Button,
  Card,
  Container,
  PriceDisplay,
  ProductCard,
  Skeleton,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import type { ComboPackage, Product } from '@common/types';
import { isInternalRole, resolveImageUrl } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';

interface CuratedCommerceSectionProps {
  products: Product[];
  loadingProducts: boolean;
  combos: ComboPackage[];
}

export function CuratedCommerceSection({
  products,
  loadingProducts,
  combos,
}: CuratedCommerceSectionProps) {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  return (
    <section aria-label="Tuyển chọn sản phẩm và combo ưu đãi" className="w-full bg-white py-20 sm:py-24">
      <Container className="space-y-16">
        {(loadingProducts || products.length > 0) && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="inline-flex items-center gap-2 font-serif text-2xl sm:text-[28px] font-semibold tracking-tight text-ink">
                  <Zap className="w-5 h-5 text-red-600" aria-hidden="true" />
                  <span>Flash Sale Thú Cưng</span>
                </h2>
              </div>

              <Link
                to={ROUTES.PRODUCTS}
                className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
              >
                <span>Xem tất cả sản phẩm</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {loadingProducts ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-80" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        )}

        {combos.length > 0 && (
          <div className="space-y-6 border-t border-surface-border pt-14">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-serif text-2xl sm:text-[28px] font-semibold tracking-tight text-ink">
                <Gift className="w-5 h-5 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Combo dịch vụ & sản phẩm</span>
              </h2>

              <Link
                to={ROUTES.CAMPAIGN_COMBO}
                className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
              >
                <span>Xem tất cả Combo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {combos.slice(0, 2).map((combo) => (
                <Card key={combo.id} className="group flex flex-col sm:flex-row gap-5 items-center">
                  <div className="h-40 w-full sm:w-48 overflow-hidden rounded-xl bg-surface-subtle shrink-0">
                    <img
                      src={resolveImageUrl(combo.imageUrl, '/images/shop-combo.webp')}
                      alt={combo.name}
                      width={200}
                      height={160}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="flex-1 space-y-2.5">
                    <h3 className="font-serif text-lg sm:text-xl font-semibold leading-snug text-ink">
                      {combo.name}
                    </h3>
                    <PriceDisplay price={combo.comboPrice} originalPrice={combo.originalTotal} />
                    <div className="pt-1">
                      {isInternal ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled
                          title="Tài khoản nội bộ chỉ được xem, không thể đặt Combo"
                        >
                          <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                          Chỉ xem
                        </Button>
                      ) : (
                        <Link
                          to={`${ROUTES.BOOKING}?serviceId=${combo.serviceId}&comboId=${combo.id}`}
                          className={buttonVariants({
                            variant: 'secondary',
                            size: 'sm',
                            className: 'hover:bg-primary hover:text-white hover:border-primary',
                          })}
                        >
                          <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                          Đặt Combo ngay
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
