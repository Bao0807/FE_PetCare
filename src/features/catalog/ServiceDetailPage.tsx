import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Clock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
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
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import { catalogService } from '@services/catalog.service';

export default function ServiceDetailPage() {
  const { slug = '' } = useParams();
  const track = useTrackEvent();

  const { data: service, isLoading } = useQuery({
    queryKey: ['service', slug],
    queryFn: () => catalogService.getServiceBySlug(slug),
    enabled: Boolean(slug),
  });

  const { data: relatedProducts } = useQuery({
    queryKey: ['service-cross-sell'],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 4 }),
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
          action={<Link to={ROUTES.SERVICES}><Button variant="primary">Xem danh mục dịch vụ</Button></Link>}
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
        ogImage={service.imageUrl}
      />
      <JsonLd data={buildServiceJsonLd(service)} />
      <Container className="py-8 space-y-12">
        <Breadcrumb items={[{ label: 'Dịch vụ', path: ROUTES.SERVICES }, { label: service.name }]} />
        <Card className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src={service.imageUrl}
              alt={service.name}
              width={640}
              height={420}
              className="aspect-[16/10] w-full rounded-2xl border border-surface-border object-cover bg-surface-subtle"
            />
          </div>
          <div className="space-y-4 lg:col-span-7">
            <Badge variant="dark">
              <Clock className="w-3.5 h-3.5" /> Thời lượng dự kiến: {service.durationMinutes} phút
            </Badge>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">{service.name}</h1>
            <RatingStars rating={service.ratingAvg} count={service.reviewCount} />
            <PriceDisplay price={service.price} originalPrice={service.originalPrice} size="lg" />
            <p className="text-sm sm:text-base text-ink-body leading-relaxed">{service.description}</p>
            <Link to={`${ROUTES.BOOKING}?serviceId=${service.id}`} className="inline-block pt-2">
              <Button variant="cta" size="lg">
                <CalendarCheck className="w-4 h-4" /> Chọn chi nhánh &amp; khung giờ trống
              </Button>
            </Link>
          </div>
        </Card>

        <section className="space-y-4">
          <h2 className="font-heading text-xl font-bold tracking-tight text-ink">
            Gợi ý mua kèm khi đến làm dịch vụ (Giảm thêm 10% + Freeship tại quầy)
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {(relatedProducts?.items ?? []).map((p) => (
              <ProductCard key={p.id} product={p} isCrossSell />
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
