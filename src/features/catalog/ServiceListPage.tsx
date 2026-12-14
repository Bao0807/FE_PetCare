import { useQuery } from '@tanstack/react-query';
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
        <div className="space-y-1">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Dịch vụ Spa &amp; Thú y Chuyên nghiệp
          </h1>
          <p className="text-sm text-ink-muted">
            Chọn dịch vụ phù hợp và kiểm tra khung giờ trống thực tế tại chi nhánh gần bạn nhất.
          </p>
        </div>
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
