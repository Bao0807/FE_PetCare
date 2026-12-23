import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Copy, Flame, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Badge,
  Breadcrumb,
  Card,
  Container,
  PriceDisplay,
  SeoHead,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import { resolveImageUrl } from '@common/utils';
import { catalogService } from '@services/catalog.service';

export default function CampaignLandingPage() {
  const { data: combos = [] } = useQuery({
    queryKey: ['combos'],
    queryFn: () => catalogService.getCombos(),
  });

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Đã sao chép mã ${code} — dán ở bước Giỏ hàng nhé!`);
    } catch {
      toast.info(`Mã giảm giá của bạn: ${code}`);
    }
  };

  return (
    <>
      <SeoHead
        title="Combo Spa & Thức ăn Tiết kiệm tới 15%"
        description="Ưu đãi độc quyền đặt lịch Spa kèm thức ăn chính hãng nhận ngay tại chi nhánh PetCare, tặng thêm mã PETCARE15."
        canonicalPath={ROUTES.CAMPAIGN_COMBO}
      />
      <Container className="py-8 space-y-8">
        <Breadcrumb items={[{ label: 'Combo Ưu đãi' }]} />

        <div className="rounded-2xl bg-ink p-6 sm:p-10 text-white space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <span>Ưu đãi Combo Độc quyền</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Combo Spa + Thức ăn: Chăm bé sạch thơm, tiết kiệm tới 15%
          </h1>
          <p className="max-w-2xl text-zinc-300 text-sm sm:text-base leading-relaxed">
            Bấm để sao chép mã{' '}
            <button
              type="button"
              onClick={() => handleCopyCode('PETCARE15')}
              className="inline-flex items-center gap-1 rounded border border-white/30 bg-white/10 px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              PETCARE15 <Copy className="w-3 h-3" />
            </button>{' '}
            hoặc{' '}
            <button
              type="button"
              onClick={() => handleCopyCode('COMBO50K')}
              className="inline-flex items-center gap-1 rounded border border-white/30 bg-white/10 px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              COMBO50K <Copy className="w-3 h-3" />
            </button>{' '}
            dùng thêm ở bước Giỏ hàng và miễn phí nhận hàng tại quầy check-in.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {combos.map((combo) => (
            <Card key={combo.id} className="flex flex-col sm:flex-row gap-5 items-center">
              <div className="relative h-40 w-full sm:w-48 overflow-hidden rounded-xl bg-surface-subtle shrink-0">
                <img
                  src={resolveImageUrl(combo.imageUrl, '/images/shop-combo.webp')}
                  alt={combo.name}
                  width={200}
                  height={160}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                {combo.badgeText && (
                  <Badge
                    variant={combo.badgeVariant ?? 'warning'}
                    className="absolute left-2.5 top-2.5 shadow-sm"
                  >
                    {combo.badgeVariant === 'primary' ? (
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Flame className="w-3 h-3" aria-hidden="true" />
                    )}
                    {combo.badgeText}
                  </Badge>
                )}
              </div>
              <div className="flex-1 space-y-2.5">
                <h2 className="font-serif text-lg sm:text-xl font-semibold leading-snug text-ink">{combo.name}</h2>
                <PriceDisplay price={combo.comboPrice} originalPrice={combo.originalTotal} />
                <div className="pt-1">
                  <Link
                    to={`${ROUTES.BOOKING}?serviceId=${combo.serviceId}&comboId=${combo.id}`}
                    className={buttonVariants({
                      variant: 'secondary',
                      size: 'sm',
                      className: 'hover:bg-primary hover:text-white hover:border-primary',
                    })}
                  >
                    <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                    Đặt Combo ngay
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </Container>
    </>
  );
}
