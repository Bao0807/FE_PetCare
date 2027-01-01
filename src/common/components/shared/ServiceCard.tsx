'use client';

import { CalendarCheck, Clock } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { ROUTES, routeHelpers } from '@common/constants';
import type { PetService } from '@common/types';
import { formatServiceDuration, isInternalRole, resolveImageUrl } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';
import { Badge } from '../ui/Badge';
import { Button, buttonVariants } from '../ui/Button';
import { Card } from '../ui/Card';
import { PriceDisplay } from './PriceDisplay';
import { RatingStars } from './RatingStars';

export function ServiceCard({ service, branchId }: { service: PetService; branchId?: string }) {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const detailUrl = routeHelpers.serviceDetail(service.slug) + (branchId ? '?' + new URLSearchParams({ branchId }) : '');
  const bookingUrl = branchId
    ? routeHelpers.bookingWithBranch(branchId, service.id)
    : `${ROUTES.BOOKING}?serviceId=${service.id}`;

  return (
    <Card
      padded={false}
      className="flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-zinc-400"
    >
      <Link
        to={detailUrl}
        className="relative block aspect-[16/10] overflow-hidden bg-surface-subtle cursor-pointer"
      >
        <img
          src={resolveImageUrl(service.imageObjectKey || service.imageUrl, '/images/srv-grooming-korean.webp')}
          alt={service.name}
          width={480}
          height={300}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <Badge
          variant="neutral"
          className="absolute left-3 top-3 rounded-full bg-white/95 backdrop-blur-sm shadow-sm text-ink"
        >
          <Clock className="w-3 h-3 text-ink-muted" aria-hidden="true" />
          {formatServiceDuration(service.durationMinutes, service.category, true)}
        </Badge>
      </Link>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <Link
          to={detailUrl}
          className="line-clamp-2 font-serif text-base sm:text-lg font-semibold leading-snug text-ink hover:text-primary transition-colors cursor-pointer"
        >
          {service.name}
        </Link>
        <RatingStars rating={service.ratingAvg} count={service.reviewCount} />
        <div className="mt-auto flex flex-col gap-3 pt-3">
          <PriceDisplay price={service.price} originalPrice={service.originalPrice} size="md" />
          {isInternal ? (
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              disabled
              title="Tài khoản nội bộ chỉ được xem, không thể đặt lịch"
            >
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
              Chỉ xem
            </Button>
          ) : (
            <Link
              to={bookingUrl}
              className={buttonVariants({
                variant: 'secondary',
                size: 'sm',
                fullWidth: true,
                className: 'hover:bg-primary hover:text-white hover:border-primary',
              })}
            >
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
              Đặt lịch khung giờ
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
