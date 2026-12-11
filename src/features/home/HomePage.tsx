import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarCheck,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Container,
  CountdownTimer,
  PriceDisplay,
  ProductCard,
  SeoHead,
  ServiceCard,
  Skeleton,
} from '@common/components';
import { ROUTES } from '@common/constants';
import { catalogService } from '@services/catalog.service';

const FLASH_SALE_END = new Date(Date.now() + 6 * 3600 * 1000).toISOString();

export default function HomePage() {
  const { data: productsData, isLoading: loadingProducts } = useQuery({
    queryKey: ['home-products'],
    queryFn: () => catalogService.getProducts({ page: 1, pageSize: 4 }),
  });

  const { data: services = [], isLoading: loadingServices } = useQuery({
    queryKey: ['home-services'],
    queryFn: () => catalogService.getServices(),
  });

  const { data: combos = [] } = useQuery({
    queryKey: ['home-combos'],
    queryFn: () => catalogService.getCombos(),
  });

  return (
    <>
      <SeoHead
        title="PetCare — Đặt lịch Spa, Khám thú y & Phụ kiện thú cưng"
        description="Đặt lịch Spa & khám định kỳ theo khung giờ trống thực tế, check-in QR tại chi nhánh gần bạn và mua sắm thức ăn, phụ kiện thú cưng chính hãng."
        canonicalPath={ROUTES.HOME}
      />

      <section className="bg-gradient-to-br from-primary via-primary-hover to-ink text-white">
        <Container className="py-12 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Badge variant="cta" className="bg-white/15 text-white border-white/25">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Hệ thống Spa, Thú y &amp; Phụ kiện Thú cưng
              </Badge>
              <h1 className="font-heading text-3xl sm:text-5xl font-extrabold leading-tight text-white">
                Đặt lịch chăm sóc thú cưng chuẩn khung giờ, nhận phụ kiện ngay tại cửa hàng
              </h1>
              <p className="max-w-xl text-base sm:text-lg text-teal-50/90 leading-relaxed">
                Chọn chi nhánh gần nhất, giữ lịch Spa hoặc tiêm phòng theo thời gian thực, check-in bằng mã QR và tiết kiệm thêm 10% khi mua kèm thức ăn chính hãng.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link to={ROUTES.BOOKING}>
                  <Button variant="cta" size="lg">
                    <CalendarCheck className="w-5 h-5" aria-hidden="true" />
                    Đặt lịch Spa &amp; Khám ngay
                  </Button>
                </Link>
                <Link to={ROUTES.PRODUCTS}>
                  <Button variant="secondary" size="lg" className="border-white bg-white text-ink hover:bg-teal-50">
                    Mua phụ kiện &amp; thức ăn
                  </Button>
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15 text-xs sm:text-sm">
                <div className="flex items-center gap-2"><QrCode className="w-4 h-4 text-cta-light shrink-0" /> Check-in QR chỉ 5 giây</div>
                <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-cta-light shrink-0" /> 4 chi nhánh TP.HCM &amp; HN</div>
                <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-cta-light shrink-0" /> Thanh toán VNPay an toàn</div>
              </div>
            </div>
            <div className="lg:col-span-5">
              <img
                src="https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=800&q=80"
                alt="Thú cưng được chăm sóc tại PetCare Spa"
                width={800}
                height={600}
                className="aspect-[4/3] w-full rounded-3xl object-cover shadow-xl ring-4 ring-white/20"
              />
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-12 space-y-14">
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="inline-flex items-center gap-2 font-heading text-2xl font-extrabold text-ink">
                <Zap className="w-6 h-6 text-cta" aria-hidden="true" /> Flash Sale Thú Cưng
              </h2>
              <CountdownTimer targetIso={FLASH_SALE_END} />
            </div>
            <Link to={ROUTES.PRODUCTS} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              Xem tất cả sản phẩm <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {loadingProducts ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-80" />)}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {(productsData?.items ?? []).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-ink">Dịch vụ Spa &amp; Thú y đặt lịch nhiều nhất</h2>
              <p className="text-sm text-ink-muted">Kiểm tra khung giờ trống thực tế tại từng chi nhánh, không phải chờ đợi.</p>
            </div>
            <Link to={ROUTES.SERVICES} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              Tất cả dịch vụ <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {loadingServices ? (
            <div className="grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-80" />)}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {services.slice(0, 3).map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-ink">Gói Combo Dịch vụ + Thức ăn (Tiết kiệm tới 15%)</h2>
              <p className="text-sm text-ink-muted">Đặt lịch Spa và nhận luôn thức ăn chính hãng tại quầy check-in, miễn phí giao hàng.</p>
            </div>
            <Link to={ROUTES.CAMPAIGN_COMBO} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              Xem tất cả Combo <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {combos.slice(0, 2).map((combo) => (
              <Card key={combo.id} className="flex flex-col sm:flex-row gap-5 items-center">
                <img
                  src={combo.imageUrl}
                  alt={combo.name}
                  width={200}
                  height={160}
                  loading="lazy"
                  className="h-40 w-full sm:w-44 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 space-y-2">
                  <Badge variant="cta">{combo.badgeText}</Badge>
                  <h3 className="font-heading text-lg font-extrabold text-ink">{combo.name}</h3>
                  <p className="text-sm text-ink-muted">{combo.tagline}</p>
                  <PriceDisplay price={combo.comboPrice} originalPrice={combo.originalTotal} />
                  <Link to={`${ROUTES.BOOKING}?serviceId=${combo.serviceId}&comboId=${combo.id}`} className="inline-block pt-1">
                    <Button variant="cta" size="sm">Đặt Combo ngay</Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
