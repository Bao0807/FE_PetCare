import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import CampaignLandingPage from '@features/campaigns/CampaignLandingPage';
import { getServerCombos } from '@lib/server-api';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Combo Spa & Sản phẩm Thú cưng Tiết kiệm',
  description: `Khám phá các gói Combo Spa + thức ăn, phụ kiện tiết kiệm lên đến 20% cùng ưu đãi nhận hàng tại quầy không phí ship tại ${BRAND_NAME}.`,
  alternates: { canonical: ROUTES.CAMPAIGN_COMBO },
};

export default async function CampaignComboRoute() {
  const combos = await getServerCombos();
  return <CampaignLandingPage initialCombos={combos} />;
}
