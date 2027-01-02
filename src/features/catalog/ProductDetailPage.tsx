'use client';

import { saleRefresh } from '@common/utils/discount';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, ShoppingCart } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from '@lib/router-compat';
import { toast } from 'sonner';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  JsonLd,
  CountdownTimer,
  PriceDisplay,
  QuantityInput,
  RatingStars,
  SeoHead,
  Skeleton,
  buildProductJsonLd,
} from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { PaginatedResult, Product, ProductCartItem } from '@common/types';
import {
  getInternalRoleLabel,
  getPurchasableStock,
  isInternalRole,
  resolveImageUrl,
} from '@common/utils';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';
import { ProductExtraSections } from './components/ProductExtraSections';

export interface ProductDetailPageProps {
  initialSlug?: string;
  initialProduct?: Product | null;
  initialRelatedProducts?: PaginatedResult<Product>;
}

export default function ProductDetailPage({
  initialSlug,
  initialProduct,
  initialRelatedProducts,
}: ProductDetailPageProps = {}) {
  const params = useParams();
  const slug = initialSlug ?? params.slug ?? '';
  const location = useLocation();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const currentUser = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(currentUser?.role);
  const items = useCartStore((s) => s.items);
  const addProduct = useCartStore((s) => s.addProduct);
  const track = useTrackEvent();

  useEffect(() => {
    setQuantity(1);
  }, [slug]);

  const { data: product, isLoading } = useQuery({
    refetchInterval: q => saleRefresh(q.state.data ? [q.state.data] : []),
    staleTime: initialProduct ? 15_000 : 0,
    refetchOnWindowFocus: true,
    queryKey: ['product', slug],
    queryFn: () => catalogService.getProductBySlug(slug),
    enabled: Boolean(slug),
    initialData: initialProduct ?? undefined,
  });

  const { data: relatedData } = useQuery({
    queryKey: ['related-products', product?.petType],
    queryFn: () => catalogService.getProducts({ petType: product?.petType, page: 1, pageSize: 16 }),
    enabled: Boolean(product),
    initialData: initialRelatedProducts,
  });

  useEffect(() => {
    if (!product) return;
    track({
      eventName: EVENT_NAMES.PRODUCT_VIEW,
      entityType: 'PRODUCT',
      entityId: product.id,
      value: product.price,
      metadata: { category: product.category, brand: product.brand },
    });
  }, [product, track]);

  const inCartQty = product
    ? items
        .filter((i): i is ProductCartItem => i.kind === 'PRODUCT' && i.productId === product.id)
        .reduce((sum, i) => sum + i.quantity, 0)
    : 0;
  const purchasableStock = product ? getPurchasableStock(product) : 0;
  const remainingStock = Math.max(0, purchasableStock - inCartQty);

  useEffect(() => {
    if (!product) return;
    if (remainingStock > 0) {
      setQuantity((q) => Math.min(Math.max(1, q), remainingStock));
    } else {
      setQuantity(1);
    }
  }, [product, remainingStock]);

  if (isLoading) {
    return (
      <Container className="py-10 grid gap-8 md:grid-cols-2">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </Container>
    );
  }

  if (!product) {
    return (
      <Container className="py-12">
        <EmptyState
          title="Không tìm thấy sản phẩm"
          description="Sản phẩm có thể đã ngừng kinh doanh hoặc đường dẫn không chính xác."
          action={
            <Link to={ROUTES.PRODUCTS} className={buttonVariants({ variant: 'secondary' })}>
              Quay lại cửa hàng
            </Link>
          }
        />
      </Container>
    );
  }

  const candidates = (relatedData?.items ?? []).filter((item) => item.id !== product.id &&
    (product.petType === 'ALL' || item.petType === 'ALL' || item.petType === product.petType));
  const scoredCandidates = [...candidates].sort((a, b) => {
    const aDiffImg = a.imageUrl !== product.imageUrl ? 2 : 0;
    const bDiffImg = b.imageUrl !== product.imageUrl ? 2 : 0;
    const aSameCat = a.category === product.category ? 1 : 0;
    const bSameCat = b.category === product.category ? 1 : 0;
    return bDiffImg + bSameCat - (aDiffImg + aSameCat);
  });
  const relatedProducts = scoredCandidates.slice(0, 4);

  const handleAdd = (goToBooking = false) => {
    const { accessToken, user } = useAuthStore.getState();
    if (isInternalRole(user?.role)) return;
    if (!accessToken || !user) {
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
      const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
      navigate(`${ROUTES.LOGIN}?redirect=${redirect}`);
      return;
    }
    if (purchasableStock <= 0 || remainingStock <= 0) {
      toast.error(
        inCartQty > 0
          ? `Bạn đã thêm tối đa ${purchasableStock} suất khả dụng vào giỏ hàng.`
          : 'Sản phẩm hiện đang tạm hết hàng hoặc hết suất Flash Sale.'
      );
      return;
    }
    const addedQty = Math.min(quantity, remainingStock);
    addProduct(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: product.imageObjectKey || product.imageUrl,
        unitPrice: product.price,
        quantity: addedQty,
        isCrossSell: goToBooking,
      },
      purchasableStock
    );
    track({
      eventName: goToBooking ? EVENT_NAMES.CLICK_CROSS_SELL : EVENT_NAMES.ADD_TO_CART,
      entityType: 'PRODUCT',
      entityId: product.id,
      value: product.price * addedQty,
      metadata: { quantity: addedQty, goToBooking },
    });
    if (goToBooking) {
      toast.success('Đã thêm sản phẩm vào giỏ — chọn khung giờ Spa để nhận giảm 10%!');
      navigate(ROUTES.BOOKING);
    } else {
      toast.success(`Đã thêm ${addedQty} sản phẩm vào giỏ hàng`, {
        action: {
          label: 'Xem giỏ',
          onClick: () => navigate(ROUTES.CART),
        },
      });
    }
  };

  return (
    <>
      <SeoHead
        title={product.name}
        description={product.shortDescription}
        canonicalPath={`/san-pham/${product.slug}`}
        ogImage={product.imageObjectKey || product.imageUrl}
        ogType="product"
      />
      <JsonLd data={buildProductJsonLd(product)} />
      <Container className="py-8">
        <Breadcrumb
          items={[
            { label: 'Phụ kiện & Thức ăn', path: ROUTES.PRODUCTS },
            { label: product.name },
          ]}
        />
        <Card className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src={resolveImageUrl(product.imageObjectKey || product.imageUrl)}
              alt={product.name}
              width={640}
              height={480}
              className="aspect-[4/3] w-full rounded-2xl border border-surface-border object-cover bg-surface-subtle"
            />
          </div>
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{product.brand}</Badge>
              <Badge variant="neutral">SKU: {product.sku}</Badge>
              {purchasableStock <= 0 ? (
                <Badge variant="danger">
                  {product.isFlashSale && product.stock > 0 ? 'Hết suất Flash Sale' : 'Tạm hết hàng'}
                </Badge>
              ) : purchasableStock <= 5 ? (
                <Badge variant="warning">
                  {product.isFlashSale
                    ? `Chỉ còn ${purchasableStock} suất Flash Sale`
                    : `Chỉ còn ${purchasableStock} sản phẩm`}
                </Badge>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-surface-border bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" aria-hidden="true" />
                  Còn {product.stock} sản phẩm
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight leading-tight text-ink">{product.name}</h1>
            <RatingStars rating={product.ratingAvg} count={product.reviewCount} />
            {product.isFlashSale && product.flashSaleEndsAt && (
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-red-700">
                Flash Sale · Còn {purchasableStock} suất
                <CountdownTimer targetIso={product.flashSaleEndsAt} />
              </div>
            )}
            <PriceDisplay price={product.price} originalPrice={product.originalPrice} size="lg" />
            <p className="text-sm sm:text-base text-ink-body leading-relaxed">{product.description}</p>
            <div className="rounded-xl border border-surface-border bg-surface-subtle p-4 text-sm text-ink space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" /> Ưu đãi khi mua kèm lịch dịch vụ
              </div>
              <p className="text-ink-muted">
                Giảm tự động 10% giá sản phẩm này và miễn phí vận chuyển khi đặt kèm bất kỳ lịch hẹn Spa/Khám thú y nào trong cùng giỏ hàng.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
              <div className="flex items-center gap-2.5">
                <QuantityInput
                  size="md"
                  value={quantity}
                  min={1}
                  max={remainingStock}
                  disabled={isInternal || purchasableStock <= 0 || remainingStock <= 0}
                  ariaLabel={`Số lượng ${product.name}`}
                  onChange={setQuantity}
                  onExceedMax={(allowed) =>
                    toast.info(`Chỉ còn tối đa ${allowed} sản phẩm khả dụng để thêm vào giỏ.`, {
                      id: `pdp-max-${product.id}`,
                    })
                  }
                />
                <Button
                  variant="cta"
                  size="lg"
                  onClick={() => handleAdd(false)}
                  disabled={isInternal || purchasableStock <= 0 || remainingStock <= 0}
                  title={isInternal ? 'Tài khoản nội bộ chỉ được xem, không thể đặt mua' : undefined}
                  className="flex-1 sm:flex-initial"
                >
                  <ShoppingCart className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {purchasableStock <= 0
                      ? 'Tạm hết hàng'
                      : !isInternal && remainingStock <= 0
                        ? `Đã đạt tối đa (${purchasableStock})`
                        : 'Thêm vào giỏ hàng'}
                  </span>
                </Button>
              </div>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => handleAdd(true)}
                disabled={isInternal || purchasableStock <= 0 || remainingStock <= 0}
                title={isInternal ? 'Tài khoản nội bộ chỉ được xem, không thể đặt lịch' : undefined}
                className="w-full sm:w-auto"
              >
                <CalendarCheck className="w-4 h-4 shrink-0" /> Đặt lịch kèm sản phẩm
              </Button>
            </div>
            {isInternal && (
              <p className="text-xs text-ink-muted">
                Bạn đang xem bằng tài khoản <strong className="text-ink">{getInternalRoleLabel(currentUser?.role)}</strong> — chức năng thêm vào giỏ và đặt lịch đang được vô hiệu hóa.
              </p>
            )}
            {!isInternal && inCartQty > 0 && purchasableStock > 0 && (
              <p className="text-xs text-ink-muted">
                Giỏ hàng hiện có <strong className="text-ink">{inCartQty}</strong> sản phẩm này (số suất khả dụng: {purchasableStock}).
              </p>
            )}
          </div>
        </Card>

        <ProductExtraSections product={product} relatedProducts={relatedProducts} />
      </Container>
    </>
  );
}
