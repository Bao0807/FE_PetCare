'use client';

import { useState, type ReactNode } from 'react';
import { BarChart2, GripVertical, HelpCircle, Table2 } from 'lucide-react';
import { cn } from '@common/utils';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '../components/ui';
import { useWidgetCardContext } from './widgetContext';

export interface ChartTableData {
  caption: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export type ChartViewMode = 'chart' | 'table';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  infoTooltip?: string;
  controls?: ReactNode;
  tableData?: ChartTableData;
  viewMode?: ChartViewMode;
  onViewModeChange?: (view: ChartViewMode) => void;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  icon,
  infoTooltip,
  controls,
  tableData,
  viewMode: controlledViewMode,
  onViewModeChange,
  footer,
  className,
  children,
}: ChartCardProps) {
  const [localViewMode, setLocalViewMode] = useState<ChartViewMode>('chart');
  const viewMode = controlledViewMode ?? localViewMode;
  const setViewMode = onViewModeChange ?? setLocalViewMode;
  const widgetCtx = useWidgetCardContext();
  const showInlineHandle = Boolean(widgetCtx && !widgetCtx.isCustomizing);

  return (
    <section
      aria-label={title}
      className={cn(
        'flex flex-col bg-white p-5',
        widgetCtx && 'h-full flex-1',
        widgetCtx?.isCustomizing
          ? 'rounded-none border-0'
          : 'rounded-xl border border-surface-border',
        className
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {showInlineHandle && widgetCtx && (
              <button
                type="button"
                draggable
                onDragStart={widgetCtx.onHandleDragStart}
                onDragEnd={widgetCtx.onHandleDragEnd}
                title="Kéo để di chuyển vị trí biểu đồ"
                aria-label={`Kéo để di chuyển ${title}`}
                className="-ml-1.5 inline-flex h-6 w-5 shrink-0 items-center justify-center rounded text-ink-subtle/70 transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
            <h2 className="font-serif text-base sm:text-lg font-semibold text-ink">{title}</h2>
            {infoTooltip && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Giải thích: ${title}`}
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{infoTooltip}</TooltipContent>
              </Tooltip>
            )}
          </div>
          {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {controls}
          {tableData && tableData.rows.length > 0 && (
            <div
              role="group"
              aria-label={`Chế độ hiển thị ${title}`}
              className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'chart'}
                onClick={() => setViewMode('chart')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                  viewMode === 'chart'
                    ? 'bg-white text-ink shadow-sm font-semibold'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Biểu đồ</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                  viewMode === 'table'
                    ? 'bg-white text-ink shadow-sm font-semibold'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bảng</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {viewMode === 'table' && tableData ? (
        <div className="flex-1 overflow-x-auto rounded-lg border border-surface-border">
          <Table>
            <TableCaption>{tableData.caption}</TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {tableData.headers.map((header, i) => (
                  <TableHead key={header} className={cn(i > 0 && 'text-right')}>
                    {header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.rows.map((row, rowIdx) => (
                <TableRow key={rowIdx}>
                  {row.map((cell, cellIdx) => (
                    <TableCell
                      key={cellIdx}
                      className={cn(
                        'py-2.5 text-xs sm:text-sm',
                        cellIdx === 0 ? 'font-medium text-ink' : 'text-right tabular-nums'
                      )}
                    >
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="flex-1">{children}</div>
      )}
      {footer}
    </section>
  );
}
