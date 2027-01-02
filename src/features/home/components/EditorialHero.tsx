'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Container } from '@common/components';
import { ROUTES } from '@common/constants';
import { scrollToSection } from '@common/hooks';
import { isInternalRole } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';

gsap.registerPlugin(ScrollTrigger);

export function EditorialHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const desktopMotion = window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)');
    if (!desktopMotion.matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-hero-reveal]',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.95,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );

      gsap.to('[data-hero-bg]', {
        yPercent: 16,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      gsap.to('[data-scroll-hint]', {
        opacity: 0,
        y: 12,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '28% top',
          scrub: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Giới thiệu Beokie PetCare O2O"
      className="relative flex min-h-[calc(100svh-4rem)] w-full items-end overflow-hidden bg-ink sm:items-center"
    >
      {/* Parallax Full-Bleed Editorial Visual */}
      <div data-hero-bg className="pointer-events-none absolute -inset-y-12 inset-x-0 will-change-transform">
        <img
          src="/images/banner-spa-hero.webp"
          alt="Trải nghiệm chăm sóc Spa và thú y dịu nhẹ tại Beokie PetCare"
          width={1344}
          height={756}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover object-[72%_center] sm:object-center"
        />
      </div>

      {/* Directional contrast scrim + subtle print grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15 sm:bg-gradient-to-r sm:from-black/75 sm:via-black/35 sm:to-transparent"
      />
      <div aria-hidden="true" className="editorial-grain pointer-events-none absolute inset-0 opacity-[0.03]" />

      {/* Narrative Editorial Copy */}
      <Container className="relative z-10 pb-20 pt-14 sm:py-16">
        <div className="max-w-2xl space-y-6">
          <div
            data-hero-reveal
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/80"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white/90" aria-hidden="true" />
            <span>Beokie PetCare O2O · TP.HCM &amp; Hà Nội</span>
          </div>

          <h1
            data-hero-reveal
            className="font-serif text-[clamp(2.35rem,5.4vw,4.7rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-white"
          >
            Beokie PetCare — Mỗi buổi chăm sóc là một ngày thêm khỏe vui.
          </h1>

          <p
            data-hero-reveal
            className="max-w-lg text-sm sm:text-base leading-relaxed text-white/85"
          >
            Tại Beokie PetCare, Spa thảo dược không áp lực, bác sĩ thú y theo dõi định kỳ và thức ăn chính hãng chọn lọc — tất cả trọn vẹn trong một lần ghé tiệm.
          </p>

          <div data-hero-reveal className="flex flex-wrap items-center gap-5 pt-2">
            <button
              type="button"
              onClick={() => scrollToSection('#brand-manifesto')}
              className="inline-flex min-h-12 items-center gap-2.5 rounded-full bg-white px-7 py-3 font-heading text-sm font-semibold text-ink shadow-md transition-all duration-200 hover:bg-zinc-100 active:scale-[0.98] cursor-pointer"
            >
              <span>Khám phá câu chuyện</span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>

            {!isInternal && (
              <Link
                to={ROUTES.BOOKING}
                className="editorial-link py-1 text-sm font-semibold text-white hover:text-white/90 cursor-pointer"
              >
                <span>Đặt lịch Spa &amp; Khám</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </Container>

      {/* Subtle Scroll Indicator */}
      <button
        type="button"
        data-scroll-hint
        onClick={() => scrollToSection('#brand-manifesto')}
        aria-label="Cuộn xuống để đọc tiếp"
        className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 hidden sm:flex flex-col items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/75 hover:text-white transition-colors cursor-pointer"
      >
        <span>Cuộn để khám phá</span>
        <span className="h-6 w-px bg-gradient-to-b from-white/80 to-transparent" aria-hidden="true" />
      </button>
    </section>
  );
}
