import type { HTMLAttributes } from 'react';
import { cn } from '@common/utils';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-zinc-100', className)}
      {...props}
    />
  );
}
