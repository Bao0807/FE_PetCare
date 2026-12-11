import { useEffect, useState } from 'react';

interface CountdownParts {
  hours: string;
  minutes: string;
  seconds: string;
  expired: boolean;
}

function calcParts(targetMs: number): CountdownParts {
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
  };
}

export function useCountdown(targetIso: string): CountdownParts {
  const targetMs = new Date(targetIso).getTime();
  const [parts, setParts] = useState<CountdownParts>(() => calcParts(targetMs));

  useEffect(() => {
    setParts(calcParts(targetMs));
    const interval = window.setInterval(() => {
      setParts(calcParts(targetMs));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [targetMs]);

  return parts;
}
