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
        'rounded-2xl border border-surface-border bg-white',
        padded && 'p-4 sm:p-6',
        interactive && 'transition-colors duration-200 hover:border-ink/40 cursor-pointer',
        className
      )}
      {...props}
    />
  );
}
