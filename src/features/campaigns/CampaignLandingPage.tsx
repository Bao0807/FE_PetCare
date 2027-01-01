'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Copy } from 'lucide-react';
import { Link } from '@lib/router-compat';
import { toast } from 'sonner';
import {
  Breadcrumb,
  Button,
  Card,
  Container,
  PriceDisplay,
  SeoHead,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import type { ComboPackage } from '@common/types';
import { isInternalRole, resolveImageUrl } from '@common/utils';
import { orderService } from '@services/order.service';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';

export interface CampaignLandingPageProps {
  initialCombos?: ComboPackage[];
}

export default function CampaignLandingPage({ initialCombos }: CampaignLandingPageProps = {}) {
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const { data: vouchers = [] } = useQuery({
    queryKey: ['available-vouchers'],
    queryFn: () => orderService.getAvailableVouchers(),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const codes = vouchers.filter(v => v.active && v.stackable !== false && !v.newCustomerOnly &&
    (v.usageLimit == null || v.usageCount < v.usageLimit));
  const { data: combos = [], isSuccess, isError } = useQuery({
    queryKey: ['combos'],
    staleTime: initialCombos ? 15_000 : 0,
    refetchOnWindowFocus: true,
    queryFn: () => catalogService.getCombos(),
    initialData: initialCombos,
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
        title="Combo dịch vụ và sản phẩm PetCare"
        description="Chọn gói chăm sóc thú cưng và sản phẩm đi kèm, đặt lịch và nhận hàng tại chi nhánh PetCare."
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
            Gói chăm sóc và sản phẩm cho thú cưng
          </h1>
          <p className="max-w-2xl text-sm text-zinc-300">
            Chọn combo để đặt lịch và nhận sản phẩm tại cửa hàng. Giỏ hàng tự chọn mức giảm tốt hơn giữa giá combo và ưu đãi mua kèm.
          </p>
          {combos.length > 0 && codes.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Có thể dùng thêm nếu đủ điều kiện</span>
            {codes.map(v => <button key={v.code} type="button" title={v.description}
              onClick={() => handleCopyCode(v.code)}
              className="inline-flex items-center gap-2 rounded border border-white/30 bg-white/10 px-2 py-1 font-mono hover:bg-white/20">
              {v.code} <Copy className="size-3" />
            </button>)}
          </div>}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {isSuccess && !combos.length && <p>Hiện chưa có combo đang mở bán.</p>}
          {isError && <p role="alert">Không tải được danh sách combo.</p>}
          {combos.map((combo) => (
            <Card key={combo.id} className="flex flex-col sm:flex-row gap-5 items-center">
              <div className="h-40 w-full sm:w-48 overflow-hidden rounded-xl bg-surface-subtle shrink-0">
                <img
                  src={resolveImageUrl(combo.imageUrl, '/images/shop-combo.webp')}
                  alt={combo.name}
                  width={200}
                  height={160}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex-1 space-y-2.5">
                <h2 className="font-serif text-lg sm:text-xl font-semibold leading-snug text-ink">{combo.name}</h2>
                <PriceDisplay price={combo.comboPrice} originalPrice={combo.originalTotal} />
                <div className="pt-1">
                  {isInternal ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled
                      title="Tài khoản nội bộ chỉ được xem, không thể đặt Combo"
                    >
                      <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                      Chỉ xem
                    </Button>
                  ) : (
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
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </Container>
    </>
  );
}
