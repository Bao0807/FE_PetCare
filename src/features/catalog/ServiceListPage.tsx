import { useQuery } from '@tanstack/react-query';
import { Scissors } from 'lucide-react';
import { Breadcrumb, Container, SeoHead, ServiceCard, Skeleton } from '@common/components';
import { ROUTES } from '@common/constants';
import { catalogService } from '@services/catalog.service';

export default function ServiceListPage() {
  const { data: services = [], isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: () => catalogService.getServices(),
  });

  return (
    <>
      <SeoHead
        title="Dịch vụ Spa, Cắt tỉa & Khám Thú y Định kỳ"
        description="Danh mục dịch vụ chăm sóc thú cưng tiêu chuẩn tại 4 chi nhánh PetCare: tắm thảo dược, cắt tỉa Hàn Quốc, tiêm phòng và khách sạn thú cưng."
        canonicalPath={ROUTES.SERVICES}
      />
      <Container className="py-8 space-y-6">
        <Breadcrumb items={[{ label: 'Dịch vụ chăm sóc' }]} />
        <h1 className="inline-flex items-center gap-3 font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          <Scissors className="w-7 h-7 sm:w-8 sm:h-8 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Dịch vụ Spa &amp; Thú y</span>
        </h1>
        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-80" />)}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
