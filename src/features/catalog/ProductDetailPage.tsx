import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, ShoppingCart } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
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
import { useCartStore } from '@stores/cart.store';

export default function ProductDetailPage() {
  const { slug = '' } = useParams();
  const [quantity, setQuantity] = useState(1);
  const addProduct = useCartStore((s) => s.addProduct);
  const track = useTrackEvent();

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogService.getProductBySlug(slug),
    enabled: Boolean(slug),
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

  const handleAdd = () => {
    addProduct({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: product.imageUrl,
      unitPrice: product.price,
      quantity,
    });
    track({
      eventName: EVENT_NAMES.ADD_TO_CART,
      entityType: 'PRODUCT',
      entityId: product.id,
      value: product.price * quantity,
      metadata: { quantity },
    });
    toast.success(`Đã thêm ${quantity} sản phẩm vào giỏ hàng`);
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
              {product.stock > 0 && <Badge variant="success">Còn {product.stock} sản phẩm</Badge>}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">{product.name}</h1>
            <RatingStars rating={product.ratingAvg} count={product.reviewCount} />
            <PriceDisplay price={product.price} originalPrice={product.originalPrice} size="lg" />
            <p className="text-sm sm:text-base text-ink-body leading-relaxed">{product.description}</p>
            <div className="rounded-xl border border-surface-border bg-surface-subtle p-4 text-sm text-ink space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" /> Ưu đãi khi mua kèm lịch dịch vụ
              </div>
              <p className="text-ink-muted">
                Giảm tự động 10% giá sản phẩm này và miễn phí vận chuyển khi đặt kèm bất kỳ lịch hẹn Spa/Khám thú y nào trong cùng giỏ hàng.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-full border border-surface-strong bg-white px-1">
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="h-10 w-9 font-semibold cursor-pointer">-</button>
                <span className="w-9 text-center text-sm font-semibold">{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))} className="h-10 w-9 font-semibold cursor-pointer">+</button>
              </div>
              <Button variant="cta" size="lg" onClick={handleAdd}>
                <ShoppingCart className="w-4 h-4" /> Thêm vào giỏ hàng
              </Button>
              <Link to={ROUTES.BOOKING}>
                <Button variant="secondary" size="lg">
                  <CalendarCheck className="w-4 h-4" /> Đặt lịch kèm sản phẩm
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </Container>
    </>
  );
}
