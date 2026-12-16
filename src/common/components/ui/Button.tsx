import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@common/utils';

export type ButtonVariant = 'cta' | 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-white hover:bg-zinc-800 hover:shadow-sm active:bg-black active:scale-[0.98]',
  cta: 'bg-primary text-white hover:bg-primary-hover hover:shadow-sm active:bg-[#174EA6] active:scale-[0.98]',
  secondary: 'bg-white text-ink border border-surface-strong hover:border-ink hover:bg-surface-subtle active:bg-zinc-200/70 active:scale-[0.98]',
  ghost: 'bg-transparent text-ink-muted hover:text-ink hover:bg-surface-subtle active:bg-zinc-200/60',
  danger: 'bg-red-600 text-white hover:bg-red-700 hover:shadow-sm active:bg-red-800 active:scale-[0.98]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-4 py-1.5 text-xs sm:text-sm rounded-full gap-1.5',
  md: 'min-h-10 px-5 py-2 text-sm rounded-full gap-2',
  lg: 'min-h-11 px-6 py-2.5 text-sm sm:text-base rounded-full gap-2',
};

export function buttonVariants({
  variant = 'cta',
  size = 'md',
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center font-heading font-semibold transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'cta',
      size = 'md',
      isLoading = false,
      fullWidth = false,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={buttonVariants({ variant, size, fullWidth, className })}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  )
);

Button.displayName = 'Button';
