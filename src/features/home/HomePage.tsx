'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import type { ComboPackage, PaginatedResult, PetService, Product } from '@common/types';
import { saleRefresh } from '@common/utils';
import { catalogService } from '@services/catalog.service';
import { BehindTheScenesSection } from './components/BehindTheScenesSection';
import { BrandManifesto } from './components/BrandManifesto';
import { CuratedCommerceSection } from './components/CuratedCommerceSection';
import { EditorialHero } from './components/EditorialHero';
import { EditorialTestimonials } from './components/EditorialTestimonials';
import { FeaturedServicesTrack } from './components/FeaturedServicesTrack';
import { FinalEditorialCta } from './components/FinalEditorialCta';
import { JournalPreviewSection } from './components/JournalPreviewSection';
import { StoryChapters } from './components/StoryChapters';

export interface HomePageProps {
  initialFlashProducts?: PaginatedResult<Product>;
  initialServices?: PetService[];
  initialCombos?: ComboPackage[];
}

export default function HomePage({
  initialFlashProducts,
  initialServices,
  initialCombos,
}: HomePageProps = {}) {
  const { data: flashProductsData, isLoading: loadingFlashProducts } = useQuery({
    queryKey: ['home-products', { flashSale: true }],
    refetchInterval: query => saleRefresh(query.state.data?.items),
    staleTime: initialFlashProducts ? 15_000 : 0,
    refetchOnWindowFocus: true,
    queryFn: () => catalogService.getProducts({ isFlashSale: true, page: 1, pageSize: 4 }),
    initialData: initialFlashProducts,
  });

  const { data: services = [], isLoading: loadingServices } = useQuery({
    queryKey: ['home-services'],
    staleTime: initialServices ? 30_000 : 0,
    queryFn: () => catalogService.getServices(),
    initialData: initialServices,
  });

  const { data: combos = [] } = useQuery({
    queryKey: ['combos'],
    staleTime: initialCombos ? 15_000 : 0,
    refetchOnWindowFocus: true,
    queryFn: () => catalogService.getCombos(),
    initialData: initialCombos,
  });

  const products = flashProductsData?.items ?? [];
  const loadingProducts = loadingFlashProducts;

  useEffect(() => {
    if (loadingProducts || loadingServices) return;
    const frame = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadingProducts, loadingServices, products.length, services.length]);

  return (
    <div className="w-full">
      <SeoHead
        title="Beokie PetCare — Spa Trị liệu, Khám Thú y & Dinh dưỡng Thú cưng"
        description="Đặt lịch Spa & khám định kỳ theo khung giờ trống thực tế, check-in QR tại chi nhánh gần bạn và mua sắm thức ăn, phụ kiện thú cưng chính hãng tại Beokie PetCare."
        canonicalPath={ROUTES.HOME}
      />

      <EditorialHero />
      <BrandManifesto />
      <StoryChapters />
      <FeaturedServicesTrack services={services} isLoading={loadingServices} />
      <CuratedCommerceSection
        products={products}
        loadingProducts={loadingProducts}
        combos={combos}
      />
      <JournalPreviewSection />
      <EditorialTestimonials />
      <BehindTheScenesSection />
      <FinalEditorialCta />
    </div>
  );
}
