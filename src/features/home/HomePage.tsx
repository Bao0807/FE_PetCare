import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { getNextFlashSaleDeadlineIso } from '@common/utils';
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

export default function HomePage() {
  const [flashSaleEndIso] = useState(() => getNextFlashSaleDeadlineIso());
  const { data: flashProductsData, isLoading: loadingFlashProducts } = useQuery({
    queryKey: ['home-products', { flashSale: true }],
    queryFn: () => catalogService.getProducts({ isFlashSale: true, page: 1, pageSize: 4 }),
  });

  const { data: fallbackProductsData, isLoading: loadingFallbackProducts } = useQuery({
    queryKey: ['home-products', { fallback: true }],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 4 }),
    enabled: Boolean(flashProductsData && flashProductsData.items.length === 0),
  });

  const { data: services = [], isLoading: loadingServices } = useQuery({
    queryKey: ['home-services'],
    queryFn: () => catalogService.getServices(),
  });

  const { data: combos = [] } = useQuery({
    queryKey: ['home-combos'],
    queryFn: () => catalogService.getCombos(),
  });

  const products =
    flashProductsData && flashProductsData.items.length > 0
      ? flashProductsData.items
      : (fallbackProductsData?.items ?? []);
  const loadingProducts =
    loadingFlashProducts ||
    (Boolean(flashProductsData && flashProductsData.items.length === 0) && loadingFallbackProducts);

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
        title="PetCare — Spa Trị liệu, Khám Thú y & Dinh dưỡng Thú cưng"
        description="Đặt lịch Spa & khám định kỳ theo khung giờ trống thực tế, check-in QR tại chi nhánh gần bạn và mua sắm thức ăn, phụ kiện thú cưng chính hãng."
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
        flashSaleEndIso={flashSaleEndIso}
      />
      <JournalPreviewSection />
      <EditorialTestimonials />
      <BehindTheScenesSection />
      <FinalEditorialCta />
    </div>
  );
}
