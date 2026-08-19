'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/shared/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';

import { GarmentPhoto } from './garment-photo';
import { marksForPane } from './panes';
import { BLOB_HEX } from './rules';
import type { ReportExtras } from './expand-client';
import type { Feature, Mark, Photos, Report, View } from './types';

function CompareFrame({
  label,
  src,
  marks,
}: {
  label: string;
  src: string;
  marks: Mark[];
}) {
  return (
    <figure>
      <figcaption className="mb-2 text-[18px] leading-relaxed">{label}</figcaption>
      <div className="overflow-hidden rounded-xl border border-border">
        <GarmentPhoto src={src} marks={marks} interactive={false} />
      </div>
    </figure>
  );
}

export function EaseCompare({
  photos,
  marks,
}: {
  photos: Photos;
  marks: Mark[];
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
            marks={marksForPane(marks, { view: 'front' })}
          />
        ) : null}
        {photos.back ? (
          <CompareFrame
            label={t('views.back')}
            src={photos.back}
            marks={marksForPane(marks, { view: 'back' })}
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
              marks={marksForPane(marks, {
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

export function EaseReport({
  report,
  extras,
}: {
  report: Report;
  extras?: ReportExtras;
}) {
  const t = useTranslations('pages.ease');
  const viewName = (view: View) => t(`views.${view}`);
  const extraFor = (feature: Feature) => extras?.byFeature[feature];

  return (
    <Card className="gap-4 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-[28px] leading-tight">
          {t(`titles.${report.title}`)}
        </CardTitle>
        <p className="text-[18px] leading-relaxed">
          {t('seen', {
            views: report.viewsUsed
              .map((view) => viewName(view))
              .join(t('viewJoin')),
          })}
        </p>
        {extras?.overall ? (
          <p className="text-[18px] leading-relaxed">{extras.overall}</p>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-6 px-4 text-[18px] leading-relaxed">
        <p>{t('alterHeading')}</p>
        {report.findings.map((finding) => {
          const color = finding.difficulty === '难' ? 'red' : 'yellow';
          const extra = extraFor(finding.feature);
          const size = finding.size ?? 'ok';
          return (
            <div key={finding.feature} className="space-y-1">
              <Badge
                className="border-transparent px-3 py-1 text-[18px]"
                style={{
                  backgroundColor: BLOB_HEX[color],
                  color: color === 'red' ? '#ffffff' : '#111111',
                }}
              >
                {t(`features.${finding.feature}`)} ·{' '}
                {t(`difficulty.${finding.difficulty}`)}
                {finding.feature === '小扣子' && finding.count > 0
                  ? ` · ${t('buttonCount', { n: finding.count })}`
                  : null}
              </Badge>
              <p>{t('onView', { view: viewName(finding.view) })}</p>
              <p>
                {t('whyLabel', { text: t(`rules.${finding.feature}.why`) })}
              </p>
              <p>{t(`rules.${finding.feature}.detail`)}</p>
              <p>
                {t('sizeLabel', { size: t(`size.${size}`) })}
              </p>
              <p>
                {t('sizeAdjustLabel', {
                  text: t(`sizeAdjust.${finding.feature}.${size}`),
                })}
              </p>
              <p>
                {t('tailorLabel', {
                  text: t(`rules.${finding.feature}.tailor`),
                })}
              </p>
              <p>
                {t('afterLabel', { text: t(`rules.${finding.feature}.after`) })}
              </p>
              {extra ? <p>{extra}</p> : null}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
