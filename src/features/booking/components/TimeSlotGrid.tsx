import { Clock } from 'lucide-react';
import { Skeleton } from '@common/components';
import type { TimeSlot } from '@common/types';
import { cn } from '@common/utils';

interface TimeSlotGridProps {
  slots: TimeSlot[];
  loading: boolean;
  selectedSlotId?: string;
  onSelect: (slot: TimeSlot) => void;
}

export function TimeSlotGrid({ slots, loading, selectedSlotId, onSelect }: TimeSlotGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-16" />)}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      {slots.map((slot) => {
        const remaining = slot.capacity - slot.bookedCount;
        const isSelected = slot.slotId === selectedSlotId;
        return (
          <button
            key={slot.slotId}
            type="button"
            disabled={!slot.available}
            onClick={() => onSelect(slot)}
            className={cn(
              'min-w-0 flex flex-col items-start rounded-xl border p-3 text-left transition-colors duration-200',
              isSelected
                ? 'border-primary bg-primary text-white shadow-sm cursor-pointer'
                : slot.available
                  ? 'border-slate-200 bg-white hover:border-primary hover:bg-primary-soft cursor-pointer'
                  : 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
            )}
          >
            <span className={cn('inline-flex items-center gap-1.5 font-heading text-xs sm:text-sm font-extrabold', !slot.available && 'line-through')}>
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{slot.startTime} - {slot.endTime}</span>
            </span>
            <span
              className={cn(
                'mt-1 text-xs font-semibold',
                isSelected
                  ? 'text-teal-50'
                  : !slot.available
                    ? 'text-slate-600'
                    : remaining <= 1
                      ? 'text-cta'
                      : 'text-ink-muted'
              )}
            >
              {slot.available ? `Còn ${remaining}/${slot.capacity} chỗ` : 'Hết chỗ'}
            </span>
          </button>
        );
      })}
    </div>
  );
}
