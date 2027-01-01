import type { Metadata } from 'next';
import { BRAND_NAME, SITE_URL, routeHelpers } from '@common/constants';
import { formatCurrency, resolveAbsoluteImageUrl } from '@common/utils';
import ProductDetailPage from '@features/catalog/ProductDetailPage';
import { getServerProductBySlug, getServerProducts } from '@lib/server-api';

export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getServerProductBySlug(slug);

  if (!product) {
    return {
      title: 'Không tìm thấy sản phẩm',
      robots: { index: false, follow: true },
    };
  }

  const ogImage = resolveAbsoluteImageUrl(product.imageObjectKey || product.imageUrl, SITE_URL);
  const description = `${product.shortDescription} Giá ${formatCurrency(product.price)} chính hãng ${product.brand} tại ${BRAND_NAME}.`;
  const canonical = routeHelpers.productDetail(product.slug);

  return {
    title: product.name,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      url: `${SITE_URL}${canonical}`,
      title: `${product.name} | ${BRAND_NAME}`,
      description,
      images: [{ url: ogImage, alt: product.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.name} | ${BRAND_NAME}`,
      description,
      images: [ogImage],
    },
  };
}

export default async function ProductDetailRoute({ params }: Props) {
  const { slug } = await params;
  const [product, relatedProducts] = await Promise.all([
    getServerProductBySlug(slug),
    getServerProducts({ page: 1, pageSize: 16 }),
  ]);

  return (
    <ProductDetailPage
      initialSlug={slug}
      initialProduct={product}
      initialRelatedProducts={relatedProducts}
    />
  );
}
