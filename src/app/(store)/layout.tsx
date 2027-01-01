import type { ReactNode } from 'react';
import { StorefrontShell } from '../StorefrontShell';

export default function StoreLayout({ children }: { children: ReactNode }) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
