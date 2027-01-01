'use client';

import { useMemo, useRef, type DragEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@common/utils';
import type { WidgetSpan } from '../utils/dashboardLayout';
import { WidgetCardContext } from './widgetContext';

interface DraggableWidgetCardProps {
  id: string;
  title: string;
  index: number;
  total: number;
  span: WidgetSpan;
  isCustomizing: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onDragStartWidget: (id: string) => void;
  onDragEnterWidget: (id: string) => void;
  onDragLeaveWidget: (id: string) => void;
  onDropOnWidget: (targetId: string) => void;
  onDragEndWidget: () => void;
  onNudgeWidget: (id: string, delta: -1 | 1) => void;
  onToggleSpanWidget: (id: string) => void;
  children: ReactNode;
}

export function DraggableWidgetCard({
  id,
  title,
  index,
  total,
  span,
  isCustomizing,
  isDragging,
  isDropTarget,
  onDragStartWidget,
  onDragEnterWidget,
  onDragLeaveWidget,
  onDropOnWidget,
  onDragEndWidget,
  onNudgeWidget,
  onToggleSpanWidget,
  children,
}: DraggableWidgetCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const startDrag = (e: DragEvent<HTMLElement>) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    if (cardRef.current) {
      e.dataTransfer.setDragImage(cardRef.current, 28, 28);
    }
    onDragStartWidget(id);
  };

  const contextValue = useMemo(
    () => ({
      cardRef,
      widgetTitle: title,
      isCustomizing,
      onHandleDragStart: startDrag,
      onHandleDragEnd: onDragEndWidget,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, isCustomizing, id]
  );

  const handleContainerDragStart = (e: DragEvent<HTMLDivElement>) => {
    if (!isCustomizing) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-widget-action="true"]')) {
      e.preventDefault();
      return;
    }
    startDrag(e);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    onDragEnterWidget(id);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      onDragLeaveWidget(id);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    onDropOnWidget(id);
  };

  return (
    <WidgetCardContext.Provider value={contextValue}>
      <div
        ref={cardRef}
        data-widget-id={id}
        draggable={isCustomizing}
        onDragStart={handleContainerDragStart}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onDragEnd={onDragEndWidget}
        className={cn(
          'relative flex h-full flex-col rounded-xl transition-all duration-150',
          span === 2 && 'xl:col-span-2',
          isCustomizing &&
          'cursor-grab active:cursor-grabbing border border-dashed border-primary/45 bg-white shadow-sm',
          isDragging && 'opacity-45 scale-[0.99]',
          isDropTarget &&
          'ring-2 ring-primary ring-offset-2 ring-offset-surface-subtle border-solid border-primary bg-primary/[0.02]'
        )}
      >
        {isCustomizing && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-surface-border bg-surface-subtle/85 px-3.5 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <GripVertical className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded bg-white px-1.5 font-mono text-[11px] font-semibold text-ink border border-surface-border tabular-nums">
                #{index + 1}
              </span>
              <span className="truncate font-semibold text-ink">{title}</span>
              <span className="hidden sm:inline text-[11px] text-ink-muted">· Kéo để di chuyển</span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                data-widget-action="true"
                onClick={() => onToggleSpanWidget(id)}
                title={span === 2 ? 'Thu gọn về 1 cột' : 'Mở rộng hết chiều ngang (2 cột)'}
                aria-label={`${span === 2 ? 'Thu gọn 1 cột' : 'Mở rộng 2 cột'} cho ${title}`}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                  span === 2
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-surface-border bg-white text-ink-body hover:bg-surface-subtle'
                )}
              >
                {span === 2 ? (
                  <>
                    <Minimize2 className="h-3 w-3" aria-hidden="true" />
                    <span>2 cột</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                    <span>1 cột</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-widget-action="true"
                disabled={index === 0}
                onClick={() => onNudgeWidget(id, -1)}
                title="Di chuyển lên vị trí trước"
                aria-label={`Di chuyển ${title} lên trước`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border bg-white text-ink-body transition-colors hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-widget-action="true"
                disabled={index >= total - 1}
                onClick={() => onNudgeWidget(id, 1)}
                title="Di chuyển xuống vị trí sau"
                aria-label={`Di chuyển ${title} xuống sau`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border bg-white text-ink-body transition-colors hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {isDropTarget && (
          <div className="pointer-events-none absolute left-1/2 -top-3 z-20 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-[11px] font-semibold text-white shadow-sm whitespace-nowrap">
            Thả vào vị trí #{index + 1}
          </div>
        )}

        <div className={cn('flex-1 flex flex-col min-h-0', isCustomizing && 'pointer-events-none select-none')}>
          {children}
        </div>
      </div>
    </WidgetCardContext.Provider>
  );
}
