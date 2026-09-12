'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ErrorBoundary } from '@/shared/blocks/common';
import { Button } from '@/shared/components/ui/button';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/components/ui/toggle-group';

import {
  emptyAssessment,
  hasReportableParts,
  sanitizeAssessment,
  type AssessDimension,
  type Assessment,
} from './assessment';
import { detectAssessment } from './detect-client';
import { EaseCompare, EaseReport } from './ease-report';
import { GarmentPhoto } from './garment-photo';
import { addPartBox, removePart } from './part-input';
import {
  availablePanes,
  paneKey,
  paneSrc,
  parsePaneKey,
  partsForSessionPane,
} from './panes';
import { PhotoSlots } from './photo-slots';
import {
  type ActivePane,
  type Photos,
  type Session,
  type Source,
  type Step,
} from './types';

function revokeIfBlob(url: string | null | undefined) {
  if (url?.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}

function revokePhotos(photos: Photos) {
  revokeIfBlob(photos.front);
  revokeIfBlob(photos.back);
  photos.sides.forEach(revokeIfBlob);
}

function missingPhotoHint(
  photos: Photos,
  labels: { front: string; back: string; join: string }
) {
  const missing: string[] = [];
  if (!photos.front) missing.push(labels.front);
  if (!photos.back) missing.push(labels.back);
  return missing.join(labels.join);
}

function emptySession(): Session {
  return {
    photos: { front: null, back: null, sides: [] },
    source: null,
    assessment: emptyAssessment(),
  };
}

function dropSourceParts(assessment: Assessment, sourceId: string): Assessment {
  return {
    ...assessment,
    parts: assessment.parts.filter((part) => part.source_id !== sourceId),
  };
}

const DIMENSIONS: Array<Exclude<AssessDimension, 'comfort'>> = [
  'opening',
  'fastening',
  'space',
];

function EaseWizardFallback() {
  const t = useTranslations('pages.ease');
  return (
    <div className="space-y-4">
      <p className="text-[28px] leading-tight font-semibold">{t('crashTitle')}</p>
      <p className="text-[18px] leading-relaxed">{t('crashBody')}</p>
      <Button
        type="button"
        className="h-14 min-h-14 w-full text-[20px]"
        onClick={() => window.location.reload()}
      >
        {t('crashRetry')}
      </Button>
    </div>
  );
}

function EaseWizardInner() {
  const t = useTranslations('pages.ease');
  const [step, setStep] = useState<Step>(1);
  const [session, setSession] = useState<Session>(emptySession());
  const [activePane, setActivePane] = useState<ActivePane>({ view: 'front' });
  const [selectedDimension, setSelectedDimension] = useState<
    Exclude<AssessDimension, 'comfort'> | null
  >(null);
  const [detecting, setDetecting] = useState(false);
  const photosRef = useRef(session.photos);
  photosRef.current = session.photos;

  useEffect(() => {
    return () => {
      revokePhotos(photosRef.current);
    };
  }, []);

  const onFront = (url: string, source: Source) => {
    setSession((current) => {
      revokeIfBlob(current.photos.front);
      return {
        photos: { ...current.photos, front: url },
        source,
        assessment: dropSourceParts(current.assessment, 'front'),
      };
    });
  };

  const onBack = (url: string, source: Source) => {
    setSession((current) => {
      revokeIfBlob(current.photos.back);
      return {
        photos: { ...current.photos, back: url },
        source,
        assessment: dropSourceParts(current.assessment, 'back'),
      };
    });
  };

  const onAddSide = (url: string, source: Source) => {
    setSession((current) => {
      if (current.photos.sides.length >= 3) {
        revokeIfBlob(url);
        return current;
      }
      return {
        photos: {
          ...current.photos,
          sides: [...current.photos.sides, url],
        },
        source,
        assessment: current.assessment,
      };
    });
  };

  const onRemoveSide = (index: number) => {
    setSession((current) => {
      revokeIfBlob(current.photos.sides[index]);
      return {
        ...current,
        photos: {
          ...current.photos,
          sides: current.photos.sides.filter((_, i) => i !== index),
        },
        assessment: {
          ...current.assessment,
          parts: current.assessment.parts.filter(
            (part) => part.source_id !== `side-${index}`
          ),
        },
      };
    });
  };

  const goToReport = () => {
    const next = sanitizeAssessment(session.assessment, session.photos, session.assessment.profile);
    if (!hasReportableParts(next)) {
      toast.error(t('needMark'));
      return;
    }
    setSession((current) => ({ ...current, assessment: next }));
    setStep(3);
  };

  const goToMarkStep = async () => {
    setDetecting(true);
    try {
      const assessment = await detectAssessment(session.photos);
      setSession((current) => ({ ...current, assessment }));
      if (!hasReportableParts(assessment)) {
        toast.error(t('detectEmpty'));
      }
    } catch {
      toast.error(t('detectFailed'));
      setSession((current) => ({
        ...current,
        assessment: emptyAssessment(),
      }));
    } finally {
      setDetecting(false);
      setActivePane({ view: 'front' });
      setSelectedDimension(null);
      setStep(2);
    }
  };

  const startOver = () => {
    revokePhotos(session.photos);
    setSession(emptySession());
    setActivePane({ view: 'front' });
    setSelectedDimension(null);
    setDetecting(false);
    setStep(1);
  };

  const loadExample = async () => {
    try {
      const response = await fetch('/ease/demo-jacket/session.json');
      if (!response.ok) throw new Error('missing demo');
      const data = (await response.json()) as { photos: Photos };
      revokePhotos(session.photos);
      setSession({
        photos: data.photos,
        source: 'example',
        assessment: emptyAssessment(),
      });
      setSelectedDimension(null);
      setStep(1);
    } catch {
      toast.error(t('exampleFailed'));
    }
  };

  const onPaneChange = (value: string) => {
    const pane = parsePaneKey(value);
    if (!pane) return;
    setActivePane(pane);
  };

  const canCollectNext = Boolean(session.photos.front && session.photos.back);
  const collectHint = missingPhotoHint(session.photos, {
    front: t('needFront'),
    back: t('needBack'),
    join: t('needJoin'),
  });
  const panes = availablePanes(session.photos);
  const photoSrc = paneSrc(session.photos, activePane);
  const located = session.assessment.parts.filter((part) => part.bbox);

  if (detecting) {
    return (
      <div className="pb-8">
        <h1 className="text-[28px] leading-tight font-semibold">
          {t('detecting')}
        </h1>
      </div>
    );
  }

  if (step === 3 && hasReportableParts(session.assessment)) {
    return (
      <div className="pb-8">
        <EaseCompare
          photos={session.photos}
          parts={session.assessment.parts}
        />
        <div className="mt-6">
          <EaseReport assessment={session.assessment} />
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-8 h-14 min-h-14 w-full text-[20px]"
          onClick={() => setStep(2)}
        >
          {t('back')}
        </Button>
        <Button
          type="button"
          className="mt-3 h-14 min-h-14 w-full text-[20px]"
          onClick={startOver}
        >
          {t('again')}
        </Button>
      </div>
    );
  }

  if (step === 2 && photoSrc) {
    return (
      <div className="pb-8">
        <h1 className="text-[28px] leading-tight font-semibold">{t('markTitle')}</h1>
        <p className="mt-4 text-[18px] leading-relaxed">{t('markHint')}</p>
        <ToggleGroup
          type="single"
          value={paneKey(activePane)}
          onValueChange={(value) => {
            if (value) onPaneChange(value);
          }}
          className="mt-6 flex w-full flex-wrap gap-2"
        >
          {panes.map((pane) => (
            <ToggleGroupItem
              key={paneKey(pane)}
              value={paneKey(pane)}
              className="min-h-14 flex-1 rounded-md border text-[20px] data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {pane.view === 'side'
                ? t('slots.sideN', { n: pane.sideIndex + 1 })
                : t(`views.${pane.view}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="mt-4 overflow-hidden rounded-xl border border-border">
          <GarmentPhoto
            src={photoSrc}
            parts={partsForSessionPane(session, activePane)}
            interactive
            drawing={Boolean(selectedDimension)}
            onBlankBox={(bbox) => {
              if (!selectedDimension) {
                toast.error(t('needFeature'));
                return;
              }
              const sideIndex =
                activePane.view === 'side' ? activePane.sideIndex : undefined;
              setSession((current) => ({
                ...current,
                assessment: {
                  ...current.assessment,
                  parts: addPartBox(
                    current.assessment.parts,
                    selectedDimension,
                    activePane.view,
                    bbox,
                    sideIndex
                  ),
                },
              }));
            }}
            onPartTap={(id) => {
              setSession((current) => ({
                ...current,
                assessment: {
                  ...current.assessment,
                  parts: removePart(current.assessment.parts, id),
                },
              }));
            }}
          />
        </div>
        <ToggleGroup
          type="single"
          value={selectedDimension ?? ''}
          onValueChange={(value) => {
            setSelectedDimension(
              value ? (value as Exclude<AssessDimension, 'comfort'>) : null
            );
          }}
          className="mt-6 flex w-full flex-wrap gap-2"
        >
          {DIMENSIONS.map((dimension) => (
            <ToggleGroupItem
              key={dimension}
              value={dimension}
              className="min-h-14 flex-1 rounded-md border text-[20px] data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {t(`dimensions.${dimension}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="sticky bottom-0 -mx-4 mt-8 bg-background px-4 py-4">
          <Button
            type="button"
            className="h-14 min-h-14 w-full text-[20px]"
            disabled={located.length === 0}
            onClick={goToReport}
          >
            {t('seeReport')}
          </Button>
          {located.length === 0 ? (
            <p className="mt-3 text-center text-[18px] leading-relaxed">
              {t('needMark')}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="mt-3 h-14 min-h-14 w-full text-[20px]"
            onClick={() => setStep(1)}
          >
            {t('back')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <h1 className="text-[28px] leading-tight font-semibold">{t('title')}</h1>
      <p className="mt-4 text-[18px] leading-relaxed">{t('hint')}</p>
      <div className="mt-8">
        <PhotoSlots
          photos={session.photos}
          onFront={onFront}
          onBack={onBack}
          onAddSide={onAddSide}
          onRemoveSide={onRemoveSide}
          onUseExample={loadExample}
        />
      </div>
      <div className="sticky bottom-0 -mx-4 mt-8 bg-background px-4 py-4">
        <Button
          type="button"
          className="h-14 min-h-14 w-full text-[20px]"
          disabled={!canCollectNext || detecting}
          onClick={goToMarkStep}
        >
          {t('next')}
        </Button>
        {collectHint ? (
          <p className="mt-3 text-center text-[18px] leading-relaxed">
            {collectHint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function EaseWizard() {
  return (
    <ErrorBoundary fallback={<EaseWizardFallback />}>
      <EaseWizardInner />
    </ErrorBoundary>
  );
}
