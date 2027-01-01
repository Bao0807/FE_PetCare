'use client';

import { type ReactNode } from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from '@common/components';
import { cn } from '@common/utils';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Không thể tải dữ liệu',
  message = 'Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại sau ít phút.',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/40 px-6 py-10 text-center',
        className
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-700">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-serif text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Thử lại
        </Button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title = 'Chưa có dữ liệu phù hợp',
  description = 'Thử điều chỉnh bộ lọc hoặc thêm mới mục dữ liệu để bắt đầu.',
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-surface-strong bg-white px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface-subtle text-ink-muted">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-serif text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function KpiStripSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải chỉ số KPI"
      className={cn(
        'grid divide-y divide-surface-border rounded-xl border border-surface-border bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0',
        count === 4 && 'lg:grid-cols-4',
        count === 3 && 'lg:grid-cols-3'
      )}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="p-4 sm:p-5 space-y-2.5">
          <div className="h-3 w-24 animate-pulse rounded bg-surface-subtle" />
          <div className="h-7 w-32 animate-pulse rounded bg-zinc-200/70" />
          <div className="h-3 w-28 animate-pulse rounded bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ heightClass = 'h-72' }: { heightClass?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải biểu đồ"
      className="rounded-xl border border-surface-border bg-white p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <div className="h-4 w-44 animate-pulse rounded bg-zinc-200/80" />
          <div className="h-3 w-64 animate-pulse rounded bg-surface-subtle" />
        </div>
        <div className="h-7 w-24 animate-pulse rounded-md bg-surface-subtle" />
      </div>
      <div className={cn('w-full animate-pulse rounded-lg bg-surface-subtle', heightClass)} />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải bảng dữ liệu"
      className="rounded-xl border border-surface-border bg-white overflow-hidden"
    >
      <div className="h-10 border-b border-surface-border bg-surface-subtle" />
      <div className="divide-y divide-surface-border">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-4 w-24 animate-pulse rounded bg-zinc-200/80" />
            <div className="h-4 flex-1 animate-pulse rounded bg-surface-subtle" />
            <div className="h-4 w-24 animate-pulse rounded bg-zinc-200/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
