'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useLocation } from '@lib/router-compat';

/**
 * Subtle desktop-only editorial floating label that appears when hovering
 * editorial imagery/cards tagged with `data-cursor-label="..."`.
 * Keeps the native pointer intact so clicks and form inputs stay 100% natural.
 */
export function EditorialCursor() {
  const { pathname } = useLocation();
  const pillRef = useRef<HTMLDivElement>(null);
  const [displayLabel, setDisplayLabel] = useState<string>('');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isDesktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isDesktopPointer || prefersReducedMotion) return;

    const pill = pillRef.current;
    if (!pill) return;

    const moveX = gsap.quickTo(pill, 'x', { duration: 0.35, ease: 'power3.out' });
    const moveY = gsap.quickTo(pill, 'y', { duration: 0.35, ease: 'power3.out' });

    const handleMove = (e: MouseEvent) => {
      moveX(e.clientX + 16);
      moveY(e.clientY + 16);

      const target = e.target as HTMLElement | null;
      const carrier = target?.closest<HTMLElement>('[data-cursor-label]');
      const nextLabel = carrier?.dataset.cursorLabel;
      if (nextLabel) {
        setDisplayLabel((prev) => (prev === nextLabel ? prev : nextLabel));
        setVisible(true);
      } else {
        setVisible(false);
      }
    };

    const handleHide = () => setVisible(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('scroll', handleHide, { passive: true });
    window.addEventListener('click', handleHide, { passive: true });
    window.addEventListener('blur', handleHide);
    document.addEventListener('mouseleave', handleHide);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('scroll', handleHide);
      window.removeEventListener('click', handleHide);
      window.removeEventListener('blur', handleHide);
      document.removeEventListener('mouseleave', handleHide);
    };
  }, []);

  return (
    <div
      ref={pillRef}
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-50 hidden lg:inline-flex items-center rounded-full bg-ink px-3.5 py-1.5 font-heading text-xs font-semibold text-white shadow-lg transition-opacity duration-200 ${
        visible && displayLabel ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {displayLabel}
    </div>
  );
}
