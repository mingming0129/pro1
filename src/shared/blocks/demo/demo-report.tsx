'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { GarmentPhoto } from '@/shared/blocks/ease/garment-photo';
import { marksForPane } from '@/shared/blocks/ease/panes';
import type { Feature, Mark, Photos, Report } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { abilityBars, matchNeedKey } from './demo-match';
import type { DemoProfile } from './demo-profile';

const OVERLAY = '#d99544';

function Pane({
  label,
  src,
  marks,
  active,
}: {
  label: string;
  src: string | null;
  marks: Mark[];
  active: boolean;
}) {
  if (!src) return null;
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium">{label}</figcaption>
      <div
        className={cn(
          'overflow-hidden rounded-2xl border bg-card',
          active ? 'border-primary' : 'border-border'
        )}
      >
        <GarmentPhoto
          src={src}
          marks={marks}
          interactive={false}
          overlayColor={OVERLAY}
        />
      </div>
    </figure>
  );
}

export function DemoReportView({
  photos,
  marks,
  report,
  profile,
  labels,
  selected,
  onSelect,
  onRetry,
  onEditMarks,
}: {
  photos: Photos;
  marks: Mark[];
  report: Report;
  profile: DemoProfile;
  labels: Record<Feature, string>;
  selected: Feature | null;
  onSelect: (feature: Feature) => void;
  onRetry: () => void;
  onEditMarks: () => void;
}) {
  const t = useTranslations('pages.demo');
  const ease = useTranslations('pages.ease');
  const bars = abilityBars(report.findings, profile);
  const needKey = matchNeedKey(profile);
  const summary =
    report.title === 'hard' ? t('summaryHard') : t('summaryMid');
  const selectedView =
    report.findings.find((item) => item.feature === selected)?.view ?? 'front';

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-primary">{t('reportTitle')}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('garmentLabel')} · {t('subjectLabel', { name: profile.name })}
          </p>
        </div>
        <span className="rounded-full bg-secondary px-3 py-1 text-sm">
          {t('aiTag')}
        </span>
      </div>
      <h2 className="mt-6 font-serif text-2xl text-primary">{summary}</h2>
      <p className="mt-2 max-w-3xl text-[16px] leading-relaxed text-muted-foreground">
        {t('summaryMatch', { need: t(needKey) })}
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="grid gap-4 sm:grid-cols-2">
          <Pane
            label={t('views.front')}
            src={photos.front}
            marks={marksForPane(marks, { view: 'front' })}
            active={selectedView === 'front'}
          />
          <Pane
            label={t('views.back')}
            src={photos.back}
            marks={marksForPane(marks, { view: 'back' })}
            active={selectedView === 'back'}
          />
        </div>
        <div>
          <p className="font-medium">
            {t('detected', { n: report.findings.length })}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{t('calloutHint')}</p>
          <div className="mt-3 space-y-3">
            {report.findings.map((finding, index) => {
              const open = selected === finding.feature || (!selected && index === 0);
              const size = finding.size ?? 'ok';
              return (
                <button
                  key={finding.feature}
                  type="button"
                  className={cn(
                    'w-full rounded-xl border p-4 text-left',
                    open ? 'border-primary bg-secondary/40' : 'border-border bg-card'
                  )}
                  onClick={() => onSelect(finding.feature)}
                >
                  <p className="font-medium">
                    {index + 1} {labels[finding.feature]} · {t(`views.${finding.view}`)}
                  </p>
                  <p className="mt-2 text-sm">
                    {t('actionsLabel')}：{t(`actions.${finding.feature}`)}
                  </p>
                  {open ? (
                    <>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {t('difficultyLabel')}：
                        {ease(`rules.${finding.feature}.why`)}
                      </p>
                      <p className="mt-1 text-sm">
                        {t('levelLabel')}：{ease(`difficulty.${finding.difficulty}`)}
                      </p>
                      <p className="mt-1 text-sm">
                        {t('sizeLabel')}：{ease(`size.${size}`)}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t('sizeAdjustLabel')}：
                        {ease(`sizeAdjust.${finding.feature}.${size}`)}
                      </p>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-medium">{t('abilityRef')}</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {(['fineMotor', 'shoulder', 'vision', 'sit'] as const).map((key) => (
              <li key={key}>
                <div className="flex justify-between">
                  <span>{t(`abilityBars.${key}`)}</span>
                  <span className="text-muted-foreground">
                    {bars[key] === 3
                      ? t('barHigh')
                      : bars[key] === 2
                        ? t('barMid')
                        : t('barLow')}
                  </span>
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {[1, 2, 3].map((level) => (
                    <span
                      key={level}
                      className={cn(
                        'h-2 rounded-sm',
                        level <= bars[key] ? 'bg-primary' : 'bg-muted'
                      )}
                    />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-medium">{t('buyTitle')}</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {report.findings.map((finding) => {
              const size = finding.size ?? 'ok';
              return (
              <li key={finding.feature} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  {ease(`sizeAdjust.${finding.feature}.${size}`)}
                </span>
              </li>
            );
            })}
          </ul>
        </section>
        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-medium">{t('limitsTitle')}</h3>
          <ul className="mt-4 list-disc space-y-2 pl-4 text-sm text-muted-foreground">
            {(t.raw('limits') as string[]).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="print:hidden mt-8 flex flex-wrap justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onRetry}>
          {t('retry')}
        </Button>
        <Button type="button" variant="outline" onClick={onEditMarks}>
          {t('adjustMarks')}
        </Button>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          {t('save')}
        </Button>
      </div>
    </div>
  );
}
