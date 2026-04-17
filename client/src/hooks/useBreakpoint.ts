import { useEffect, useState } from 'react';

export type Breakpoint = 'desktop' | 'tablet' | 'phone';

function compute(width: number): Breakpoint {
  if (width >= 1024) return 'desktop';
  if (width >= 600) return 'tablet';
  return 'phone';
}

export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(() =>
    typeof window === 'undefined' ? 'desktop' : compute(window.innerWidth),
  );
  useEffect(() => {
    const handler = () => setBp(compute(window.innerWidth));
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return bp;
}
