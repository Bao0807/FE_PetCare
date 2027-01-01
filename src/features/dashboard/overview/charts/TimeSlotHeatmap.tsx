'use client';

import { CalendarClock } from 'lucide-react';
import type { TimeSlotHeatmapCell } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { EmptyState, Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui';
import { ChartCard } from '../ChartCard';

interface TimeSlotHeatmapProps {
  slots: string[];
  branches: Array<{ branchId: string; branchShortName: string }>;
  cells: TimeSlotHeatmapCell[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
}

function getHeatStyle(pct: number): string {
  if (pct >= 80) return 'border-rose-300 bg-rose-50 text-rose-800 font-semibold';
  if (pct >= 55) return 'border-amber-200 bg-amber-50 text-amber-900 font-semibold';
  if (pct >= 25) return 'border-teal-200 bg-teal-50 text-teal-800 font-medium';
  return 'border-slate-200 bg-slate-50/70 text-slate-600';
}

export function TimeSlotHeatmap({
  slots,
  branches,
  cells,
  selectedBranchId,
  onSelectBranch,
}: TimeSlotHeatmapProps) {
  const cellMap = new Map<string, TimeSlotHeatmapCell>();
  cells.forEach((cell) => {
    cellMap.set(`${cell.branchId}__${cell.startTime}`, cell);
  });

  const activeBranch =
    selectedBranchId !== 'ALL'
      ? branches.find((b) => b.branchId === selectedBranchId)
      : undefined;
  const exportBranches = activeBranch ? [activeBranch] : branches;

  const tableData = {
    caption: 'Công suất đặt lịch theo chi nhánh và khung giờ',
    headers: ['Chi nhánh', ...slots],
    rows: exportBranches.map((branch) => [
      branch.branchShortName,
      ...slots.map((slot) => {
        const cell = cellMap.get(`${branch.branchId}__${slot}`);
        return cell?.capacity ? `${cell.utilizationPct}% (${cell.bookings}/${cell.capacity})` : 'Chưa mở lịch';
      }),
    ]),
  };

  return (
    <ChartCard
      title="Công suất Khung giờ & Chi nhánh"
      icon={<CalendarClock className="h-4 w-4 text-amber-700" />}
      infoTooltip="Theo ngày phục vụ. Công suất bằng số lịch đã xác nhận hoặc đã tiếp nhận chia tổng chỗ mở. Không tính giữ chỗ tạm và lịch hủy."
      tableData={tableData}
    >
      {branches.length === 0 || slots.length === 0 || selectedBranchId === 'UNASSIGNED' ? (
        <EmptyState
          title="Chưa có dữ liệu khung giờ"
          description="Không có lịch hẹn trong phạm vi lọc hiện tại."
        />
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto pb-1">
            <div
              className="grid items-center gap-1.5 min-w-[500px]"
              style={{
                gridTemplateColumns: `minmax(108px, 130px) repeat(${slots.length}, minmax(52px, 1fr))`,
              }}
            >
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Chi nhánh
              </div>
              {slots.map((slot) => (
                <div
                  key={slot}
                  className="py-1 text-center text-[11px] font-semibold text-ink-muted tabular-nums"
                >
                  {slot}
                </div>
              ))}

              {branches.map((branch) => {
                const isBranchSelected = selectedBranchId === branch.branchId;
                const isBranchDimmed = selectedBranchId !== 'ALL' && !isBranchSelected;
                return (
                  <div key={branch.branchId} className="contents">
                    <button
                      type="button"
                      aria-pressed={isBranchSelected}
                      onClick={() =>
                        onSelectBranch(isBranchSelected ? 'ALL' : branch.branchId)
                      }
                      className={cn(
                        'truncate rounded-md px-2 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                        isBranchSelected
                          ? 'bg-primary text-white font-semibold'
                          : isBranchDimmed
                            ? 'text-ink-subtle opacity-45 hover:bg-surface-subtle hover:text-ink hover:opacity-85'
                            : 'text-ink-body hover:bg-surface-subtle hover:text-ink'
                      )}
                    >
                      {branch.branchShortName}
                    </button>

                    {slots.map((slot) => {
                      const cell = cellMap.get(`${branch.branchId}__${slot}`);
                      const pct = cell?.utilizationPct ?? 0;
                      const bookings = cell?.bookings ?? 0;
                      const capacity = cell?.capacity ?? 0;
                      if (!capacity) {
                        return <span key={slot} title="Chưa mở lịch" className="self-stretch grid place-items-center text-xs text-ink-muted">—</span>;
                      }
                      const revenue = cell?.revenue ?? 0;

                      return (
                        <Tooltip key={`${branch.branchId}_${slot}`}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              onClick={() =>
                                onSelectBranch(isBranchSelected ? 'ALL' : branch.branchId)
                              }
                              aria-label={`${branch.branchShortName} lúc ${slot}: ${pct}% (${bookings} trên ${capacity} chỗ)`}
                              className={cn(
                                'flex flex-col items-center justify-center rounded-md border py-2 text-xs tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                                getHeatStyle(pct),
                                isBranchDimmed && 'opacity-25 saturate-50 hover:opacity-75'
                              )}
                            >
                              <span>{pct}%</span>
                              {pct >= 80 && (
                                <span className="text-[9px] font-semibold uppercase tracking-tight">
                                  Cao điểm
                                </span>
                              )}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="font-semibold">
                              {branch.branchShortName} · {slot}
                            </p>
                            <p className="tabular-nums">
                              Công suất {pct}% ({bookings}/{capacity} chỗ)
                              {cell?.held ? ' · Đang giữ ' + cell.held + ' chỗ' : ''}
                            </p>
                            <p className="tabular-nums text-blue-300">
                              Doanh thu: {formatCurrency(revenue)}
                              {bookings > 0
                                ? ` (TB ${formatCurrency(Math.round(revenue / bookings))}/lịch)`
                                : ''}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-surface-border pt-2.5 text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-slate-200 bg-slate-50" />
              &lt; 25% Trống
            </span>
            <span className="inline-flex items-center gap-1.5 text-teal-800">
              <span className="h-2.5 w-2.5 rounded-sm border border-teal-200 bg-teal-50" />
              25–54% Ổn định
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <span className="h-2.5 w-2.5 rounded-sm border border-amber-200 bg-amber-50" />
              55–79% Đông khách
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
              <span className="h-2.5 w-2.5 rounded-sm border border-rose-300 bg-rose-50" />
              &ge; 80% Cao điểm
            </span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}
