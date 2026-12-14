import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { APIProvider, Map as GoogleMap, Marker } from '@vis.gl/react-google-maps';
import { CalendarCheck, Compass, ExternalLink, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Breadcrumb, Button, Card, Container, RatingStars, SeoHead } from '@common/components';
import { EVENT_NAMES, ROUTES, routeHelpers } from '@common/constants';
import { useGeolocation, useTrackEvent } from '@common/hooks';
import { buildGoogleMapsDirectionsUrl, haversineDistanceKm } from '@common/utils';
import { branchService } from '@services/branch.service';

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function buildOsmEmbedUrl(lat: number, lng: number): string {
  const delta = 0.012;
  const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

export default function StoreLocatorPage() {
  const { coords, loading: geoLoading, error: geoError, requestLocation } = useGeolocation();
  const track = useTrackEvent();
  const [selectedId, setSelectedId] = useState<string>('br_q1');

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.getBranches(),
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
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Hệ thống chi nhánh' }]} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Hệ thống Chi nhánh PetCare
            </h1>
            <p className="text-sm text-ink-muted">
              Chọn chi nhánh gần bạn nhất để xem giờ mở cửa, chỉ đường nhanh và đặt lịch Spa cho bé.
            </p>
          </div>
          <Button variant="primary" onClick={handleLocate} isLoading={geoLoading}>
            <Compass className="w-4 h-4" /> Tìm chi nhánh gần tôi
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
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button variant="secondary" size="sm">
                        Chỉ đường <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                    </a>
                    <Link to={routeHelpers.bookingWithBranch(branch.id)} onClick={(e) => e.stopPropagation()}>
                      <Button variant="cta" size="sm">
                        <CalendarCheck className="w-3.5 h-3.5" /> Đặt lịch
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card padded={false} className="relative z-0 isolate overflow-hidden lg:col-span-7 min-h-[420px] flex flex-col">
            {GOOGLE_MAPS_KEY && activeBranch ? (
              <APIProvider apiKey={GOOGLE_MAPS_KEY}>
                <GoogleMap
                  defaultCenter={{ lat: activeBranch.lat, lng: activeBranch.lng }}
                  center={{ lat: activeBranch.lat, lng: activeBranch.lng }}
                  defaultZoom={14}
                  className="h-full min-h-[420px] w-full flex-1"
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
                src={buildOsmEmbedUrl(activeBranch.lat, activeBranch.lng)}
                loading="lazy"
                className="h-[460px] w-full flex-1 border-0 bg-surface-subtle"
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
                  rel="noreferrer"
                >
                  <Button variant="secondary" size="sm">
                    Mở trên Google Maps <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                </a>
              </div>
            )}
          </Card>
        </div>
      </Container>
    </>
  );
}
