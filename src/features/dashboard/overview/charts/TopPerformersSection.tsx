import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Package, Sparkles, TrendingDown } from 'lucide-react';
import { ROUTES } from '@common/constants';
import type { TopPerformerItem } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { EmptyState } from '../../components/ui';
import { ChartCard } from '../ChartCard';

interface TopPerformersSectionProps {
  topProducts: TopPerformerItem[];
  slowProducts: TopPerformerItem[];
  topServices: TopPerformerItem[];
  slowServices: TopPerformerItem[];
  hasDetailData: boolean;
  isAdmin: boolean;
}

function PerformerList({
  items,
  unitLabel,
  targetBaseRoute,
  isAdmin,
  barColorClass,
  isSlowMode,
}: {
  items: TopPerformerItem[];
  unitLabel: string;
  targetBaseRoute: string;
  isAdmin: boolean;
  barColorClass: string;
  isSlowMode: boolean;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title={isSlowMode ? 'Không có mặt hàng bán chậm' : 'Chưa phát sinh doanh số'}
        description={
          isSlowMode
            ? 'Không có dữ liệu hoặc bộ lọc danh mục hiện tại không áp dụng cho nhóm này.'
            : 'Dữ liệu xếp hạng sẽ hiển thị khi có đơn hàng hợp lệ.'
        }
        className="py-8"
      />
    );
  }

  const maxMetric = isSlowMode
    ? Math.max(...items.map((i) => i.stock ?? i.units), 1)
    : Math.max(...items.map((i) => i.revenue), 1);

  return (
    <ol className="divide-y divide-surface-border">
      {items.map((item, idx) => {
        const currentVal = isSlowMode ? (item.stock ?? item.units) : item.revenue;
        const widthPct =
          currentVal <= 0 ? 4 : Math.max(6, Math.round((currentVal / maxMetric) * 100));

        const rowContent = (
          <div className="space-y-1.5 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <span className="font-mono text-xs font-semibold text-ink-subtle tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="truncate text-sm font-medium text-ink group-hover:text-primary">
                  {item.name}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-right">
                <span className="text-sm font-semibold text-ink tabular-nums">
                  {formatCurrency(item.revenue)}
                </span>
                {isAdmin && (
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 pl-6">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={cn('h-full rounded-full transition-all', barColorClass)}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
              <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                {item.units} {unitLabel}
                {typeof item.stock === 'number'
                  ? ` · Tồn ${item.stock}`
                  : ` · ${item.sharePct}%`}
              </span>
            </div>
          </div>
        );

        return (
          <li key={item.id}>
            {isAdmin ? (
              <Link
                to={`${targetBaseRoute}?q=${encodeURIComponent(item.name)}`}
                className="group block rounded-lg px-2 -mx-2 transition-colors hover:bg-surface-subtle/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {rowContent}
              </Link>
            ) : (
              <div className="group">{rowContent}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function TopPerformersSection({
  topProducts,
  slowProducts,
  topServices,
  slowServices,
  hasDetailData,
  isAdmin,
}: TopPerformersSectionProps) {
  const [productMode, setProductMode] = useState<'top' | 'slow'>('top');
  const [serviceMode, setServiceMode] = useState<'top' | 'slow'>('top');

  const showingSlowProducts = productMode === 'slow' && hasDetailData;
  const showingSlowServices = serviceMode === 'slow' && hasDetailData;

  const displayedProducts = showingSlowProducts ? slowProducts : topProducts;
  const displayedServices = showingSlowServices ? slowServices : topServices;

  const productControls = hasDetailData ? (
    <div
      role="group"
      aria-label="Chế độ xem sản phẩm bán chạy hoặc bán chậm"
      className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
    >
      <button
        type="button"
        aria-pressed={productMode === 'top'}
        onClick={() => setProductMode('top')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          productMode === 'top'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Bán chạy
      </button>
      <button
        type="button"
        aria-pressed={productMode === 'slow'}
        onClick={() => setProductMode('slow')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          productMode === 'slow'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Bán chậm
      </button>
    </div>
  ) : null;

  const serviceControls = hasDetailData ? (
    <div
      role="group"
      aria-label="Chế độ xem dịch vụ đặt nhiều hoặc ít"
      className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
    >
      <button
        type="button"
        aria-pressed={serviceMode === 'top'}
        onClick={() => setServiceMode('top')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          serviceMode === 'top'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Đặt nhiều
      </button>
      <button
        type="button"
        aria-pressed={serviceMode === 'slow'}
        onClick={() => setServiceMode('slow')}
        className={cn(
          'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
          serviceMode === 'slow'
            ? 'bg-white text-ink shadow-sm font-semibold'
            : 'text-ink-muted hover:text-ink'
        )}
      >
        Đặt ít
      </button>
    </div>
  ) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ChartCard
        title={showingSlowProducts ? '5 Sản phẩm bán chậm nhất' : 'Top 5 Sản phẩm bán chạy'}
        icon={
          showingSlowProducts ? (
            <TrendingDown className="h-4 w-4 text-amber-600" />
          ) : (
            <Package className="h-4 w-4 text-emerald-700" />
          )
        }
        controls={productControls}
        tableData={{
          caption: showingSlowProducts
            ? 'Top 5 sản phẩm bán chậm và tồn kho hiện tại'
            : 'Top 5 sản phẩm bán chạy theo doanh thu',
          headers: ['Sản phẩm', 'Đã bán', 'Tồn kho', 'Doanh thu'],
          rows: displayedProducts.map((p) => [
            p.name,
            p.units,
            typeof p.stock === 'number' ? p.stock : '—',
            formatCurrency(p.revenue),
          ]),
        }}
      >
        <PerformerList
          items={displayedProducts}
          unitLabel="sp"
          targetBaseRoute={ROUTES.ADMIN_PRODUCTS}
          isAdmin={isAdmin}
          isSlowMode={showingSlowProducts}
          barColorClass={showingSlowProducts ? 'bg-amber-500' : 'bg-emerald-600'}
        />
      </ChartCard>

      <ChartCard
        title={showingSlowServices ? '5 Dịch vụ ít lượt đặt nhất' : 'Top 5 Dịch vụ Spa & Khám'}
        icon={
          showingSlowServices ? (
            <TrendingDown className="h-4 w-4 text-amber-600" />
          ) : (
            <Sparkles className="h-4 w-4 text-indigo-700" />
          )
        }
        controls={serviceControls}
        tableData={{
          caption: showingSlowServices
            ? '5 dịch vụ ít lượt đặt nhất'
            : 'Top 5 dịch vụ theo doanh thu',
          headers: ['Dịch vụ', 'Lượt đặt', 'Doanh thu', 'Tỷ trọng'],
          rows: displayedServices.map((s) => [
            s.name,
            s.units,
            formatCurrency(s.revenue),
            `${s.sharePct}%`,
          ]),
        }}
      >
        <PerformerList
          items={displayedServices}
          unitLabel="lượt"
          targetBaseRoute={ROUTES.ADMIN_SERVICES}
          isAdmin={isAdmin}
          isSlowMode={showingSlowServices}
          barColorClass={showingSlowServices ? 'bg-amber-500' : 'bg-indigo-600'}
        />
      </ChartCard>
    </div>
  );
}
