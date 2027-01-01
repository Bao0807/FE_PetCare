'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Container } from '@common/components';

gsap.registerPlugin(ScrollTrigger);

interface EditorialQuote {
  id: string;
  quote: string;
  author: string;
  meta: string;
  portraitUrl: string;
}

const QUOTES: EditorialQuote[] = [
  {
    id: 'q1',
    quote:
      'Đặt khung 9 giờ 30 là tới quét mã QR vào thẳng phòng Spa, bé Mochi không còn run sợ vì phải ngồi chờ cạnh những chú chó lạ khác.',
    author: 'Chị Nguyễn Minh Anh',
    meta: 'Chủ bé Poodle Mochi · PetCare Quận 1',
    portraitUrl: '/images/srv-grooming-korean.webp',
  },
  {
    id: 'q2',
    quote:
      'Khoang tắm riêng có cửa kính sáng và quy trình khử khuẩn ngay trước mắt giúp tôi an tâm tuyệt đối mỗi lần gửi bé Milo.',
    author: 'Anh Trần Quốc Bảo',
    meta: 'Chủ bé Mèo Anh Milo · PetCare Cầu Giấy',
    portraitUrl: '/images/journal-editorial.webp',
  },
  {
    id: 'q3',
    quote:
      'Thích nhất là điện thoại báo ngay khi bé xong Spa; tôi ghé đón con thơm mượt rồi mang luôn túi hạt giảm 10% đã chọn sẵn.',
    author: 'Chị Lê Thảo Vy',
    meta: 'Chủ bé Corgi Bơ · PetCare Phú Nhuận',
    portraitUrl: '/images/srv-puppy-care.webp',
  },
];

export function EditorialTestimonials() {
  const rootRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-quote-card]',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          stagger: 0.12,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: root,
            start: 'top 78%',
            once: true,
          },
        }
      );
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      aria-label="Câu chuyện từ chủ nuôi"
      className="w-full border-b border-surface-border bg-white py-20 sm:py-28"
    >
      <Container className="space-y-12">
        <div className="max-w-xl space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Câu chuyện thật
          </div>
          <h2 className="font-serif text-[clamp(1.75rem,3vw,2.6rem)] font-semibold tracking-tight text-ink">
            Khi sự an tâm được sẻ chia
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3 md:gap-10">
          {QUOTES.map((item) => (
            <figure
              key={item.id}
              data-quote-card
              className="flex flex-col justify-between gap-6 border-t border-surface-border pt-6"
            >
              <blockquote className="font-serif text-lg sm:text-xl leading-[1.45] text-ink">
                “{item.quote}”
              </blockquote>
              <figcaption className="flex items-center gap-3.5">
                <img
                  src={item.portraitUrl}
                  alt={item.author}
                  width={48}
                  height={48}
                  loading="lazy"
                  className="h-12 w-12 rounded-full border border-surface-border object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink">{item.author}</div>
                  <div className="truncate text-xs text-ink-muted">{item.meta}</div>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </Container>
    </section>
  );
}
