import { AlertTriangle, CheckCircle2, Filter } from 'lucide-react';
import type { ConversionFunnel, FunnelStageKey } from '@common/types';
import { cn } from '@common/utils';
import { EmptyState, Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui';
import { ChartCard } from '../ChartCard';

const STAGE_LABELS: Record<FunnelStageKey, string> = {
  visit: 'Truy cập trang',
  view: 'Xem sản phẩm / dịch vụ',
  intent: 'Thêm giỏ / Chọn khung giờ',
  checkout: 'Vào bước thanh toán',
  purchase: 'Hoàn tất đơn hàng',
};

const STAGE_BAR_COLORS: Record<FunnelStageKey, string> = {
  visit: 'bg-slate-500',
  view: 'bg-indigo-600',
  intent: 'bg-sky-600',
  checkout: 'bg-violet-600',
  purchase: 'bg-emerald-600',
};

interface ConversionFunnelChartProps {
  funnel?: ConversionFunnel;
}

export function ConversionFunnelChart({ funnel }: ConversionFunnelChartProps) {
  const stages = funnel?.stages ?? [];
  const visits = stages[0]?.sessions ?? 0;
  const fromStart = (sessions: number) => visits > 0 ? Number((100 * sessions / visits).toFixed(1)) : 0;
  const maxDropStage = stages.reduce<FunnelStageKey | null>((bestKey, stage) => {
    if (stage.dropOffPct <= 0) return bestKey;
    const best = stages.find((s) => s.key === bestKey);
    if (!best || stage.dropOffPct > best.dropOffPct) return stage.key;
    return bestKey;
  }, null);

  const tableData = {
    caption: 'Phễu chuyển đổi hành trình khách hàng',
    headers: ['Giai đoạn', 'Số phiên', 'Chuyển đổi từ đầu phễu', 'Rơi so với bước trước'],
    rows: stages.map((s) => [
      STAGE_LABELS[s.key] ?? s.key,
      s.sessions.toLocaleString('vi-VN'),
      `${fromStart(s.sessions)}%`,
      s.dropOffPct > 0 ? `-${s.dropOffPct}%` : '0%',
    ]),
  };

  return (
    <ChartCard
      title="Phễu Chuyển đổi O2O (Funnel)"
      icon={<Filter className="h-4 w-4 text-sky-700" />}
      infoTooltip="Đo lường tỷ lệ phiên truy cập đi qua 5 bước từ lúc vào trang đến khi thanh toán thành công. Độ dài thanh là tỷ lệ từ đầu phễu. Khi lọc loại đơn, chỉ xét phiên liên kết với đơn thuộc loại đó."
      tableData={tableData}
    >
      {visits === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu phễu"
          description="Chưa ghi nhận phiên truy cập phù hợp trong kỳ và bộ lọc này."
        />
      ) : (
        <div className="space-y-4">
          {stages.map((stage, idx) => {
            const isBiggestDrop = maxDropStage === stage.key && stage.dropOffPct > 0;
            const barWidth = fromStart(stage.sessions);
            const stepPassPct = stage.conversionPct;

            return (
              <Tooltip key={stage.key}>
                <TooltipTrigger asChild>
                  <div
                    tabIndex={0}
                    className="space-y-1.5 rounded-lg p-1 -m-1 transition-colors hover:bg-surface-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-default"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-ink-subtle tabular-nums">
                          0{idx + 1}
                        </span>
                        <span className="font-medium text-ink">
                          {STAGE_LABELS[stage.key] ?? stage.key}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 tabular-nums">
                        {stage.dropOffPct > 0 && (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold',
                              isBiggestDrop
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-surface-subtle text-ink-muted'
                            )}
                          >
                            {isBiggestDrop && (
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            )}
                            Rơi {stage.dropOffPct}%
                          </span>
                        )}
                        <span className="font-semibold text-ink">
                          {stage.sessions.toLocaleString('vi-VN')} phiên
                        </span>
                        <span className="w-12 text-right font-mono text-xs text-primary">
                          {barWidth}%
                        </span>
                      </div>
                    </div>

                    <div className="h-3 w-full overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          isBiggestDrop ? 'bg-amber-600' : STAGE_BAR_COLORS[stage.key]
                        )}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="font-semibold">
                    Bước 0{idx + 1} · {STAGE_LABELS[stage.key] ?? stage.key}
                  </p>
                  <p className="tabular-nums">
                    Quy mô: {stage.sessions.toLocaleString('vi-VN')} phiên ({barWidth}% từ đầu phễu)
                  </p>
                  <p className="tabular-nums text-emerald-300">
                    {idx === 0 ? 'Đầu phễu' : `Đi tiếp từ bước trước: ${stepPassPct}%`}
                    {stage.dropOffPct > 0 ? ` · Rơi bỏ ${stage.dropOffPct}%` : ''}
                  </p>
                </TooltipContent>
              </Tooltip>
            );
          })}

          {funnel?.purchaseRatePct != null && (
            <div className="flex items-center justify-between px-3.5 text-sm font-medium">
              <span>Phiên mua hàng (kể cả mua nhanh)</span>
              <span>{funnel.convertedSessions}/{visits} · {funnel.purchaseRatePct}%</span>
            </div>
          )}
          {funnel && (
            <div className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-subtle/60 px-3.5 py-2 text-xs text-ink-body">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Phiên đi đủ 5 bước
              </span>
              <span className="font-semibold text-ink tabular-nums">
                {funnel.overallConversionPct}%
              </span>
            </div>
          )}
        </div>
      )}
    </ChartCard>
  );
}
