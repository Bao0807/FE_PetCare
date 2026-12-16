import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@common/components';
import { ROUTES } from '@common/constants';
import type { TopPerformerItem } from '@common/types';
import { formatCurrency } from '@common/utils';

interface TopPerformersSectionProps {
  topProducts: TopPerformerItem[];
  topServices: TopPerformerItem[];
}

function RankingList({
  title,
  items,
  unitLabel,
  manageTo,
  manageLabel,
}: {
  title: string;
  items: TopPerformerItem[];
  unitLabel: string;
  manageTo: string;
  manageLabel: string;
}) {
  const maxRevenue = Math.max(1, items[0]?.revenue ?? 1);

  return (
    <Card className="space-y-4 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">{title}</h2>
        <Link
          to={manageTo}
          className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink transition-colors shrink-0"
        >
          {manageLabel} <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-xs text-ink-muted">
          Không có dữ liệu phát sinh trong bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-3.5">
          {items.map((item, idx) => {
            const widthPct = Math.max(8, Math.round((item.revenue / maxRevenue) * 100));
            return (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-ink-muted shrink-0">
                      0{idx + 1}
                    </span>
                    <span className="truncate font-semibold text-ink" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                  <div className="shrink-0 text-right whitespace-nowrap">
                    <span className="font-heading font-bold text-ink">{formatCurrency(item.revenue)}</span>
                    <span className="ml-1.5 text-[11px] text-ink-muted">
                      ({item.units} {unitLabel})
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={idx === 0 ? 'h-full rounded-full bg-ink' : 'h-full rounded-full bg-zinc-400'}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function TopPerformersSection({ topProducts, topServices }: TopPerformersSectionProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <RankingList
        title="Top 5 Sản phẩm doanh thu cao nhất"
        items={topProducts}
        unitLabel="SP"
        manageTo={ROUTES.ADMIN_PRODUCTS}
        manageLabel="Quản lý kho"
      />
      <RankingList
        title="Top 5 Dịch vụ đặt lịch nhiều nhất"
        items={topServices}
        unitLabel="lượt"
        manageTo={ROUTES.ADMIN_SERVICES}
        manageLabel="Quản lý dịch vụ"
      />
    </div>
  );
}
