'use client';

import { useTranslations } from 'next-intl';

import {
  ASSESS_COLORS,
  locatedParts,
  type Assessment,
  type AssessPart,
} from './assessment';
import { GarmentPhoto } from './garment-photo';
import { partsForPane } from './panes';
import type { Photos } from './types';
import { Badge } from '@/shared/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';

function CompareFrame({
  label,
  src,
  parts,
}: {
  label: string;
  src: string;
  parts: AssessPart[];
}) {
  return (
    <figure>
      <figcaption className="mb-2 text-[18px] leading-relaxed">{label}</figcaption>
      <div className="overflow-hidden rounded-xl border border-border">
        <GarmentPhoto src={src} parts={parts} interactive={false} />
      </div>
    </figure>
  );
}

export function EaseCompare({
  photos,
  parts,
}: {
  photos: Photos;
  parts: AssessPart[];
}) {
  const t = useTranslations('pages.ease');
  const sideLabel = (index: number) => t('slots.sideN', { n: index + 1 });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {photos.front ? (
          <CompareFrame
            label={t('views.front')}
            src={photos.front}
            parts={partsForPane(parts, { view: 'front' })}
          />
        ) : null}
        {photos.back ? (
          <CompareFrame
            label={t('views.back')}
            src={photos.back}
            parts={partsForPane(parts, { view: 'back' })}
          />
        ) : null}
      </div>
      {photos.sides.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {photos.sides.map((src, index) => (
            <CompareFrame
              key={`${src}-${index}`}
              label={sideLabel(index)}
              src={src}
              parts={partsForPane(parts, {
                view: 'side',
                sideIndex: index as 0 | 1 | 2,
              })}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function EaseReport({ assessment }: { assessment: Assessment }) {
  const t = useTranslations('pages.ease');
  const located = locatedParts(assessment);

  return (
    <Card className="gap-4 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-[28px] leading-tight">
          {assessment.overall.verdict}
        </CardTitle>
        <p className="text-[18px] leading-relaxed">{assessment.overall.reason}</p>
      </CardHeader>
      <CardContent className="space-y-6 px-4 text-[18px] leading-relaxed">
        {located.map((part) => (
          <div key={part.id} className="space-y-1">
            <Badge
              className="border-transparent px-3 py-1 text-[18px] text-white"
              style={{ backgroundColor: ASSESS_COLORS[part.assessment.status] }}
            >
              {part.name} · {t(`statuses.${part.assessment.status}`)}
            </Badge>
            <p>{part.display?.observation ?? part.observations[0]}</p>
            <p>{part.assessment.conclusion}。{part.assessment.reason}</p>
            {part.required_actions.length > 0 ? (
              <p>{part.required_actions.join('；')}</p>
            ) : null}
            <p>{part.follow_up}</p>
          </div>
        ))}
        <p>{assessment.comfort.conclusion}</p>
        {assessment.unresolved.length > 0 ? (
          <p>{assessment.unresolved.join('；')}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
