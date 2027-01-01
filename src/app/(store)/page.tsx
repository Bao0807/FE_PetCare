import type { Metadata } from 'next';
import { BRAND_DESCRIPTION, BRAND_NAME, BRAND_TAGLINE, ROUTES } from '@common/constants';
import HomePage from '@features/home/HomePage';
import { getServerCombos, getServerProducts, getServerServices } from '@lib/server-api';

export const revalidate = 300;

export const metadata: Metadata = {
  title: {
    absolute: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
  },
  description: BRAND_DESCRIPTION,
  alternates: { canonical: ROUTES.HOME },
};

export default async function HomeRoute() {
  const [initialFlashProducts, services, combos] = await Promise.all([
    getServerProducts({ isFlashSale: true, page: 1, pageSize: 4 }),
    getServerServices(),
    getServerCombos(),
  ]);

  return (
    <HomePage
      initialFlashProducts={initialFlashProducts}
      initialServices={services}
      initialCombos={combos}
    />
  );
}
