'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, CalendarCheck, type LucideIcon, QrCode, Stethoscope } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Container } from '@common/components';
import { ROUTES } from '@common/constants';
import { isInternalRole } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';

gsap.registerPlugin(ScrollTrigger);

interface ManifestoPillar {
  index: string;
  icon: LucideIcon;
  title: string;
  caption: string;
  to: string;
  cta: string;
}

const MANIFESTO_WORDS =
  'Chúng tôi tin rằng người bạn nhỏ xứng đáng được chăm sóc dịu dàng như một thành viên trong gia đình — nơi chuẩn mực thú y hòa cùng những giờ phút an yên.'.split(
    ' '
  );

const MANIFESTO_PILLARS: ManifestoPillar[] = [
  {
    index: '01',
    icon: Stethoscope,
    title: 'Bác sĩ thú y kiểm định',
    caption: 'Sàng lọc da liễu & thể trạng trước mỗi liệu trình.',
    to: ROUTES.SERVICES,
    cta: 'Xem dịch vụ',
  },
  {
    index: '02',
    icon: CalendarCheck,
    title: 'Đặt đúng khung giờ trống',
    caption: 'Giữ chỗ theo giờ thực, không để bé chờ đợi.',
    to: ROUTES.BOOKING,
    cta: 'Đặt lịch ngay',
  },
  {
    index: '03',
    icon: QrCode,
    title: 'Check-in QR 5 giây',
    caption: 'Quét mã vào phòng ngay tại 4 chi nhánh.',
    to: ROUTES.BRANCHES,
    cta: 'Xem 4 chi nhánh',
  },
];

export function BrandManifesto() {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const sectionRef = useRef<HTMLElement>(null);
  const quoteRef = useRef<HTMLParagraphElement>(null);
  const pillarsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const words = gsap.utils.toArray<HTMLElement>('[data-manifesto-word]');
      gsap.fromTo(
        words,
        { opacity: 0.16 },
        {
          opacity: 1,
          stagger: 0.08,
          ease: 'none',
          scrollTrigger: {
            trigger: quoteRef.current ?? section,
            start: 'top 80%',
            end: 'bottom 48%',
            scrub: 0.55,
          },
        }
      );

      if (pillarsRef.current) {
        gsap.fromTo(
          '[data-manifesto-pillar]',
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            stagger: 0.12,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: pillarsRef.current,
              start: 'top 84%',
              once: true,
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="brand-manifesto"
      ref={sectionRef}
      aria-label="Tuyên ngôn Beokie PetCare"
      className="w-full border-b border-surface-border bg-white py-24 sm:py-32 lg:py-40"
    >
      <Container>
        <div className="mx-auto max-w-5xl space-y-12 sm:space-y-14">
          <h2 className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            <span className="h-px w-8 bg-ink/40" aria-hidden="true" />
            <span>Triết lý Beokie PetCare</span>
          </h2>

          <p
            ref={quoteRef}
            className="max-w-4xl font-serif text-[clamp(1.65rem,3.4vw,2.9rem)] font-medium leading-[1.28] tracking-[-0.02em] text-ink"
          >
            {MANIFESTO_WORDS.map((word, idx) => (
              <span key={idx} data-manifesto-word className="inline-block mr-[0.28em]">
                {word}
              </span>
            ))}
          </p>

          <div
            ref={pillarsRef}
            className="grid gap-4 border-t border-surface-border pt-10 sm:gap-5 sm:pt-12 md:grid-cols-3"
          >
            {MANIFESTO_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const isBookingPillar = pillar.to === ROUTES.BOOKING;
              const targetTo = isInternal && isBookingPillar ? ROUTES.SERVICES : pillar.to;
              const ctaText = isInternal && isBookingPillar ? 'Xem danh mục dịch vụ' : pillar.cta;
              return (
                <Link
                  key={pillar.index}
                  to={targetTo}
                  data-manifesto-pillar
                  className="group relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle/75 p-6 sm:p-7 transition-all duration-300 ease-out hover:border-zinc-400 hover:bg-white hover:shadow-[0_14px_34px_-16px_rgba(17,17,17,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-ink transition-transform duration-500 ease-out group-hover:scale-x-100"
                  />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Icon
                        className="h-5 w-5 text-ink transition-transform duration-300 ease-out group-hover:scale-110"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span className="font-serif text-sm font-medium tracking-[0.14em] text-ink-muted/75 tabular-nums">
                        {pillar.index}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-serif text-lg sm:text-[1.2rem] font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-primary">
                        {pillar.title}
                      </h3>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-ink-muted">
                        {pillar.caption}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-surface-border/80 pt-3.5 text-xs font-semibold text-ink-muted transition-colors group-hover:text-ink">
                    <span>{ctaText}</span>
                    <ArrowUpRight
                      className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
