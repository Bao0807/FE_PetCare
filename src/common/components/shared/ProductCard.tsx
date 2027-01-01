'use client';

import { CountdownTimer } from './CountdownTimer';
import { ImageOff, ShoppingCart, Zap } from 'lucide-react';
import { Link, useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
import { EVENT_NAMES, ROUTES, routeHelpers } from '@common/constants';
import { useTrackEvent } from '@common/hooks';
import type { Product, ProductCartItem } from '@common/types';
import { getPurchasableStock, isInternalRole, resolveImageUrl } from '@common/utils';
import { useCartStore } from '@stores/cart.store';
import { useAuthStore } from '@stores/auth.store';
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
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isInternal = isInternalRole(user?.role);
  const items = useCartStore((s) => s.items);
  const addProduct = useCartStore((s) => s.addProduct);
  const track = useTrackEvent();

  const inCartQty = items
    .filter((i): i is ProductCartItem => i.kind === 'PRODUCT' && i.productId === product.id)
    .reduce((sum, i) => sum + i.quantity, 0);
  const purchasableStock = getPurchasableStock(product);
  const canAddMore = purchasableStock > inCartQty;

  const handleAdd = () => {
    const { accessToken, user: currentUser } = useAuthStore.getState();
    if (isInternalRole(currentUser?.role)) return;
    if (!accessToken || !currentUser) {
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
      const redirect = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
      navigate(`${ROUTES.LOGIN}?redirect=${redirect}`);
      return;
    }
    if (purchasableStock <= 0 || !canAddMore) {
      toast.error(
        purchasableStock <= 0
          ? `Sản phẩm "${product.name}" hiện đã hết hàng hoặc hết suất Flash Sale.`
          : `Sản phẩm "${product.name}" chỉ còn tối đa ${purchasableStock} suất khả dụng.`
      );
      return;
    }
    addProduct(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: product.imageObjectKey || product.imageUrl,
        unitPrice: product.price,
        quantity: 1,
        isCrossSell,
      },
      purchasableStock
    );
    track({
      eventName: isCrossSell ? EVENT_NAMES.CLICK_CROSS_SELL : EVENT_NAMES.ADD_TO_CART,
      entityType: 'PRODUCT',
      entityId: product.id,
      value: product.price,
      metadata: { isCrossSell, category: product.category },
    });
    toast.success(`Đã thêm "${product.name}" vào giỏ hàng`, {
      action: {
        label: 'Xem giỏ',
        onClick: () => navigate(ROUTES.CART),
      },
    });
  };

  return (
    <Card
      padded={false}
      className="row-span-4 grid min-w-0 grid-rows-subgrid gap-y-0 overflow-hidden transition-colors duration-200 hover:border-zinc-400"
    >
      <Link
        to={routeHelpers.productDetail(product.slug)}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-surface-subtle cursor-pointer"
      >
        <ImageOff className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <img
          onError={e => { e.currentTarget.hidden = true; }}
          onLoad={e => { e.currentTarget.hidden = false; }}
          src={resolveImageUrl(product.imageObjectKey || product.imageUrl)}
          alt={product.name}
          width={400}
          height={300}
          loading="lazy"
          className="relative h-full w-full bg-white object-cover"
        />
        {product.isFlashSale && (
          <Badge variant="danger" className="absolute left-2.5 top-2.5 sm:left-3 sm:top-3">
            <Zap className="w-3 h-3" aria-hidden="true" />
            Flash Sale
          </Badge>
        )}
        {product.isFlashSale && product.flashSaleEndsAt && (
          <div className="absolute inset-x-1.5 bottom-1.5 sm:inset-x-3 sm:bottom-3">
            <div className="flex w-fit flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-white/95 px-1.5 py-1 text-[11px] font-medium leading-4 text-ink shadow-sm ring-1 ring-black/5 backdrop-blur-sm sm:text-xs">
              <CountdownTimer targetIso={product.flashSaleEndsAt} label="" />
              <span>Còn {purchasableStock} suất</span>
            </div>
          </div>
        )}
      </Link>
      <div className="flex min-w-0 flex-col gap-2 p-3 sm:gap-2.5 sm:p-4">
        <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-ink-muted">
          <span className="truncate font-semibold uppercase tracking-wider">{product.brand}</span>
          <span className="shrink-0">
            {product.petType === 'DOG' ? 'Cho Chó' : product.petType === 'CAT' ? 'Cho Mèo' : 'Chó & Mèo'}
          </span>
        </div>
        <Link
          to={routeHelpers.productDetail(product.slug)}
          className="line-clamp-2 font-serif text-sm sm:text-[17px] font-semibold leading-snug text-ink hover:text-primary transition-colors cursor-pointer"
        >
          {product.name}
        </Link>
        <RatingStars rating={product.ratingAvg} count={product.reviewCount} className="mt-auto" />
      </div>
      <PriceDisplay price={product.price} originalPrice={product.originalPrice} size="sm" className="self-start px-3 sm:px-4 sm:text-lg" />
      <div className="px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4">
        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={handleAdd}
          disabled={purchasableStock <= 0 || isInternal}
          title={isInternal ? 'Tài khoản nội bộ chỉ được xem, không thể đặt mua' : undefined}
          className="min-h-11 hover:bg-primary hover:text-white hover:border-primary px-1.5 sm:px-4"
        >
          <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isInternal
              ? 'Chỉ xem'
              : purchasableStock > 0
                ? 'Thêm vào giỏ'
                : product.isFlashSale && product.stock > 0
                  ? 'Hết suất Flash Sale'
                  : 'Tạm hết hàng'}
          </span>
        </Button>
      </div>
    </Card>
  );
}
