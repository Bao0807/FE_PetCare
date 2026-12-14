import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@common/utils';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-ink">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cn(
            'w-full min-h-11 rounded-xl border bg-white px-4 py-2.5 text-sm sm:text-base text-ink placeholder:text-zinc-400 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/20',
            error ? 'border-red-600 focus:border-red-600' : 'border-surface-strong focus:border-ink',
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-red-600" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-xs text-ink-muted">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
