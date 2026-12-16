import { useState } from 'react';
import { Card } from '@common/components';
import type { TimeSlotHeatmapCell } from '@common/types';
import { cn, formatCurrency } from '@common/utils';

interface TimeSlotHeatmapProps {
  branches: Array<{ branchId: string; branchShortName: string }>;
  slots: string[];
  cells: TimeSlotHeatmapCell[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
}

function getHeatCellClasses(pct: number): string {
  if (pct >= 85) return 'bg-red-600 text-white border-red-600';
  if (pct >= 60) return 'bg-primary text-white border-primary';
  if (pct >= 35) return 'bg-zinc-200 text-ink border-zinc-300';
  return 'bg-surface-subtle text-ink-muted border-surface-border';
}

export function TimeSlotHeatmap({
  branches,
  slots,
  cells,
  selectedBranchId,
  onSelectBranch,
}: TimeSlotHeatmapProps) {
  const [hovered, setHovered] = useState<TimeSlotHeatmapCell | null>(null);

  const cellMap = new Map<string, TimeSlotHeatmapCell>();
  for (const c of cells) {
    cellMap.set(`${c.branchId}_${c.startTime}`, c);
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-ink">
            Heatmap Công suất Lấp đầy Khung giờ (Time-slot Utilization)
          </h2>
          <p className="text-xs text-ink-muted">
            Bấm vào tên chi nhánh để lọc chéo toàn Dashboard · Rê chuột vào từng ô để xem chi tiết khung giờ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-surface-border bg-surface-subtle" /> &lt;35%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-zinc-300 bg-zinc-200" /> 35–59%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-primary" /> 60–84%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-red-600" /> &ge;85% (Cao điểm)
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[680px] space-y-2">
          <div className="grid grid-cols-[130px_repeat(9,minmax(0,1fr))] gap-1.5 text-center text-xs font-semibold text-ink-muted">
            <div className="text-left pl-1">Chi nhánh</div>
            {slots.map((s) => (
              <div key={s}>{s}</div>
            ))}
          </div>

          {branches.map((br) => {
            const isSelected = selectedBranchId === br.branchId;
            const dimmed = selectedBranchId !== 'ALL' && !isSelected;
            return (
              <div
                key={br.branchId}
                className={cn(
                  'grid grid-cols-[130px_repeat(9,minmax(0,1fr))] gap-1.5 items-center transition-opacity',
                  dimmed && 'opacity-40'
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectBranch(isSelected ? 'ALL' : br.branchId)}
                  className={cn(
                    'truncate rounded-lg border px-2 py-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                    isSelected
                      ? 'border-ink bg-ink text-white'
                      : 'border-surface-border bg-white text-ink hover:border-ink'
                  )}
                >
                  {br.branchShortName}
                </button>
                {slots.map((slot) => {
                  const cell = cellMap.get(`${br.branchId}_${slot}`);
                  const pct = cell?.utilizationPct ?? 0;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onMouseEnter={() => cell && setHovered(cell)}
                      onFocus={() => cell && setHovered(cell)}
                      onClick={() => onSelectBranch(isSelected ? 'ALL' : br.branchId)}
                      className={cn(
                        'rounded-lg border py-2 text-center text-xs font-bold transition-transform hover:scale-[1.03] cursor-pointer',
                        getHeatCellClasses(pct)
                      )}
                      aria-label={`${br.branchShortName} khung ${slot}: ${pct}%`}
                    >
                      {pct}%
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-subtle px-3.5 py-2.5 text-xs">
        {hovered ? (
          <>
            <span className="font-semibold text-ink">
              {hovered.branchShortName} · Khung {hovered.startTime}
            </span>
            <div className="flex flex-wrap items-center gap-4 text-ink-body">
              <span>
                Lấp đầy: <strong className={hovered.utilizationPct >= 85 ? 'text-red-600' : 'text-ink'}>{hovered.utilizationPct}%</strong> ({hovered.bookings}/{hovered.capacity} lượt chuẩn)
              </span>
              <span>
                Doanh thu khung giờ: <strong className="text-ink">{formatCurrency(hovered.revenue)}</strong>
              </span>
            </div>
          </>
        ) : (
          <span className="text-ink-muted">
            Di chuột vào bất kỳ ô khung giờ nào để xem số lượt đặt và doanh thu tương ứng.
          </span>
        )}
      </div>
    </Card>
  );
}
