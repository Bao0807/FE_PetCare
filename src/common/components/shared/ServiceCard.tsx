import { CalendarCheck, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES, routeHelpers } from '@common/constants';
import type { PetService } from '@common/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PriceDisplay } from './PriceDisplay';
import { RatingStars } from './RatingStars';

export function ServiceCard({ service, branchId }: { service: PetService; branchId?: string }) {
  const bookingUrl = branchId
    ? routeHelpers.bookingWithBranch(branchId, service.id)
    : `${ROUTES.BOOKING}?serviceId=${service.id}`;

  return (
    <Card
      padded={false}
      className="flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-zinc-400"
    >
      <Link
        to={routeHelpers.serviceDetail(service.slug)}
        className="relative block aspect-[16/10] overflow-hidden bg-surface-subtle cursor-pointer"
      >
        <img
          src={service.imageUrl}
          alt={service.name}
          width={480}
          height={300}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <Badge variant="dark" className="absolute left-3 top-3">
          <Clock className="w-3 h-3" aria-hidden="true" />
          {service.durationMinutes} phút
        </Badge>
      </Link>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <Link
          to={routeHelpers.serviceDetail(service.slug)}
          className="line-clamp-2 font-heading text-base sm:text-lg font-bold text-ink hover:text-primary transition-colors cursor-pointer"
        >
          {service.name}
        </Link>
        <p className="line-clamp-2 text-sm text-ink-muted">{service.shortDescription}</p>
        <RatingStars rating={service.ratingAvg} count={service.reviewCount} />
        <div className="mt-auto flex flex-col gap-3 pt-3">
          <PriceDisplay price={service.price} originalPrice={service.originalPrice} size="md" />
          <Link to={bookingUrl} className="block">
            <Button variant="primary" size="sm" fullWidth>
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
              Đặt lịch khung giờ
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}
