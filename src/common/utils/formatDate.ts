export function formatDateVi(isoOrDate: string): string {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrDate.trim());
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeVi(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(): string {
  return toLocalIsoDate(new Date());
}

export function getNextDays(count = 7): Array<{ iso: string; dayLabel: string; dateLabel: string }> {
  const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const result: Array<{ iso: string; dayLabel: string; dateLabel: string }> = [];
  const base = new Date();

  for (let i = 0; i < count; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = toLocalIsoDate(d);
    result.push({
      iso,
      dayLabel: i === 0 ? 'Hôm nay' : days[d.getDay()],
      dateLabel: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
    });
  }
  return result;
}

export function isOvernightService(durationMinutes?: number, category?: string): boolean {
  return category === 'HOTEL' || (typeof durationMinutes === 'number' && durationMinutes >= 1440);
}

export function formatServiceDuration(
  durationMinutes: number,
  category?: string,
  compact = false
): string {
  if (isOvernightService(durationMinutes, category)) {
    const days = Math.max(1, Math.round(durationMinutes / 1440));
    if (compact) {
      return days === 1 ? '24 giờ / đêm' : `${days} ngày`;
    }
    return days === 1 ? '24 giờ / đêm (1 ngày)' : `${days * 24} giờ (${days} ngày)`;
  }
  return `${durationMinutes} phút`;
}

export function parseBranchClosingTime(openHours?: string): { minutes: number; label: string } {
  if (openHours) {
    const match = /-\s*(\d{1,2}):(\d{2})/.exec(openHours);
    if (match) {
      const hh = Number(match[1]);
      const mm = Number(match[2]);
      if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && hh <= 24 && mm >= 0 && mm < 60) {
        return {
          minutes: hh * 60 + mm,
          label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
        };
      }
    }
  }
  return { minutes: 21 * 60, label: '21:00' };
}

export function addMinutesToTime(hhmm: string, durationMinutes: number): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const total = Number(match[1]) * 60 + Number(match[2]) + durationMinutes;
  if (!Number.isFinite(total) || total < 0 || total >= 24 * 60) {
    return null;
  }
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function slotFitsBeforeClosing(
  startTime: string,
  durationMinutes?: number,
  category?: string,
  openHours?: string
): boolean {
  if (!durationMinutes || isOvernightService(durationMinutes, category)) {
    return true;
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(startTime.trim());
  if (!match) return true;
  const startMinutes = Number(match[1]) * 60 + Number(match[2]);
  const { minutes: closingMinutes } = parseBranchClosingTime(openHours);
  return startMinutes + durationMinutes <= closingMinutes;
}

/**
 * Computes a deterministic Flash Sale campaign deadline anchored to fixed 6-hour
 * Vietnam time windows (00:00, 06:00, 12:00, 18:00, 24:00 UTC+7) so reloading the
 * page keeps counting down smoothly instead of resetting to 05:59:59.
 */
export function getNextFlashSaleDeadlineIso(nowMs: number = Date.now()): string {
  const ICT_OFFSET_MS = 7 * 3600 * 1000;
  const WINDOW_MS = 6 * 3600 * 1000;
  const ictNow = nowMs + ICT_OFFSET_MS;
  const nextBoundaryIct = (Math.floor(ictNow / WINDOW_MS) + 1) * WINDOW_MS;
  return new Date(nextBoundaryIct - ICT_OFFSET_MS).toISOString();
}
