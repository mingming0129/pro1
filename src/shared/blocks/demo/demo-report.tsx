'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { GarmentPhoto } from '@/shared/blocks/ease/garment-photo';
import { marksForPane } from '@/shared/blocks/ease/panes';
import type { Feature, Finding, Mark, Photos, Report } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import {
  dressOrder,
  joinLabels,
  priorityOrder,
  wearerLimitedFor,
} from './demo-detail';
import { abilityBars, matchNeedKey } from './demo-match';
import { profileSummary, type DemoProfile } from './demo-profile';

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

function FindingCard({
  finding,
  index,
  open,
  labels,
  profile,
  onSelect,
}: {
  finding: Finding;
  index: number;
  open: boolean;
  labels: Record<Feature, string>;
  profile: DemoProfile;
  onSelect: (feature: Feature) => void;
}) {
  const t = useTranslations('pages.demo');
  const ease = useTranslations('pages.ease');
  const size = finding.size ?? 'ok';
  const hit = wearerLimitedFor(finding.feature, profile);

  return (
    <button
      type="button"
      className={cn(
        'w-full rounded-xl border p-4 text-left',
        open ? 'border-primary bg-secondary/40' : 'border-border bg-card'
      )}
      onClick={() => onSelect(finding.feature)}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">
          {index + 1} {labels[finding.feature]}
        </p>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
          {t(`views.${finding.view}`)}
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
          {ease(`difficulty.${finding.difficulty}`)}
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
          {ease(`size.${size}`)}
        </span>
      </div>
      <p className="mt-2 text-sm">
        {t('actionsLabel')}：{t(`actions.${finding.feature}`)}
      </p>
      {finding.feature === '小扣子' && finding.count > 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          {t('countButtons', { n: finding.count })}
        </p>
      ) : null}
      {finding.feature === '袖口' && finding.count > 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          {t('countCuffs', { n: finding.count })}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed">{t(`how.${finding.feature}`)}</p>
      <p className="mt-2 text-sm leading-relaxed">
        <span className="text-muted-foreground">{t('wearerLabel')}：</span>
        {hit ? t(`wearerHit.${finding.feature}`) : t(`wearerOk.${finding.feature}`)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hit ? t('hitYes') : t('hitNo')}</p>
      <p className="mt-3 text-sm">
        {t('sizeAdjustLabel')}：{ease(`sizeAdjust.${finding.feature}.${size}`)}
      </p>
      <p className="mt-2 text-sm leading-relaxed">
        {t('afterChangeLabel')}：{t(`afterChange.${finding.feature}`)}
      </p>
    </button>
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
  const locale = useLocale();
  const bars = abilityBars(report.findings, profile);
  const needKey = matchNeedKey(profile);
  const summary =
    report.title === 'hard' ? t('summaryHard') : t('summaryMid');
  const selectedView =
    report.findings.find((item) => item.feature === selected)?.view ?? 'front';
  const process = dressOrder(report.findings);
  const tasks = priorityOrder(report.findings);
  const found = joinLabels(
    report.findings.map((item) => labels[item.feature]),
    locale
  );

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
      <div className="mt-3 max-w-3xl space-y-3 text-[16px] leading-relaxed text-muted-foreground">
        <p>
          {t(report.title === 'hard' ? 'summaryHardBody' : 'summaryMidBody', {
            name: profile.name,
          })}
        </p>
        <p>{t('foundList', { items: found })}</p>
        <p>
          {t('wearerIntro', {
            name: profile.name,
            age: profile.age,
            abilities: profileSummary(profile, locale),
          })}
        </p>
        <p>{t('summaryMatch', { need: t(needKey) })}</p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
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
            {report.findings.map((finding, index) => (
              <FindingCard
                key={finding.feature}
                finding={finding}
                index={index}
                open={selected === finding.feature || (!selected && index === 0)}
                labels={labels}
                profile={profile}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      </div>

      <section className="mt-10 rounded-2xl border border-border bg-card p-5">
        <h3 className="font-serif text-xl text-primary">{t('processTitle')}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{t('processLead')}</p>
        <ol className="mt-4 space-y-3">
          {process.map((finding, index) => (
            <li key={finding.feature} className="flex gap-3 text-sm leading-relaxed">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                {index + 1}
              </span>
              <div>
                <p className="font-medium">
                  {labels[finding.feature]} · {t(`views.${finding.view}`)}
                </p>
                <p className="mt-1 text-muted-foreground">
                  {t(`actions.${finding.feature}`)}。{t(`how.${finding.feature}`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h3 className="font-serif text-xl text-primary">{t('priorityTitle')}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{t('priorityLead')}</p>
        <ol className="mt-4 space-y-4">
          {tasks.map((finding, index) => {
            const size = finding.size ?? 'ok';
            return (
              <li key={finding.feature} className="text-sm leading-relaxed">
                <p className="font-medium">
                  {t('taskN', { n: index + 1 })} · {labels[finding.feature]} ·{' '}
                  {ease(`difficulty.${finding.difficulty}`)} · {ease(`size.${size}`)}
                </p>
                <p className="mt-1">{ease(`sizeAdjust.${finding.feature}.${size}`)}</p>
                <p className="mt-1 text-muted-foreground">
                  {t(`buyLong.${finding.feature}`)}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-medium">{t('abilityRef')}</h3>
          <ul className="mt-4 space-y-4 text-sm">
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
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {t(`barWhy.${key}`)}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-medium">{t('buyTitle')}</h3>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed">
            {tasks.map((finding) => (
              <li key={finding.feature} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{t(`buyLong.${finding.feature}`)}</span>
              </li>
            ))}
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
