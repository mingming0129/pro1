'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import type { AssessDimension, AssessPart } from '@/shared/blocks/ease/assessment';
import { GarmentPhoto } from '@/shared/blocks/ease/garment-photo';
import { addPartBox, removePart } from '@/shared/blocks/ease/part-input';
import { partsForPane } from '@/shared/blocks/ease/panes';
import type { Photos, View } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

const DIMENSIONS: Array<Exclude<AssessDimension, 'comfort'>> = [
  'opening',
  'fastening',
  'space',
];

export function DemoMark({
  photos,
  parts,
  view,
  selectedDimension,
  onView,
  onSelectDimension,
  onParts,
  onContinue,
  onBack,
}: {
  photos: Photos;
  parts: AssessPart[];
  view: View;
  selectedDimension: Exclude<AssessDimension, 'comfort'> | null;
  onView: (view: View) => void;
  onSelectDimension: (dimension: Exclude<AssessDimension, 'comfort'> | null) => void;
  onParts: (parts: AssessPart[]) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const t = useTranslations('pages.demo');
  const src = view === 'back' ? photos.back : photos.front;
  const paneParts = partsForPane(parts, { view: view === 'back' ? 'back' : 'front' });
  const located = parts.filter((part) => part.bbox);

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
            parts={paneParts}
            interactive
            drawing={Boolean(selectedDimension)}
            onBlankBox={(bbox) => {
              if (!selectedDimension) {
                toast.error(t('needFeature'));
                return;
              }
              onParts(addPartBox(parts, selectedDimension, view, bbox));
            }}
            onPartTap={(id) => onParts(removePart(parts, id))}
          />
        ) : null}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {DIMENSIONS.map((dimension) => (
          <button
            key={dimension}
            type="button"
            className={cn(
              'rounded-full px-4 py-2 text-sm',
              selectedDimension === dimension
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card'
            )}
            onClick={() =>
              onSelectDimension(
                selectedDimension === dimension ? null : dimension
              )
            }
          >
            {t(`dimensions.${dimension}`)}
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
          disabled={located.length === 0}
          onClick={onContinue}
        >
          {t('viewReport')}
        </Button>
      </div>
    </div>
  );
}
