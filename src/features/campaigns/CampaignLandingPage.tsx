import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  PriceDisplay,
  SeoHead,
} from '@common/components';
import { ROUTES } from '@common/constants';
import { catalogService } from '@services/catalog.service';

export default function CampaignLandingPage() {
  const { data: combos = [] } = useQuery({
    queryKey: ['combos'],
    queryFn: () => catalogService.getCombos(),
  });

  return (
    <>
      <SeoHead
        title="Combo Spa & Thức ăn Tiết kiệm tới 15%"
        description="Ưu đãi độc quyền đặt lịch Spa kèm thức ăn chính hãng nhận ngay tại chi nhánh PetCare, tặng thêm mã PETCARE15."
        canonicalPath={ROUTES.CAMPAIGN_COMBO}
      />
      <Container className="py-8 space-y-8">
        <Breadcrumb items={[{ label: 'Combo Ưu đãi' }]} />

        <Card className="bg-gradient-to-r from-primary to-ink text-white space-y-4">
          <Badge variant="cta" className="bg-white/15 text-white border-white/25">
            <Sparkles className="w-3.5 h-3.5" /> Ưu đãi Combo Độc quyền
          </Badge>
          <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-white">
            Combo Spa + Thức ăn: Chăm bé sạch thơm, tiết kiệm ngay 15%
          </h1>
          <p className="max-w-2xl text-teal-50/90 text-sm sm:text-base">
            Nhập thêm mã <strong className="text-cta-light">PETCARE15</strong> hoặc <strong className="text-cta-light">COMBO50K</strong> ở bước thanh toán để nhận ưu đãi kép và miễn phí nhận hàng tại quầy check-in.
          </p>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          {combos.map((combo) => (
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
                <h2 className="font-heading text-lg font-extrabold text-ink">{combo.name}</h2>
                <p className="text-sm text-ink-muted">{combo.tagline}</p>
                <PriceDisplay price={combo.comboPrice} originalPrice={combo.originalTotal} />
                <Link to={`${ROUTES.BOOKING}?serviceId=${combo.serviceId}&comboId=${combo.id}`} className="inline-block pt-1">
                  <Button variant="cta" size="sm">Đặt Combo ngay</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </Container>
    </>
  );
}
