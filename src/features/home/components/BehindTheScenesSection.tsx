'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Container } from '@common/components';
import { ROUTES } from '@common/constants';

gsap.registerPlugin(ScrollTrigger);

export function BehindTheScenesSection() {
  const rootRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        gsap.to('[data-bts-primary]', {
          yPercent: -8,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });

        gsap.to('[data-bts-secondary]', {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });
      });

      return () => mm.revert();
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={rootRef} aria-label="Hậu trường và chuẩn mực vận hành" className="w-full bg-white py-20 sm:py-28">
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Hậu trường &amp; Chuẩn mực
            </div>

            <h2 className="font-serif text-[clamp(1.75rem,3vw,2.6rem)] font-semibold leading-[1.15] tracking-tight text-ink">
              Không gian sinh ra để thú cưng thả lỏng
            </h2>

            <p className="text-sm sm:text-base leading-relaxed text-ink-muted">
              Mỗi chi nhánh PetCare đều thiết kế phòng cách âm riêng cho mèo, khử khuẩn UV toàn bộ dụng cụ sau từng lượt và kết nối dữ liệu thời gian thực để bạn luôn nắm rõ tình trạng của bé.
            </p>

            <div className="grid grid-cols-3 gap-4 border-y border-surface-border py-5">
              <div>
                <div className="font-serif text-3xl sm:text-4xl font-semibold text-ink">04</div>
                <div className="mt-1 text-xs text-ink-muted">Chi nhánh TP.HCM &amp; HN</div>
              </div>
              <div>
                <div className="font-serif text-3xl sm:text-4xl font-semibold text-ink">100%</div>
                <div className="mt-1 text-xs text-ink-muted">Khử khuẩn từng lượt</div>
              </div>
              <div>
                <div className="font-serif text-3xl sm:text-4xl font-semibold text-ink">5 giây</div>
                <div className="mt-1 text-xs text-ink-muted">Check-in vé QR</div>
              </div>
            </div>

            <div>
              <Link
                to={ROUTES.BRANCHES}
                className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
              >
                <span>Khám phá hệ thống chi nhánh</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-4 sm:gap-6 items-center lg:col-span-7">
            <div
              data-bts-primary
              className="col-span-7 overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle aspect-[4/5] will-change-transform"
            >
              <img
                src="/images/journal-editorial.webp"
                alt="Không gian chăm sóc nhẹ nhàng và sạch sẽ tại chi nhánh PetCare"
                width={640}
                height={800}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <div
              data-bts-secondary
              className="col-span-5 overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle aspect-[3/4] mt-10 sm:mt-16 will-change-transform"
            >
              <img
                src="/images/shop-combo.webp"
                alt="Sản phẩm chăm sóc và dinh dưỡng chuẩn y khoa được tuyển chọn"
                width={480}
                height={640}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
