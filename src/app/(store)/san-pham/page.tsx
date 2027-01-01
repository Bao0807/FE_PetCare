import { Suspense } from 'react';
import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import ProductListPage from '@features/catalog/ProductListPage';
import { buildPageMetadata } from '@lib/seo';
import { getServerProducts } from '@lib/server-api';
import { PageFallback } from '../../PageFallback';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Thức ăn & Phụ kiện Thú cưng Chính hãng',
  description: `Mua sắm thức ăn hạt, pate, cát vệ sinh, phụ kiện và đồ chơi chính hãng cho chó mèo tại ${BRAND_NAME}. Giao nhanh hoặc nhận tại quầy khi làm Spa giảm thêm 10%.`,
  canonicalPath: ROUTES.PRODUCTS,
  image: '/images/banner-shop-hero.webp',
});

export default async function ProductsRoute() {
  const initialProducts = await getServerProducts({ page: 1, pageSize: 12, sortBy: 'featured' });

  return (
    <Suspense fallback={<PageFallback />}>
      <ProductListPage initialProducts={initialProducts} />
    </Suspense>
  );
}
