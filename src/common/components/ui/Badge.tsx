import type { HTMLAttributes } from 'react';
import { cn } from '@common/utils';

export type BadgeVariant = 'primary' | 'cta' | 'success' | 'warning' | 'danger' | 'neutral';

const variantStyles: Record<BadgeVariant, string> = {
  primary: 'bg-primary-light text-ink border-primary/20',
  cta: 'bg-cta-light text-orange-800 border-cta/25',
  success: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-100 text-amber-900 border-amber-200',
  danger: 'bg-red-100 text-red-800 border-red-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = 'primary', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
}
