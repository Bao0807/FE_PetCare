'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { Container } from '@common/components';
import { ROUTES } from '@common/constants';

gsap.registerPlugin(ScrollTrigger);

interface StoryChapter {
  index: string;
  eyebrow: string;
  title: string;
  body: string;
  imageUrl: string;
  imageAlt: string;
  cursorLabel: string;
  ctaLabel: string;
  ctaTo: string;
  reverse?: boolean;
}

const CHAPTERS: StoryChapter[] = [
  {
    index: '01',
    eyebrow: 'Chương 01 · Liệu pháp Spa',
    title: 'Tắm thảo dược êm ái, không tiếng ồn gây sợ hãi',
    body: 'Từ bồn sục Micro-bubble nhiệt độ ổn định đến máy sấy tĩnh âm dưới 45°C, mọi thao tác đều được tính toán để chó mèo thư giãn thay vì căng thẳng mỗi lần đi tiệm.',
    imageUrl: '/images/srv-grooming-korean.webp',
    imageAlt: 'Kỹ thuật viên PetCare nhẹ nhàng tạo kiểu và chăm sóc lông cho cún',
    cursorLabel: 'Khám phá',
    ctaLabel: 'Khám phá liệu trình Spa & Cắt tỉa',
    ctaTo: ROUTES.SERVICES,
  },
  {
    index: '02',
    eyebrow: 'Chương 02 · Chuẩn y khoa',
    title: 'Khử khuẩn giữa mỗi lượt hẹn, theo dõi sức khỏe chủ động',
    body: 'Mỗi buổi Spa đều bắt đầu bằng kiểm tra da liễu nhẹ nhàng cùng đội ngũ bác sĩ thú y. Sổ tiêm phòng điện tử giúp tự động nhắc lịch chăm sóc định kỳ cho từng bé.',
    imageUrl: '/images/srv-puppy-care.webp',
    imageAlt: 'Bác sĩ thú y kiểm tra tổng quát và đồng hành cùng chủ nuôi tại PetCare',
    cursorLabel: 'Khám phá',
    ctaLabel: 'Tìm hiểu gói Khám & Tiêm phòng',
    ctaTo: ROUTES.SERVICES,
    reverse: true,
  },
  {
    index: '03',
    eyebrow: 'Chương 03 · Trải nghiệm O2O',
    title: 'Đặt đúng giờ trống, nhận kèm dinh dưỡng chuẩn tại quầy',
    body: 'Không còn cảnh ôm thú cưng chờ đợi giữa tiệm đông đúc. Chọn sẵn khung giờ còn chỗ, quét mã QR check-in trong 5 giây và gộp hạt hoặc pate giảm thêm 10%.',
    imageUrl: '/images/banner-combo-hero.webp',
    imageAlt: 'Sự kết hợp giữa buổi Spa và gói thức ăn chính hãng nhận ngay tại cửa hàng',
    cursorLabel: 'Xem Combo',
    ctaLabel: 'Xem gói Combo tiết kiệm 15%',
    ctaTo: ROUTES.CAMPAIGN_COMBO,
  },
];

export function StoryChapters() {
  const rootRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      gsap.utils.toArray<HTMLElement>('[data-chapter]').forEach((chapter) => {
        const frame = chapter.querySelector<HTMLElement>('[data-chapter-frame]');
        const img = chapter.querySelector<HTMLElement>('[data-chapter-img]');
        const copyItems = chapter.querySelectorAll<HTMLElement>('[data-chapter-copy]');

        if (frame) {
          gsap.fromTo(
            frame,
            { clipPath: 'inset(10% 0% 10% 0% round 1rem)' },
            {
              clipPath: 'inset(0% 0% 0% 0% round 1rem)',
              duration: 1.05,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: chapter,
                start: 'top 80%',
                once: true,
              },
            }
          );
        }

        if (copyItems.length > 0) {
          gsap.fromTo(
            copyItems,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.9,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: chapter,
                start: 'top 76%',
                once: true,
              },
            }
          );
        }

        mm.add('(min-width: 1024px)', () => {
          if (!img) return;
          gsap.fromTo(
            img,
            { scale: 1.12, yPercent: -6 },
            {
              scale: 1.12,
              yPercent: 6,
              ease: 'none',
              scrollTrigger: {
                trigger: chapter,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        });
      });

      return () => mm.revert();
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={rootRef} aria-label="Câu chuyện trải nghiệm PetCare" className="w-full bg-white py-16 sm:py-24">
      <Container className="space-y-20 sm:space-y-28 lg:space-y-36">
        {CHAPTERS.map((chapter) => (
          <article
            key={chapter.index}
            data-chapter
            className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14"
          >
            <Link
              to={chapter.ctaTo}
              data-chapter-frame
              data-cursor-label={chapter.cursorLabel}
              className={`group relative block aspect-[4/3] overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle lg:col-span-7 cursor-pointer ${chapter.reverse ? 'lg:order-2' : ''
                }`}
            >
              <img
                data-chapter-img
                src={chapter.imageUrl}
                alt={chapter.imageAlt}
                width={960}
                height={720}
                loading="lazy"
                className="h-full w-full object-cover will-change-transform"
              />
            </Link>

            <div className={`space-y-5 lg:col-span-5 ${chapter.reverse ? 'lg:order-1' : ''}`}>
              <div
                data-chapter-copy
                className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted"
              >
                {chapter.eyebrow}
              </div>

              <h2
                data-chapter-copy
                className="font-serif text-[clamp(1.75rem,3vw,2.65rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink"
              >
                {chapter.title}
              </h2>

              <p data-chapter-copy className="text-sm sm:text-base leading-relaxed text-ink-muted">
                {chapter.body}
              </p>

              <div data-chapter-copy className="pt-2">
                <Link
                  to={chapter.ctaTo}
                  className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                >
                  <span>{chapter.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        ))}
      </Container>
    </section>
  );
}
