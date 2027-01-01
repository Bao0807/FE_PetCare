import { Clock } from 'lucide-react';
import { useCountdown } from '@common/hooks';

export function CountdownTimer({ targetIso, label = 'Kết thúc sau' }: { targetIso: string; label?: string }) {
  const { hours, minutes, seconds, expired, mounted } = useCountdown(targetIso);

  if (expired) {
    return <span className="text-xs font-semibold text-ink-muted">Đã kết thúc</span>;
  }

  const numericHours = mounted ? Number(hours) : 0;
  const days = mounted ? Math.floor(numericHours / 24) : 0;
  const hour = mounted ? String(numericHours % 24).padStart(2, '0') : '--';
  if (!label) {
    return (
      <time dateTime={targetIso} className="inline-flex items-center gap-1 whitespace-nowrap font-semibold tabular-nums text-red-700">
        <Clock className="size-3.5 shrink-0" aria-hidden="true" />
        {days > 0 && days + ' ngày '}{hour}:{minutes}:{seconds}
      </time>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1 text-xs sm:text-sm font-medium text-ink-muted">
      <Clock className="w-4 h-4 text-ink" aria-hidden="true" />
      <span>{label}{days > 0 && " " + days + " ngày"}</span>
      <div className="inline-flex items-center gap-1 font-mono font-semibold">
        <span className="rounded-md bg-ink px-2 py-0.5 text-white">{hour}</span>
        <span className="text-zinc-400">:</span>
        <span className="rounded-md bg-ink px-2 py-0.5 text-white">{minutes}</span>
        <span className="text-zinc-400">:</span>
        <span className="rounded-md bg-red-600 px-2 py-0.5 text-white">{seconds}</span>
      </div>
    </div>
  );
}
