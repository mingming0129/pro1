import { ReactNode } from 'react';

import { EaseShell } from '@/shared/blocks/ease/ease-shell';

export default function EaseLayout({ children }: { children: ReactNode }) {
  return <EaseShell>{children}</EaseShell>;
}
