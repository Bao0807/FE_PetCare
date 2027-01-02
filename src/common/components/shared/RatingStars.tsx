import { Star } from 'lucide-react';
import { cn } from '@common/utils';

export interface RatingStarsProps {
  rating: number;
  count?: number;
  className?: string;
}

export function RatingStars({ rating, count, className }: RatingStarsProps) {
  const fullCount = Math.round(rating);
  return (
    <div className={cn('inline-flex items-center gap-1.5 text-xs sm:text-sm', className)}>
      <div role="img" className="flex items-center gap-0.5 text-amber-500" aria-label={`Đánh giá ${rating} trên 5 sao`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn('w-3.5 h-3.5', star <= fullCount ? 'fill-amber-400 text-amber-500' : 'text-zinc-300')}
            aria-hidden="true"
          />
        ))}
      </div>
      <span className="font-semibold text-ink">{rating.toFixed(1)}</span>
      {typeof count === 'number' && <span className="text-ink-muted">({count})</span>}
    </div>
  );
}
