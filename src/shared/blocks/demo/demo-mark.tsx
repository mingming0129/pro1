'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { GarmentPhoto } from '@/shared/blocks/ease/garment-photo';
import { applyFeatureTap, removeMarkPoint } from '@/shared/blocks/ease/mark-input';
import { marksForPane } from '@/shared/blocks/ease/panes';
import { featuresForView } from '@/shared/blocks/ease/rules';
import type { Feature, Mark, Photos, View } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

const OVERLAY = '#d99544';

export function DemoMark({
  photos,
  marks,
  view,
  selectedFeature,
  labels,
  onView,
  onSelectFeature,
  onMarks,
  onContinue,
  onBack,
}: {
  photos: Photos;
  marks: Mark[];
  view: View;
  selectedFeature: Feature | null;
  labels: Record<Feature, string>;
  onView: (view: View) => void;
  onSelectFeature: (feature: Feature | null) => void;
  onMarks: (updater: (current: Mark[]) => Mark[]) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const t = useTranslations('pages.demo');
  const ease = useTranslations('pages.ease');
  const src = view === 'back' ? photos.back : photos.front;
  const paneMarks = marksForPane(marks, { view: view === 'back' ? 'back' : 'front' });
  const allowed = featuresForView(view);

  const onBlankTap = (x: number, y: number) => {
    if (!selectedFeature) {
      toast.error(t('needFeature'));
      return;
    }
    onMarks((current) => {
      const result = applyFeatureTap(current, selectedFeature, view, { x, y });
      if (result.error === 'wrongView') {
        toast.error(ease(`wrongView.${selectedFeature}`));
        return current;
      }
      if (result.zipperStarted) {
        toast.info(t('zipperNext'));
      }
      return result.marks;
    });
  };

  return (
    <div>
      <h1 className="font-serif text-3xl text-primary">{t('markTitle')}</h1>
      <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
        {t('markHint')}
      </p>
      <div className="mt-6 flex gap-2">
        {(['front', 'back'] as const).map((item) => (
          <button
            key={item}
            type="button"
            className={cn(
              'rounded-full px-4 py-2 text-sm',
              view === item
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card'
            )}
            onClick={() => onView(item)}
          >
            {t(`views.${item}`)}
          </button>
        ))}
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">
        {src ? (
          <GarmentPhoto
            src={src}
            marks={paneMarks}
            interactive
            overlayColor={OVERLAY}
            onBlankTap={onBlankTap}
            onShapeTap={(feature, pointIndex) => {
              onMarks((current) => removeMarkPoint(current, feature, pointIndex));
            }}
          />
        ) : null}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {allowed.map((feature) => (
          <button
            key={feature}
            type="button"
            className={cn(
              'rounded-full px-4 py-2 text-sm',
              selectedFeature === feature
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card'
            )}
            onClick={() =>
              onSelectFeature(selectedFeature === feature ? null : feature)
            }
          >
            {labels[feature]}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{t('markTools')}</p>
      <div className="mt-8 flex flex-wrap justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onBack}>
          {t('retry')}
        </Button>
        <Button
          type="button"
          className="rounded-xl"
          disabled={marks.length === 0}
          onClick={onContinue}
        >
          {t('viewReport')}
        </Button>
      </div>
    </div>
  );
}
