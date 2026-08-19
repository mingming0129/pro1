import { ReactNode } from 'react';

import { DemoShell } from '@/shared/blocks/demo/demo-shell';

export default function DemoLayout({ children }: { children: ReactNode }) {
  return <DemoShell>{children}</DemoShell>;
}
