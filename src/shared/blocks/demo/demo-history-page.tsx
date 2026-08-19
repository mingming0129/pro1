'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

import { DemoFlow } from '@/shared/blocks/demo/demo-flow';
import { loadDemoHistory, type DemoHistoryItem } from '@/shared/blocks/demo/demo-history';

export function DemoHistoryPage() {
  const t = useTranslations('pages.demo');
  const [item, setItem] = useState<DemoHistoryItem | null | undefined>(undefined);

  useEffect(() => {
    setItem(loadDemoHistory());
  }, []);

  if (item === undefined) {
    return null;
  }

  if (!item) {
    return (
      <p className="text-muted-foreground">{t('historyEmpty')}</p>
    );
  }

  return (
    <DemoFlow
      initial={{
        photos: item.photos,
        photo: item.photo,
        marks: item.marks,
        report: item.report,
        profile: item.profile,
      }}
    />
  );
}
