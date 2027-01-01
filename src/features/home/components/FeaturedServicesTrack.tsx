'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Clock, Scissors } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Badge, Container, Skeleton } from '@common/components';
import { ROUTES, routeHelpers } from '@common/constants';
import type { PetService } from '@common/types';
import { cn, formatCurrency, formatServiceDuration, resolveImageUrl } from '@common/utils';

gsap.registerPlugin(ScrollTrigger);

interface FeaturedServicesTrackProps {
  services: PetService[];
  isLoading: boolean;
}

export function FeaturedServicesTrack({ services, isLoading }: FeaturedServicesTrackProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const showcaseServices = services.slice(0, 6);
  const enableStickyTrack = !isLoading && showcaseServices.length > 2 && !prefersReducedMotion;

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const track = trackRef.current;
    if (!outer || !track || !enableStickyTrack) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Pure CSS sticky container + horizontal GSAP scrub — never uses `pin: true`,
      // so GSAP never reparents DOM nodes away from React's reconciler.
      mm.add('(min-width: 1024px)', () => {
        const getScrollDistance = () => Math.max(0, track.scrollWidth - track.clientWidth);

        gsap.to(track, {
          x: () => -getScrollDistance(),
          ease: 'none',
          scrollTrigger: {
            trigger: outer,
            start: 'top 64px',
            end: 'bottom bottom',
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
      });

      return () => mm.revert();
    }, outerRef);

    return () => ctx.revert();
  }, [enableStickyTrack, showcaseServices.length]);

  return (
    <div
      ref={outerRef}
      className={cn(
        'relative w-full border-y border-surface-border bg-surface-subtle',
        enableStickyTrack && 'lg:h-[200vh]'
      )}
    >
      <section
        aria-label="Trải nghiệm dịch vụ nổi bật"
        className={cn(
          'py-16 sm:py-20',
          enableStickyTrack &&
          'lg:sticky lg:top-16 lg:flex lg:min-h-[calc(100vh-4rem)] lg:flex-col lg:justify-center lg:overflow-x-clip lg:py-10'
        )}
      >
        <Container className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                Danh mục trải nghiệm
              </div>
              <h2 className="inline-flex items-center gap-2.5 font-serif text-[clamp(1.75rem,3vw,2.6rem)] font-semibold tracking-tight text-ink">
                <Scissors className="w-5 h-5 sm:w-6 sm:h-6 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Dịch vụ Spa &amp; Thú y được yêu thích</span>
              </h2>
            </div>

            <Link
              to={ROUTES.SERVICES}
              className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
            >
              <span>Xem toàn bộ dịch vụ</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-96" />
              ))}
            </div>
          ) : (
            <div
              ref={trackRef}
              className={cn(
                'flex gap-5 sm:gap-6 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar will-change-transform',
                enableStickyTrack && 'lg:overflow-visible lg:pb-0'
              )}
            >
              {showcaseServices.map((service) => (
                <article
                  key={service.id}
                  className="group w-[82vw] sm:w-[350px] lg:w-[390px] xl:w-[420px] shrink-0 snap-start flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-white transition-colors duration-200 hover:border-zinc-400"
                >
                  <Link
                    to={routeHelpers.serviceDetail(service.slug)}
                    data-cursor-label="Xem dịch vụ"
                    className="relative block aspect-[16/10] overflow-hidden bg-surface-subtle cursor-pointer"
                  >
                    <img
                      src={resolveImageUrl(service.imageObjectKey || service.imageUrl, '/images/srv-grooming-korean.webp')}
                      alt={service.name}
                      width={640}
                      height={400}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <Badge
                      variant="neutral"
                      className="absolute left-3.5 top-3.5 rounded-full bg-white/95 backdrop-blur-sm shadow-sm text-ink"
                    >
                      <Clock className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                      {formatServiceDuration(service.durationMinutes, service.category, true)}
                    </Badge>
                  </Link>

                  <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:p-6">
                    <div className="space-y-2">
                      <h3 className="font-serif text-lg sm:text-xl font-semibold leading-snug text-ink line-clamp-2">
                        <Link
                          to={routeHelpers.serviceDetail(service.slug)}
                          className="hover:text-primary transition-colors cursor-pointer"
                        >
                          {service.name}
                        </Link>
                      </h3>
                      <p className="text-xs sm:text-sm text-ink-muted leading-relaxed line-clamp-2">
                        {service.shortDescription}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-surface-border pt-4">
                      <div className="text-sm font-bold text-ink">
                        <span className="text-xs font-normal text-ink-muted mr-1">từ</span>
                        {formatCurrency(service.price)}
                      </div>
                      <Link
                        to={routeHelpers.serviceDetail(service.slug)}
                        className="editorial-link text-xs sm:text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                      >
                        <span>Xem trải nghiệm</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
