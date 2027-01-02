'use client';

import { useQuery } from '@tanstack/react-query';
import { APIProvider, Map as GoogleMap, Marker } from '@vis.gl/react-google-maps';
import { CalendarCheck, Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import { Link, useParams } from '@lib/router-compat';
import {
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  JsonLd,
  RatingStars,
  SeoHead,
  ServiceCard,
  Skeleton,
  buildLocalBusinessJsonLd,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES, routeHelpers } from '@common/constants';
import type { Branch, PetService } from '@common/types';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsEmbedUrl,
  isInternalRole,
  resolveImageUrl,
} from '@common/utils';
import { branchService } from '@services/branch.service';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

export interface BranchDetailPageProps {
  initialSlug?: string;
  initialBranch?: Branch | null;
  initialServices?: PetService[];
}

export default function BranchDetailPage({
  initialSlug,
  initialBranch,
  initialServices,
}: BranchDetailPageProps = {}) {
  const routeParams = useParams();
  const slug = initialSlug ?? routeParams.slug ?? '';
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);

  const { data: branch, isLoading } = useQuery({
    queryKey: ['branch', slug],
    queryFn: () => branchService.getBranchBySlug(slug),
    enabled: Boolean(slug),
    initialData: initialBranch ?? undefined,
  });

  const { data: services = [] } = useQuery({
    queryKey: ['services'],
    queryFn: () => catalogService.getServices(),
    initialData: initialServices,
  });

  if (isLoading) return <Container className="py-10"><Skeleton className="h-80" /></Container>;

  if (!branch) {
    return (
      <Container className="py-12">
        <EmptyState
          title="Không tìm thấy chi nhánh"
          description="Vui lòng xem danh sách các chi nhánh đang hoạt động của PetCare."
          action={
            <Link to={ROUTES.BRANCHES} className={buttonVariants({ variant: 'secondary' })}>
              Xem tất cả chi nhánh
            </Link>
          }
        />
      </Container>
    );
  }

  const branchServices = services.filter((s) => branch.servicesAvailable.includes(s.id));

  return (
    <>
      <SeoHead
        title={`${branch.name} — Spa & Phòng khám Thú y ${branch.district}`}
        description={`Đặt lịch Spa, tiêm phòng và mua phụ kiện thú cưng tại ${branch.name} (${branch.address}). Mở cửa ${branch.openHours}.`}
        canonicalPath={routeHelpers.branchDetail(branch.slug)}
        ogImage={branch.imageUrl}
      />
      <JsonLd data={buildLocalBusinessJsonLd(branch)} />
      <Container className="py-8 space-y-10">
        <Breadcrumb items={[{ label: 'Chi nhánh', path: ROUTES.BRANCHES }, { label: branch.name }]} />
        <Card className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src={resolveImageUrl(branch.imageUrl, '/images/banner-spa-hero.webp')}
              alt={branch.name}
              width={640}
              height={400}
              className="aspect-[16/10] w-full rounded-2xl border border-surface-border object-cover bg-surface-subtle"
            />
          </div>
          <div className="space-y-4 lg:col-span-7">
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">{branch.name}</h1>
            <RatingStars rating={branch.ratingAvg} count={branch.reviewCount} />
            <div className="space-y-2 text-sm text-ink-body">
              <p className="flex items-start gap-2"><MapPin className="w-4 h-4 text-ink-muted mt-0.5 shrink-0" /> {branch.address}</p>
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-ink-muted shrink-0" /> Hotline chi nhánh:{' '}
                <a
                  href={`tel:${branch.phone.replace(/[^\d+]/g, '')}`}
                  className="font-semibold text-primary hover:underline"
                >
                  {branch.phone}
                </a>
              </p>
              <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-ink-muted shrink-0" /> Giờ mở cửa: {branch.openHours}</p>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3 pt-2">
              {isInternal ? (
                <Button
                  variant="secondary"
                  size="lg"
                  disabled
                  title="Tài khoản nội bộ chỉ được xem, không thể đặt lịch"
                  className="w-full sm:w-auto"
                >
                  <CalendarCheck className="w-4 h-4" /> Đặt lịch tại chi nhánh này
                </Button>
              ) : (
                <Link
                  to={routeHelpers.bookingWithBranch(branch.id)}
                  className={buttonVariants({ variant: 'cta', size: 'lg', className: 'w-full sm:w-auto' })}
                >
                  <CalendarCheck className="w-4 h-4" /> Đặt lịch tại chi nhánh này
                </Link>
              )}
              <a
                href={buildGoogleMapsDirectionsUrl(branch.lat, branch.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'w-full sm:w-auto' })}
              >
                Chỉ đường Google Maps <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </Card>

        <Card padded={false} className="overflow-hidden">
          {GOOGLE_MAPS_KEY ? (
            <APIProvider apiKey={GOOGLE_MAPS_KEY}>
              <GoogleMap
                defaultCenter={{ lat: branch.lat, lng: branch.lng }}
                defaultZoom={15}
                className="h-[260px] sm:h-[340px] w-full"
              >
                <Marker position={{ lat: branch.lat, lng: branch.lng }} title={branch.name} />
              </GoogleMap>
            </APIProvider>
          ) : (
            <iframe
              title={`Bản đồ ${branch.name}`}
              src={buildGoogleMapsEmbedUrl(branch.lat, branch.lng)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-[260px] sm:h-[340px] w-full border-0 bg-surface-subtle"
            />
          )}
        </Card>

        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Dịch vụ có sẵn tại {branch.district}
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {branchServices.map((srv) => (
              <ServiceCard key={srv.id} service={srv} branchId={branch.id} />
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
