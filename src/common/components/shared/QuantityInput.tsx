'use client';

import { useEffect, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { cn } from '@common/utils';

export interface QuantityInputProps {
  value: number;
  min?: number;
  max: number;
  disabled?: boolean;
  /**
   * Khi bật (ví dụ trong Giỏ hàng), bấm nút '-' lúc value === min sẽ gọi onChange(value - 1)
   * để cho phép xóa khỏi giỏ; còn khi gõ bàn phím xóa trắng rồi rời ô thì tự khôi phục giá trị hợp lệ.
   */
  allowDecrementBelowMin?: boolean;
  size?: 'sm' | 'md';
  ariaLabel?: string;
  className?: string;
  onChange: (nextValue: number) => void;
  onExceedMax?: (max: number) => void;
}

export function QuantityInput({
  value,
  min = 1,
  max,
  disabled = false,
  allowDecrementBelowMin = false,
  size = 'md',
  ariaLabel = 'Số lượng',
  className,
  onChange,
  onExceedMax,
}: QuantityInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const effectiveMax = Math.max(0, max);
  const inputDisabled = disabled || effectiveMax <= 0;
  const decrementDisabled = disabled || (!allowDecrementBelowMin && value <= min);
  const incrementDisabled = disabled || value >= effectiveMax;

  const commitDraft = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      const fallback = effectiveMax >= min ? Math.min(Math.max(value, min), effectiveMax) : value;
      setDraft(String(fallback));
      if (fallback !== value) onChange(fallback);
      return;
    }

    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed) || parsed < min) {
      const clampedMin = effectiveMax >= min ? min : Math.max(min, value);
      setDraft(String(clampedMin));
      if (clampedMin !== value) onChange(clampedMin);
      return;
    }

    if (parsed > effectiveMax) {
      const clampedMax = Math.max(min, effectiveMax);
      setDraft(String(clampedMax));
      if (clampedMax !== value) onChange(clampedMax);
      onExceedMax?.(effectiveMax);
      return;
    }

    setDraft(String(parsed));
    if (parsed !== value) onChange(parsed);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    if (digitsOnly === '') {
      setDraft('');
      return;
    }

    const parsed = Number.parseInt(digitsOnly, 10);
    if (!Number.isFinite(parsed)) {
      setDraft('');
      return;
    }

    if (parsed === 0) {
      setDraft('0');
      return;
    }

    if (parsed > effectiveMax) {
      const clampedMax = Math.max(min, effectiveMax);
      setDraft(String(clampedMax));
      if (clampedMax !== value) onChange(clampedMax);
      onExceedMax?.(effectiveMax);
      return;
    }

    setDraft(String(parsed));
    if (parsed >= min && parsed !== value) {
      onChange(parsed);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitDraft(draft);
      e.currentTarget.blur();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(String(value));
      e.currentTarget.blur();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (value < effectiveMax) {
        onChange(value + 1);
      } else {
        onExceedMax?.(effectiveMax);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (value > min) {
        onChange(value - 1);
      }
    }
  };

  const handleDecrement = () => {
    if (decrementDisabled) return;
    const next = allowDecrementBelowMin ? value - 1 : Math.max(min, value - 1);
    onChange(next);
  };

  const handleIncrement = () => {
    if (disabled) return;
    if (value >= effectiveMax) {
      onExceedMax?.(effectiveMax);
      return;
    }
    onChange(value + 1);
  };

  const buttonSizeClass = size === 'sm' ? 'h-8 w-8' : 'h-10 w-9';
  const inputSizeClass = size === 'sm' ? 'h-8 w-10 text-xs sm:text-sm' : 'h-10 w-12 text-sm';

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border border-surface-strong bg-white transition-colors focus-within:border-ink focus-within:ring-2 focus-within:ring-primary/20',
        size === 'md' && 'px-1',
        disabled && 'opacity-60',
        className
      )}
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={decrementDisabled}
        aria-label="Giảm số lượng"
        className={cn(
          buttonSizeClass,
          'font-semibold text-ink transition-colors cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed'
        )}
      >
        -
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft}
        disabled={inputDisabled}
        aria-label={ariaLabel}
        onChange={handleInputChange}
        onBlur={() => commitDraft(draft)}
        onKeyDown={handleKeyDown}
        onFocus={(e) => {
          const input = e.currentTarget;
          window.requestAnimationFrame(() => {
            if (document.activeElement === input) {
              input.select();
            }
          });
        }}
        className={cn(
          inputSizeClass,
          'bg-transparent text-center font-semibold tabular-nums text-ink focus:outline-none disabled:cursor-not-allowed'
        )}
      />
      <button
        type="button"
        onClick={handleIncrement}
        disabled={incrementDisabled}
        aria-label="Tăng số lượng"
        className={cn(
          buttonSizeClass,
          'font-semibold text-ink transition-colors cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed'
        )}
      >
        +
      </button>
    </div>
  );
}
