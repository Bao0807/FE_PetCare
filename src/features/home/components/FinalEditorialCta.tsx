'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, CalendarCheck } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Container } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import { isInternalRole } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';

gsap.registerPlugin(ScrollTrigger);

export function FinalEditorialCta() {
  const sectionRef = useRef<HTMLElement>(null);
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-final-cta-bg]',
        { yPercent: -10 },
        {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} aria-label="Đặt lịch trải nghiệm Beokie PetCare" className="relative w-full overflow-hidden bg-ink py-24 sm:py-32">
      <img
        data-final-cta-bg
        src="/images/banner-combo-hero.webp"
        alt="Chăm sóc thú cưng tại Beokie PetCare"
        width={1344}
        height={756}
        loading="lazy"
        className="pointer-events-none absolute -inset-y-12 inset-x-0 h-[calc(100%+6rem)] w-full object-cover opacity-40 will-change-transform"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/55" />
      <div aria-hidden="true" className="editorial-grain pointer-events-none absolute inset-0 opacity-[0.03]" />

      <Container className="relative z-10 text-center space-y-6">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
          Khởi đầu trải nghiệm mới
        </div>
        <h2 className="mx-auto max-w-3xl font-serif text-[clamp(2rem,4.5vw,3.6rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-white">
          Dành cho người bạn nhỏ một buổi chăm sóc trọn vẹn.
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          {!isInternal && (
            <Link to={ROUTES.BOOKING} className={buttonVariants({ variant: 'cta', size: 'lg' })}>
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
              Đặt lịch ngay
            </Link>
          )}
          <Link
            to={ROUTES.CAMPAIGN_COMBO}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-3 font-heading text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 transition-colors"
          >
            <span>Xem gói Combo -15%</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
