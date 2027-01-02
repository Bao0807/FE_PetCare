'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { APIProvider, Map as GoogleMap, Marker } from '@vis.gl/react-google-maps';
import { CalendarCheck, Compass, ExternalLink, MapPin, Phone } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Badge, Breadcrumb, Button, Card, Container, RatingStars, SeoHead } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { EVENT_NAMES, ROUTES, routeHelpers } from '@common/constants';
import type { Branch } from '@common/types';
import { useGeolocation, useTrackEvent } from '@common/hooks';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsEmbedUrl,
  haversineDistanceKm,
  isInternalRole,
} from '@common/utils';
import { branchService } from '@services/branch.service';
import { useAuthStore } from '@stores/auth.store';

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

export interface StoreLocatorPageProps {
  initialBranches?: Branch[];
}

export default function StoreLocatorPage({ initialBranches }: StoreLocatorPageProps = {}) {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const { coords, loading: geoLoading, error: geoError, requestLocation } = useGeolocation();
  const track = useTrackEvent();
  const [selectedId, setSelectedId] = useState<string>('');

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
    initialData: initialBranches,
  });

  const sortedBranches = useMemo(() => {
    const withDist = branches.map((b) => ({
      ...b,
      distanceKm: coords ? haversineDistanceKm(coords.lat, coords.lng, b.lat, b.lng) : null,
    }));
    if (coords) {
      withDist.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }
    return withDist;
  }, [branches, coords]);

  useEffect(() => {
    if (sortedBranches.length === 0) return;
    if (coords) {
      setSelectedId(sortedBranches[0].id);
      return;
    }
    if (!selectedId || !sortedBranches.some((b) => b.id === selectedId)) {
      setSelectedId(sortedBranches[0].id);
    }
  }, [coords, selectedId, sortedBranches]);

  const activeBranch = sortedBranches.find((b) => b.id === selectedId) ?? sortedBranches[0];

  const handleLocate = () => {
    requestLocation();
    track({ eventName: EVENT_NAMES.BRANCH_LOCATE, entityType: 'BRANCH' });
  };

  return (
    <>
      <SeoHead
        title="Hệ thống Chi nhánh PetCare gần nhất"
        description="Tìm chi nhánh Spa & Phòng khám Thú y PetCare gần bạn nhất, xem giờ mở cửa, chỉ đường nhanh và đặt lịch khung giờ trống."
        canonicalPath={ROUTES.BRANCHES}
      />
      <Container className="py-6 sm:py-8 space-y-5 sm:space-y-6">
        <Breadcrumb items={[{ label: 'Hệ thống chi nhánh' }]} />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <h1 className="inline-flex items-center gap-2.5 sm:gap-3 font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-ink">
            <MapPin className="w-6 h-6 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Hệ thống Chi nhánh PetCare</span>
          </h1>
          <Button variant="secondary" onClick={handleLocate} isLoading={geoLoading} className="w-full sm:w-auto">
            <Compass className="w-4 h-4 text-primary" /> Tìm chi nhánh gần tôi
          </Button>
        </div>
        {geoError && <p className="text-sm font-medium text-red-600">{geoError}</p>}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {sortedBranches.map((branch, idx) => (
              <Card
                key={branch.id}
                interactive
                onClick={() => setSelectedId(branch.id)}
                className={activeBranch?.id === branch.id ? 'border-ink ring-1 ring-ink' : ''}
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={routeHelpers.branchDetail(branch.slug)}
                    onClick={(e) => e.stopPropagation()}
                    className="font-heading text-base font-bold text-ink hover:text-primary transition-colors"
                  >
                    {branch.name}
                  </Link>
                  {branch.distanceKm !== null && (
                    <Badge variant={idx === 0 ? 'success' : 'neutral'}>
                      {idx === 0 ? `Gần nhất · ${branch.distanceKm} km` : `${branch.distanceKm} km`}
                    </Badge>
                  )}
                </div>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-muted">
                  <MapPin className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" /> {branch.address}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                  <Phone className="w-3.5 h-3.5 text-ink-muted" /> {branch.phone} · {branch.openHours}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <RatingStars rating={branch.ratingAvg} count={branch.reviewCount} />
                  <div className="flex gap-2">
                    <a
                      href={buildGoogleMapsDirectionsUrl(branch.lat, branch.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                    >
                      Chỉ đường <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {isInternal ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled
                        onClick={(e) => e.stopPropagation()}
                        title="Tài khoản nội bộ chỉ được xem, không thể đặt lịch"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" /> Chỉ xem
                      </Button>
                    ) : (
                      <Link
                        to={routeHelpers.bookingWithBranch(branch.id)}
                        onClick={(e) => e.stopPropagation()}
                        className={buttonVariants({ variant: 'cta', size: 'sm' })}
                      >
                        <CalendarCheck className="w-3.5 h-3.5" /> Đặt lịch
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card padded={false} className="relative z-0 isolate overflow-hidden lg:col-span-7 min-h-[300px] sm:min-h-[420px] flex flex-col">
            {GOOGLE_MAPS_KEY && activeBranch ? (
              <APIProvider apiKey={GOOGLE_MAPS_KEY}>
                <GoogleMap
                  key={activeBranch.id}
                  defaultCenter={{ lat: activeBranch.lat, lng: activeBranch.lng }}
                  defaultZoom={14}
                  className="h-full min-h-[300px] sm:min-h-[420px] w-full flex-1"
                >
                  {sortedBranches.map((b) => (
                    <Marker
                      key={b.id}
                      position={{ lat: b.lat, lng: b.lng }}
                      title={b.name}
                      onClick={() => setSelectedId(b.id)}
                    />
                  ))}
                </GoogleMap>
              </APIProvider>
            ) : activeBranch ? (
              <iframe
                title={`Bản đồ ${activeBranch.name}`}
                src={buildGoogleMapsEmbedUrl(activeBranch.lat, activeBranch.lng)}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-[300px] sm:h-[460px] w-full flex-1 border-0 bg-surface-subtle"
              />
            ) : null}
            {activeBranch && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border bg-white px-5 py-3.5">
                <div className="min-w-0">
                  <div className="truncate font-heading text-sm font-bold text-ink">{activeBranch.name}</div>
                  <div className="truncate text-xs text-ink-muted">{activeBranch.address}</div>
                </div>
                <a
                  href={buildGoogleMapsDirectionsUrl(activeBranch.lat, activeBranch.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  Mở trên Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </Card>
        </div>
      </Container>
    </>
  );
}
