'use client';

import { lazy, Suspense, useEffect, useRef, useState, type ComponentProps } from 'react';
import { ChartSkeleton } from '../../components/ui';

const BranchGeoChart = lazy(() =>
  import('./BranchGeoChart').then(({ BranchGeoChart }) => ({ default: BranchGeoChart })),
);

export function LazyBranchGeoChart(props: ComponentProps<typeof BranchGeoChart>) {
  const container = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const element = container.current;
    if (nearViewport || !element) return;
    if (!('IntersectionObserver' in window)) {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: '240px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, [nearViewport]);

  return (
    <div ref={container} className="flex min-w-0 flex-1 flex-col">
      {nearViewport ? (
        <Suspense fallback={<ChartSkeleton />}>
          <BranchGeoChart {...props} />
        </Suspense>
      ) : <ChartSkeleton />}
    </div>
  );
}
