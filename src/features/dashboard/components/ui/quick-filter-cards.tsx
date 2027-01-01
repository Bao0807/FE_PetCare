'use client';

import { type LucideIcon } from 'lucide-react';
import { cn } from '@common/utils';

export interface QuickFilterCardItem<TKey extends string = string> {
  key: TKey;
  label: string;
  count: number;
  icon: LucideIcon;
  iconClassName?: string;
}

interface QuickFilterCardsProps<TKey extends string> {
  items: ReadonlyArray<QuickFilterCardItem<TKey>>;
  activeKey: TKey;
  onSelect: (key: TKey) => void;
  ariaLabel?: string;
}

export function QuickFilterCards<TKey extends string>({
  items,
  activeKey,
  onSelect,
  ariaLabel = 'Bộ lọc thống kê nhanh',
}: QuickFilterCardsProps<TKey>) {
  return (
    <section aria-label={ariaLabel} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => {
        const active = activeKey === item.key;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(item.key)}
            className={cn(
              'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
              active
                ? 'border-primary bg-primary/5 text-ink'
                : 'border-surface-border bg-white text-ink-body hover:border-surface-strong'
            )}
          >
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
              <Icon
                className={cn('h-4 w-4 shrink-0 text-ink-muted', item.iconClassName)}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 font-serif text-lg font-bold text-ink tabular-nums">
              {item.count.toLocaleString('vi-VN')}
            </span>
          </button>
        );
      })}
    </section>
  );
}
