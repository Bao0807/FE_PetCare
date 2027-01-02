import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BRAND_NAME, routeHelpers } from '@common/constants';
import { formatCurrency } from '@common/utils';
import ProductDetailPage from '@features/catalog/ProductDetailPage';
import { buildPageMetadata } from '@lib/seo';
import { getServerProductBySlug, getServerProducts } from '@lib/server-api';

export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: product, notFound: missing } = await getServerProductBySlug(slug);

  if (!product && !missing) return {};
  if (!product) {
    return {
      title: 'Không tìm thấy sản phẩm',
      robots: { index: false, follow: true },
    };
  }

  return buildPageMetadata({
    title: product.name,
    description: `${product.shortDescription} Giá ${formatCurrency(product.price)} chính hãng ${product.brand} tại ${BRAND_NAME}.`,
    canonicalPath: routeHelpers.productDetail(product.slug),
    image: product.imageObjectKey || product.imageUrl,
    imageAlt: product.name,
  });
}

export default async function ProductDetailRoute({ params }: Props) {
  const { slug } = await params;
  const { data: product, notFound: isNotFound } = await getServerProductBySlug(slug);

  if (isNotFound) {
    notFound();
  }

  const relatedProducts = product ? await getServerProducts({ page: 1, pageSize: 16, petType: product.petType }) : undefined;
  return (
    <ProductDetailPage
      initialSlug={slug}
      initialProduct={product}
      initialRelatedProducts={relatedProducts}
    />
  );
}
