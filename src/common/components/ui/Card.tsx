import type { HTMLAttributes } from 'react';
import { cn } from '@common/utils';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padded?: boolean;
}

export function Card({
  className,
  interactive = false,
  padded = true,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-teal-100 bg-white shadow-card',
        padded && 'p-5 sm:p-6',
        interactive && 'transition-shadow duration-200 hover:shadow-card-hover hover:border-primary/40 cursor-pointer',
        className
      )}
      {...props}
    />
  );
}
