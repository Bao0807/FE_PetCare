'use client';

import { useEffect, useState } from 'react';

interface CountdownParts {
  hours: string;
  minutes: string;
  seconds: string;
  expired: boolean;
  mounted: boolean;
}

const INITIAL_PARTS: CountdownParts = {
  hours: '--',
  minutes: '--',
  seconds: '--',
  expired: false,
  mounted: false,
};

function calcParts(targetMs: number): CountdownParts {
  if (!Number.isFinite(targetMs)) {
    return { hours: '00', minutes: '00', seconds: '00', expired: true, mounted: true };
  }
  const diff = Math.max(0, targetMs - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  return {
    hours: String(h).padStart(2, '0'),
    minutes: String(m).padStart(2, '0'),
    seconds: String(s).padStart(2, '0'),
    expired: diff <= 0,
    mounted: true,
  };
}

export function useCountdown(targetIso: string): CountdownParts {
  const targetMs = new Date(targetIso).getTime();
  const [parts, setParts] = useState<CountdownParts>(INITIAL_PARTS);

  useEffect(() => {
    const initial = calcParts(targetMs);
    setParts(initial);
    if (initial.expired) return;

    const interval = window.setInterval(() => {
      const next = calcParts(targetMs);
      setParts(next);
      if (next.expired) {
        window.clearInterval(interval);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [targetMs]);

  return parts;
}
