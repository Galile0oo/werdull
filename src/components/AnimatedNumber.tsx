import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  from?: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  from,
  durationMs = 680,
  prefix = '',
  suffix = '',
  className = '',
}: AnimatedNumberProps) {
  const prevRef = useRef<number>(from !== undefined ? from : value);
  const [display, setDisplay] = useState<number>(
    from !== undefined ? from : value
  );

  useEffect(() => {
    const startVal = from !== undefined ? from : prevRef.current;
    const endVal = value;
    prevRef.current = endVal;

    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for crisp 60fps roll-up
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setDisplay(current);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, from, durationMs]);

  return (
    <span className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
