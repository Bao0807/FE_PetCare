import type { HTMLAttributes } from 'react';
import { cn } from '@common/utils';

export type BadgeVariant = 'primary' | 'cta' | 'dark' | 'success' | 'warning' | 'danger' | 'neutral';

const variantStyles: Record<BadgeVariant, string> = {
  primary: 'bg-primary text-white border-primary',
  cta: 'bg-primary text-white border-primary',
  dark: 'bg-ink text-white border-ink',
  success: 'bg-emerald-700 text-white border-emerald-700',
  warning: 'bg-amber-700 text-white border-amber-700',
  danger: 'bg-red-600 text-white border-red-600',
  neutral: 'bg-white text-ink-body border-surface-border',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = 'primary', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
}
