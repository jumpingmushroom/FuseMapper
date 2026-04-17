import { useBreakpoint } from '@/hooks/useBreakpoint';
import { PhoneList } from '@/pages/PhoneList';
import type { ReactNode } from 'react';

interface Props { children: ReactNode; }

export function ResponsiveGate({ children }: Props) {
  const bp = useBreakpoint();
  if (bp === 'phone') return <PhoneList />;
  return <>{children}</>;
}
