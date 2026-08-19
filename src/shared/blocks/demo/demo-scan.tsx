'use client';

import { useTranslations } from 'next-intl';
import { Check, Focus, List, FileText } from 'lucide-react';

import { GarmentPhoto } from '@/shared/blocks/ease/garment-photo';
import { marksForPane } from '@/shared/blocks/ease/panes';
import type { Mark, Photos, View } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { profileSummary, type DemoProfile } from './demo-profile';

const STEP_IDS = ['parts', 'actions', 'match', 'report'] as const;
const STEP_ICONS = [Check, Focus, List, FileText];
const OVERLAY = '#d99544';

export function DemoScan({
  photos,
  marks,
  view,
  profile,
  locale,
  stepIndex,
  onView,
  onContinue,
}: {
  photos: Photos;
  marks: Mark[];
  view: View;
  profile: DemoProfile;
  locale: string;
  stepIndex: number;
  onView: (view: View) => void;
  onContinue: () => void;
}) {
  const t = useTranslations('pages.demo');
  const src = view === 'back' ? photos.back : photos.front;
  const paneMarks = marksForPane(marks, { view: view === 'back' ? 'back' : 'front' });

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="rounded-2xl bg-[#161d1a] p-4">
        <div className="mb-3 flex gap-2">
          {(['front', 'back'] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={cn(
                'rounded-full px-3 py-1 text-xs',
                view === item ? 'bg-[#d99544] text-[#161d1a]' : 'bg-white/10 text-[#f6f3ee]/80'
              )}
              onClick={() => onView(item)}
            >
              {t(`views.${item}`)}
            </button>
          ))}
        </div>
        {src ? (
          <GarmentPhoto
            src={src}
            marks={paneMarks}
            interactive={false}
            overlayColor={OVERLAY}
          />
        ) : null}
        <p className="mt-4 text-center text-sm text-[#f6f3ee]/80">
          {t('scanning')}
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-medium">{t('analyzing')}</h2>
        <ol className="mt-6 space-y-4">
          {STEP_IDS.map((id, index) => {
            const Icon = STEP_ICONS[index];
            const state =
              index < stepIndex ? 'done' : index === stepIndex ? 'active' : 'todo';
            return (
              <li key={id} className="flex gap-3">
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full border',
                    state === 'done' && 'border-primary bg-primary text-primary-foreground',
                    state === 'active' && 'border-primary bg-primary text-primary-foreground',
                    state === 'todo' && 'border-border text-muted-foreground'
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div>
                  <p className="font-medium">{t(`steps.${id}`)}</p>
                  <p className="text-sm text-muted-foreground">
                    {t(`stepStatus.${state}`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-6 rounded-xl bg-muted px-4 py-3 text-sm">
          <p className="text-muted-foreground">{t('currentSubject')}</p>
          <p className="mt-1">{profileSummary(profile, locale)}</p>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{t('aiNote')}</p>
        <Button
          type="button"
          className="mt-6 h-12 w-full rounded-xl"
          disabled={stepIndex < 3}
          onClick={onContinue}
        >
          {t('adjustMarks')}
        </Button>
        <p className="mt-3 text-center text-sm text-muted-foreground">{t('eta')}</p>
      </div>
    </div>
  );
}
