import { calcDiscountPercent, cn, formatCurrency } from '@common/utils';
import { Badge } from '../ui/Badge';

export interface PriceDisplayProps {
  price: number;
  originalPrice?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const priceSize = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-2xl',
};

export function PriceDisplay({
  price,
  originalPrice,
  size = 'md',
  className,
}: PriceDisplayProps) {
  const discount = calcDiscountPercent(price, originalPrice);

  return (
    <div className={cn('flex flex-wrap items-baseline gap-2', className)}>
      <span className={cn('font-heading font-bold text-ink', priceSize[size])}>
        {formatCurrency(price)}
      </span>
      {originalPrice !== undefined && originalPrice > price && (
        <>
          <span className="text-xs sm:text-sm text-ink-muted line-through">
            {formatCurrency(originalPrice)}
          </span>
          {discount > 0 && <Badge variant="danger">-{discount}%</Badge>}
        </>
      )}
    </div>
  );
}
