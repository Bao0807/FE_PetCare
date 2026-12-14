import { ShoppingCart, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { EVENT_NAMES, routeHelpers } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { Product } from '@common/types';
import { useCartStore } from '@stores/cart.store';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PriceDisplay } from './PriceDisplay';
import { RatingStars } from './RatingStars';

export interface ProductCardProps {
  product: Product;
  isCrossSell?: boolean;
}

export function ProductCard({ product, isCrossSell = false }: ProductCardProps) {
  const addProduct = useCartStore((s) => s.addProduct);
  const track = useTrackEvent();

  const handleAdd = () => {
    addProduct({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: product.imageUrl,
      unitPrice: product.price,
      quantity: 1,
      isCrossSell,
    });
    track({
      eventName: isCrossSell ? EVENT_NAMES.CLICK_CROSS_SELL : EVENT_NAMES.ADD_TO_CART,
      entityType: 'PRODUCT',
      entityId: product.id,
      value: product.price,
      metadata: { isCrossSell, category: product.category },
    });
    toast.success(`Đã thêm "${product.name}" vào giỏ hàng`);
  };

  return (
    <Card
      padded={false}
      className="flex flex-col overflow-hidden transition-colors duration-200 hover:border-zinc-400"
    >
      <Link
        to={routeHelpers.productDetail(product.slug)}
        className="relative block aspect-[4/3] overflow-hidden bg-surface-subtle cursor-pointer"
      >
        <img
          src={product.imageUrl}
          alt={product.name}
          width={400}
          height={300}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        {product.isFlashSale && (
          <Badge variant="cta" className="absolute left-3 top-3">
            <Zap className="w-3 h-3" aria-hidden="true" />
            Flash Sale
          </Badge>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold uppercase tracking-wider">{product.brand}</span>
          <span>{product.petType === 'DOG' ? 'Cho Chó' : product.petType === 'CAT' ? 'Cho Mèo' : 'Chó & Mèo'}</span>
        </div>
        <Link
          to={routeHelpers.productDetail(product.slug)}
          className="line-clamp-2 font-heading text-sm sm:text-base font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
        >
          {product.name}
        </Link>
        <RatingStars rating={product.ratingAvg} count={product.reviewCount} />
        <div className="mt-auto pt-2 space-y-3">
          <PriceDisplay price={product.price} originalPrice={product.originalPrice} size="md" />
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={handleAdd}
            disabled={product.stock <= 0}
            className="hover:bg-ink hover:text-white hover:border-ink"
          >
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            {product.stock > 0 ? 'Thêm vào giỏ' : 'Tạm hết hàng'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
