'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import {
  ASSESS_COLORS,
  locatedParts,
  type Assessment,
  type AssessPart,
} from '@/shared/blocks/ease/assessment';
import { GarmentPhoto } from '@/shared/blocks/ease/garment-photo';
import { partsForPane } from '@/shared/blocks/ease/panes';
import type { Photos } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { abilityBarsFromParts, matchNeedKey } from './demo-match';
import { profileSummary, type DemoProfile } from './demo-profile';

function Pane({
  label,
  src,
  parts,
  selectedId,
}: {
  label: string;
  src: string | null;
  parts: AssessPart[];
  selectedId: string | null;
}) {
  if (!src) return null;
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium">{label}</figcaption>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <GarmentPhoto
          src={src}
          parts={parts}
          interactive={false}
          selectedId={selectedId}
        />
      </div>
    </figure>
  );
}

function PartCard({
  part,
  index,
  open,
  onSelect,
}: {
  part: AssessPart;
  index: number;
  open: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations('pages.demo');
  const display = part.display;
  return (
    <button
      type="button"
      className={cn(
        'w-full rounded-xl border p-4 text-left',
        open ? 'border-primary bg-secondary/40' : 'border-border bg-card'
      )}
      onClick={() => onSelect(part.id)}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="size-2.5 rounded-full"
          style={{ background: ASSESS_COLORS[part.assessment.status] }}
        />
        <p className="font-medium">
          {index + 1} {part.name}
        </p>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
          {t(`dimensions.${part.dimension}`)}
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
          {t(`statuses.${part.assessment.status}`)}
        </span>
      </div>
      <p className="mt-3 text-sm leading-relaxed">
        <span className="text-muted-foreground">{t('visibleLabel')}：</span>
        {display?.observation ?? part.observations[0] ?? '—'}
      </p>
      <p className="mt-2 text-sm leading-relaxed">
        <span className="text-muted-foreground">{t('judgmentLabel')}：</span>
        {display?.judgment ?? part.assessment.conclusion}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t('unknownLabel')}：{display?.unknown ?? part.follow_up}
      </p>
    </button>
  );
}

export function DemoReportView({
  photos,
  assessment,
  profile,
  selectedId,
  onSelect,
  onRetry,
  onEditMarks,
}: {
  photos: Photos;
  assessment: Assessment;
  profile: DemoProfile;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRetry: () => void;
  onEditMarks: () => void;
}) {
  const t = useTranslations('pages.demo');
  const locale = useLocale();
  const located = locatedParts(assessment);
  const bars = abilityBarsFromParts(located, profile);
  const needKey = matchNeedKey(profile);
  const selected =
    located.find((part) => part.id === selectedId) ?? located[0] ?? null;
  const selectedSource = selected?.source_id ?? 'front';
  const buyNotes = located
    .filter((part) => part.assessment.status !== 'favorable')
    .map((part) => part.follow_up);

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
      <h2 className="mt-6 font-serif text-2xl text-primary">
        {assessment.overall.verdict}
      </h2>
      <div className="mt-3 max-w-3xl space-y-3 text-[16px] leading-relaxed text-muted-foreground">
        <p>{assessment.overall.reason}</p>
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
            parts={partsForPane(assessment.parts, { view: 'front' })}
            selectedId={selectedSource === 'front' ? selectedId : null}
          />
          <Pane
            label={t('views.back')}
            src={photos.back}
            parts={partsForPane(assessment.parts, { view: 'back' })}
            selectedId={selectedSource === 'back' ? selectedId : null}
          />
        </div>
        <div>
          <p className="font-medium">{t('detected', { n: located.length })}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('calloutHint')}</p>
          <div className="mt-3 space-y-3">
            {located.map((part, index) => (
              <PartCard
                key={part.id}
                part={part}
                index={index}
                open={selected?.id === part.id}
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
          {located.map((part, index) => (
            <li key={part.id} className="flex gap-3 text-sm leading-relaxed">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                {index + 1}
              </span>
              <div>
                <p className="font-medium">
                  {part.name} · {t(`dimensions.${part.dimension}`)}
                </p>
                <p className="mt-1 text-muted-foreground">
                  {part.required_actions.join('；') || part.assessment.reason}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h3 className="font-serif text-xl text-primary">{t('comfortTitle')}</h3>
        <p className="mt-2 text-sm leading-relaxed">{assessment.comfort.conclusion}</p>
        {assessment.comfort.unknowns.length > 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('unknownLabel')}：{assessment.comfort.unknowns.join('、')}
          </p>
        ) : null}
      </section>

      {assessment.unresolved.length > 0 ? (
        <section className="mt-6 rounded-2xl border border-border bg-card p-5">
          <h3 className="font-serif text-xl text-primary">{t('unresolvedTitle')}</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
            {assessment.unresolved.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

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
            {buyNotes.map((note) => (
              <li key={note} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{note}</span>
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
