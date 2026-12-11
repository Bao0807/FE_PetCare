import { Clock } from 'lucide-react';
import { useCountdown } from '@common/hooks';

export function CountdownTimer({ targetIso, label = 'Kết thúc sau' }: { targetIso: string; label?: string }) {
  const { hours, minutes, seconds, expired } = useCountdown(targetIso);

  if (expired) {
    return <span className="text-xs font-bold text-ink-muted">Đã kết thúc</span>;
  }

  return (
    <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-ink">
      <Clock className="w-4 h-4 text-cta" aria-hidden="true" />
      <span>{label}:</span>
      <div className="inline-flex items-center gap-1 font-mono">
        <span className="rounded-md bg-ink px-2 py-0.5 text-white">{hours}</span>
        <span>:</span>
        <span className="rounded-md bg-ink px-2 py-0.5 text-white">{minutes}</span>
        <span>:</span>
        <span className="rounded-md bg-cta px-2 py-0.5 text-white">{seconds}</span>
      </div>
    </div>
  );
}
