import { Clock } from 'lucide-react';
import { useCountdown } from '@common/hooks';

export function CountdownTimer({ targetIso, label = 'Kết thúc sau' }: { targetIso: string; label?: string }) {
  const { hours, minutes, seconds, expired } = useCountdown(targetIso);

  if (expired) {
    return <span className="text-xs font-semibold text-ink-muted">Đã kết thúc</span>;
  }

  return (
    <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-ink-muted">
      <Clock className="w-4 h-4 text-ink" aria-hidden="true" />
      <span>{label}:</span>
      <div className="inline-flex items-center gap-1 font-mono font-semibold">
        <span className="rounded-md bg-ink px-2 py-0.5 text-white">{hours}</span>
        <span className="text-zinc-400">:</span>
        <span className="rounded-md bg-ink px-2 py-0.5 text-white">{minutes}</span>
        <span className="text-zinc-400">:</span>
        <span className="rounded-md bg-primary px-2 py-0.5 text-white">{seconds}</span>
      </div>
    </div>
  );
}
