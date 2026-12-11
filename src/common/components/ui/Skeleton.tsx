import type { HTMLAttributes } from 'react';
import { cn } from '@common/utils';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-teal-100/70', className)}
      {...props}
    />
  );
}
