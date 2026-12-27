import { Card } from '@common/components';
import type { ConversionFunnel, FunnelStageKey } from '@common/types';

export const FUNNEL_STAGE_LABELS: Record<FunnelStageKey, string> = {
  visit: 'Truy cập',
  view: 'Xem sản phẩm hoặc dịch vụ',
  intent: 'Thêm giỏ hoặc chọn giờ',
  checkout: 'Bắt đầu thanh toán',
  purchase: 'Đặt hàng thành công',
};

export function ConversionFunnelChart({ funnel }: { funnel?: ConversionFunnel }) {
  const totalVisits = funnel?.stages[0]?.sessions ?? 0;
  const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">Phễu chuyển đổi</h2>
          <p className="text-sm text-ink-muted">Số phiên đi qua từng bước theo bộ lọc hiện tại.</p>
        </div>
        {totalVisits > 0 && (
          <div className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800">
            Chuyển đổi tổng <strong>{format.format(funnel?.overallConversionPct ?? 0)}%</strong>
          </div>
        )}
      </div>
      {!funnel || totalVisits === 0 ? (
        <p className="rounded-lg bg-surface-subtle px-4 py-5 text-sm text-ink-muted">
          Chưa có phiên truy cập trong bộ lọc này.
        </p>
      ) : (
        <ol className="space-y-3">
          {funnel.stages.map((stage, index) => {
            const details = index === 0
              ? 'Bắt đầu phễu'
              : `${format.format(stage.conversionPct)}% chuyển bước · ${format.format(stage.dropOffPct)}% rời bỏ`;
            return (
              <li key={stage.key} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold text-ink">{FUNNEL_STAGE_LABELS[stage.key]}</span>
                  <span className="tabular-nums text-ink">
                    <strong>{format.format(stage.sessions)}</strong> phiên
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-emerald-700 transition-[width] motion-reduce:transition-none"
                    style={{ width: `${stage.sessions * 100 / totalVisits}%` }}
                  />
                </div>
                <p className="text-xs text-ink-muted">{details}</p>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
