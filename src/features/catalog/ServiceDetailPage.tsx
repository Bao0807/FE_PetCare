'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Clock } from 'lucide-react';
import { Link, useParams, useSearchParams } from '@lib/router-compat';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  JsonLd,
  PriceDisplay,
  ProductCard,
  RatingStars,
  SeoHead,
  Skeleton,
  buildServiceJsonLd,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { EVENT_NAMES, ROUTES, routeHelpers } from '@common/constants';
import type { PaginatedResult, PetService, Product } from '@common/types';
import { useTrackEvent } from '@common/hooks';
import {
  formatServiceDuration,
  getInternalRoleLabel,
  isInternalRole,
  resolveImageUrl,
} from '@common/utils';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import { ReviewsSection } from './components/ReviewsSection';

export interface ServiceDetailPageProps {
  initialSlug?: string;
  initialService?: PetService | null;
  initialRelatedProducts?: PaginatedResult<Product>;
}

export default function ServiceDetailPage({
  initialSlug,
  initialService,
  initialRelatedProducts,
}: ServiceDetailPageProps = {}) {
  const routeParams = useParams();
  const slug = initialSlug ?? routeParams.slug ?? '';
  const [params] = useSearchParams();
  const branchId = params.get('branchId');
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const track = useTrackEvent();

  const { data: service, isLoading } = useQuery({
    queryKey: ['service', slug],
    queryFn: () => catalogService.getServiceBySlug(slug),
    enabled: Boolean(slug),
    initialData: initialService ?? undefined,
  });

  const { data: relatedProducts } = useQuery({
    queryKey: ['service-cross-sell'],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 4 }),
    initialData: initialRelatedProducts,
  });

  useEffect(() => {
    if (!service) return;
    track({
      eventName: EVENT_NAMES.SERVICE_VIEW,
      entityType: 'SERVICE',
      entityId: service.id,
      value: service.price,
      metadata: { category: service.category },
    });
  }, [service, track]);

  if (isLoading) {
    return <Container className="py-10"><Skeleton className="h-96" /></Container>;
  }

  if (!service) {
    return (
      <Container className="py-12">
        <EmptyState
          title="Không tìm thấy dịch vụ"
          description="Vui lòng chọn dịch vụ khác trong danh mục PetCare."
          action={
            <Link to={ROUTES.SERVICES} className={buttonVariants({ variant: 'secondary' })}>
              Xem danh mục dịch vụ
            </Link>
          }
        />
      </Container>
    );
  }

  return (
    <>
      <SeoHead
        title={service.name}
        description={service.shortDescription}
        canonicalPath={`/dich-vu/${service.slug}`}
        ogImage={service.imageObjectKey || service.imageUrl}
      />
      <JsonLd data={buildServiceJsonLd(service)} />
      <Container className="py-8 space-y-12">
        <Breadcrumb items={[{ label: 'Dịch vụ', path: ROUTES.SERVICES }, { label: service.name }]} />
        <Card className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src={resolveImageUrl(service.imageObjectKey || service.imageUrl, '/images/srv-grooming-korean.webp')}
              alt={service.name}
              width={640}
              height={420}
              className="aspect-[16/10] w-full rounded-2xl border border-surface-border object-cover bg-surface-subtle"
            />
          </div>
          <div className="space-y-4 lg:col-span-7">
            <Badge variant="neutral" className="rounded-full px-3 py-1 text-ink">
              <Clock className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              Thời lượng dự kiến: {formatServiceDuration(service.durationMinutes, service.category)}
            </Badge>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight leading-tight text-ink">{service.name}</h1>
            <RatingStars rating={service.ratingAvg} count={service.reviewCount} />
            <PriceDisplay price={service.price} originalPrice={service.originalPrice} size="lg" />
            <p className="text-sm sm:text-base text-ink-body leading-relaxed">{service.description}</p>
            <div className="pt-2 space-y-2">
              {isInternal ? (
                <>
                  <Button
                    variant="secondary"
                    size="lg"
                    disabled
                    title="Tài khoản nội bộ chỉ được xem, không thể đặt lịch"
                    className="w-full sm:w-auto"
                  >
                    <CalendarCheck className="w-4 h-4" /> Chọn chi nhánh &amp; khung giờ trống
                  </Button>
                  <p className="text-xs text-ink-muted">
                    Bạn đang xem bằng tài khoản <strong className="text-ink">{getInternalRoleLabel(user?.role)}</strong> — chức năng đặt lịch đang được vô hiệu hóa.
                  </p>
                </>
              ) : (
                <Link
                  to={branchId ? routeHelpers.bookingWithBranch(branchId, service.id) : `${ROUTES.BOOKING}?serviceId=${service.id}`}
                  className={buttonVariants({ variant: 'cta', size: 'lg', className: 'w-full sm:w-auto' })}
                >
                  <CalendarCheck className="w-4 h-4" /> Chọn chi nhánh &amp; khung giờ trống
                </Link>
              )}
            </div>
          </div>
        </Card>

        <ReviewsSection
          targetType="SERVICE"
          targetId={service.id}
          slug={service.slug}
          ratingAvg={service.ratingAvg}
          reviewCount={service.reviewCount}
          initialReviews={service.reviews}
        />

        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Gợi ý mua kèm khi đến làm dịch vụ (Giảm thêm 10% + Freeship tại quầy)
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {(relatedProducts?.items ?? []).map((p) => (
              <ProductCard key={p.id} product={p} isCrossSell />
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
