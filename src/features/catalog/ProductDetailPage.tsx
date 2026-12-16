import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, ShoppingCart } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Container,
  EmptyState,
  JsonLd,
  PriceDisplay,
  RatingStars,
  SeoHead,
  Skeleton,
  buildProductJsonLd,
} from '@common/components';
import { EVENT_NAMES, ROUTES } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';
import { useCartStore } from '@stores/cart.store';
import { ProductExtraSections } from './components/ProductExtraSections';

export default function ProductDetailPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => Boolean(s.user && s.accessToken));
  const [quantity, setQuantity] = useState(1);
  const addProduct = useCartStore((s) => s.addProduct);
  const track = useTrackEvent();

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogService.getProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const { data: relatedData } = useQuery({
    queryKey: ['related-products', product?.petType],
    queryFn: () => catalogService.getProducts({ petType: product?.petType, page: 1, pageSize: 16 }),
    enabled: Boolean(product),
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
          action={<Link to={ROUTES.PRODUCTS}><Button variant="primary">Quay lại cửa hàng</Button></Link>}
        />
      </Container>
    );
  }

  const candidates = (relatedData?.items ?? []).filter((item) => item.id !== product.id);
  const scoredCandidates = [...candidates].sort((a, b) => {
    const aDiffImg = a.imageUrl !== product.imageUrl ? 2 : 0;
    const bDiffImg = b.imageUrl !== product.imageUrl ? 2 : 0;
    const aSameCat = a.category === product.category ? 1 : 0;
    const bSameCat = b.category === product.category ? 1 : 0;
    return bDiffImg + bSameCat - (aDiffImg + aSameCat);
  });
  const relatedProducts = scoredCandidates.slice(0, 4);

  const handleAdd = (goToBooking = false) => {
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
      navigate(ROUTES.LOGIN, { state: { from: `${location.pathname}${location.search}` } });
      return;
    }

    addProduct({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: product.imageUrl,
      unitPrice: product.price,
      quantity,
      isCrossSell: goToBooking,
    });
    track({
      eventName: goToBooking ? EVENT_NAMES.CLICK_CROSS_SELL : EVENT_NAMES.ADD_TO_CART,
      entityType: 'PRODUCT',
      entityId: product.id,
      value: product.price * quantity,
      metadata: { quantity, goToBooking },
    });
    if (goToBooking) {
      toast.success('Đã thêm sản phẩm vào giỏ — chọn khung giờ Spa để nhận giảm 10%!');
      navigate(ROUTES.BOOKING);
    } else {
      toast.success(`Đã thêm ${quantity} sản phẩm vào giỏ hàng`, {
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
        ogImage={product.imageUrl}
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
              src={product.imageUrl}
              alt={product.name}
              width={640}
              height={480}
              className="aspect-[4/3] w-full rounded-2xl border border-surface-border object-cover bg-surface-subtle"
            />
          </div>
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="dark">{product.brand}</Badge>
              <Badge variant="neutral">SKU: {product.sku}</Badge>
              {product.stock <= 0 ? (
                <Badge variant="danger">Tạm hết hàng</Badge>
              ) : product.stock <= 5 ? (
                <Badge variant="warning">Chỉ còn {product.stock} sản phẩm</Badge>
              ) : (
                <Badge variant="success">Còn {product.stock} sản phẩm</Badge>
              )}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">{product.name}</h1>
            <RatingStars rating={product.ratingAvg} count={product.reviewCount} />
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
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-full border border-surface-strong bg-white px-1">
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Giảm số lượng" className="h-10 w-9 font-semibold cursor-pointer">-</button>
                <span className="w-9 text-center text-sm font-semibold">{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))} disabled={product.stock <= 0} aria-label="Tăng số lượng" className="h-10 w-9 font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">+</button>
              </div>
              <Button variant="cta" size="lg" onClick={() => handleAdd(false)} disabled={product.stock <= 0}>
                <ShoppingCart className="w-4 h-4" /> {product.stock > 0 ? 'Thêm vào giỏ hàng' : 'Tạm hết hàng'}
              </Button>
              <Button variant="secondary" size="lg" onClick={() => handleAdd(true)} disabled={product.stock <= 0}>
                <CalendarCheck className="w-4 h-4" /> Đặt lịch kèm sản phẩm
              </Button>
            </div>
          </div>
        </Card>

        <ProductExtraSections product={product} relatedProducts={relatedProducts} />
      </Container>
    </>
  );
}
