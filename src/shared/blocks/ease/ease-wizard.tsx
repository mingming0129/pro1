'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ErrorBoundary } from '@/shared/blocks/common';
import { Button } from '@/shared/components/ui/button';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/components/ui/toggle-group';

import { detectMarks } from './detect-client';
import { EaseCompare, EaseReport } from './ease-report';
import {
  EMPTY_EXTRAS,
  expandReport,
  type ReportExtras,
} from './expand-client';
import { GarmentPhoto } from './garment-photo';
import {
  availablePanes,
  marksForSessionPane,
  paneKey,
  paneSrc,
  parsePaneKey,
} from './panes';
import { PhotoSlots } from './photo-slots';
import {
  featuresForView,
  getRule,
  mergeReport,
} from './rules';
import { defaultRing, shapeKind, zipperLine } from './shapes';
import {
  EMPTY_SESSION,
  type ActivePane,
  type Feature,
  type Mark,
  type Photos,
  type Session,
  type SideIndex,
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
    marks: [],
  };
}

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
  const locale = useLocale();
  const [step, setStep] = useState<Step>(1);
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [activePane, setActivePane] = useState<ActivePane>({ view: 'front' });
  const [selectedFeature, setSelectedFeature] = useState<Feature | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [extras, setExtras] = useState<ReportExtras>(EMPTY_EXTRAS);
  const expandId = useRef(0);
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
        marks: current.marks.filter((mark) => mark.view !== 'front'),
      };
    });
  };

  const onBack = (url: string, source: Source) => {
    setSession((current) => {
      revokeIfBlob(current.photos.back);
      return {
        photos: { ...current.photos, back: url },
        source,
        marks: current.marks.filter((mark) => mark.view !== 'back'),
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
        marks: current.marks,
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
        marks: current.marks
          .filter(
            (mark) => !(mark.view === 'side' && mark.sideIndex === index)
          )
          .map((mark) => {
            if (mark.view !== 'side' || mark.sideIndex === undefined) {
              return mark;
            }
            if (mark.sideIndex > index) {
              return {
                ...mark,
                sideIndex: (mark.sideIndex - 1) as SideIndex,
              };
            }
            return mark;
          }),
      };
    });
  };

  const requestExpand = async (marks: Mark[], photos: Photos) => {
    const reportNow = mergeReport(marks, photos);
    if (!reportNow) {
      setExtras(EMPTY_EXTRAS);
      return;
    }
    const id = ++expandId.current;
    setExtras(EMPTY_EXTRAS);
    try {
      const next = await expandReport({
        locale,
        title: reportNow.title,
        findings: reportNow.findings.map((finding) => ({
          ...finding,
          why: t(`rules.${finding.feature}.why`),
          tailor: t(`rules.${finding.feature}.tailor`),
          after: t(`rules.${finding.feature}.after`),
        })),
        marks,
      });
      if (id !== expandId.current) return;
      setExtras(next);
    } catch {
      if (id !== expandId.current) return;
      setExtras(EMPTY_EXTRAS);
    }
  };

  const goToReport = () => {
    setStep(3);
    void requestExpand(session.marks, session.photos);
  };

  const goToMarkStep = async () => {
    setDetecting(true);
    try {
      const marks = await detectMarks(session.photos);
      setSession((current) => ({ ...current, marks }));
      if (marks.length === 0) {
        toast.error(t('detectEmpty'));
      }
    } catch {
      toast.error(t('detectFailed'));
      setSession((current) => ({ ...current, marks: [] }));
    } finally {
      setDetecting(false);
      setActivePane({ view: 'front' });
      setSelectedFeature(null);
      setStep(2);
    }
  };

  const startOver = () => {
    expandId.current += 1;
    revokePhotos(session.photos);
    setSession(emptySession());
    setActivePane({ view: 'front' });
    setSelectedFeature(null);
    setDetecting(false);
    setExtras(EMPTY_EXTRAS);
    setStep(1);
  };

  const loadExample = async () => {
    try {
      const response = await fetch('/ease/demo-jacket/session.json');
      if (!response.ok) throw new Error('missing demo');
      const data = (await response.json()) as {
        photos: Photos;
        marks: Mark[];
      };
      revokePhotos(session.photos);
      setSession({
        photos: data.photos,
        source: 'example',
        marks: data.marks,
      });
      setSelectedFeature(null);
      setStep(3);
      void requestExpand(data.marks, data.photos);
    } catch {
      toast.error(t('exampleFailed'));
    }
  };

  const onPaneChange = (value: string) => {
    const pane = parsePaneKey(value);
    if (!pane) return;
    setActivePane(pane);
    const allowed = featuresForView(pane.view);
    setSelectedFeature((current) =>
      current && allowed.includes(current) ? current : null
    );
  };

  const onBlankTap = (x: number, y: number) => {
    if (!selectedFeature) {
      toast.error(t('needFeature'));
      return;
    }
    const rule = getRule(selectedFeature);
    if (!rule?.allowedViews.includes(activePane.view)) {
      toast.error(t(`wrongView.${selectedFeature}`));
      return;
    }
    const kind = shapeKind(selectedFeature);
    const sideIndex =
      activePane.view === 'side' ? activePane.sideIndex : undefined;
    if (kind === 'line') {
      const existing = session.marks.find(
        (mark) => mark.feature === selectedFeature
      );
      if (!existing || existing.points.length >= 2) {
        toast.info(t('zipperNext'));
      }
    }
    setSession((current) => {
      const others = current.marks.filter(
        (mark) => mark.feature !== selectedFeature
      );
      const existing = current.marks.find(
        (mark) => mark.feature === selectedFeature
      );
      if (kind === 'dots') {
        return {
          ...current,
          marks: [
            ...others,
            {
              feature: selectedFeature,
              view: activePane.view,
              sideIndex,
              points: [...(existing?.points ?? []), { x, y }],
            },
          ],
        };
      }
      if (kind === 'ring') {
        return {
          ...current,
          marks: [
            ...others,
            {
              feature: selectedFeature,
              view: activePane.view,
              sideIndex,
              points: defaultRing(x, y),
            },
          ],
        };
      }
      if (!existing || existing.points.length >= 2) {
        return {
          ...current,
          marks: [
            ...others,
            {
              feature: selectedFeature,
              view: activePane.view,
              sideIndex,
              points: [{ x, y }],
            },
          ],
        };
      }
      return {
        ...current,
        marks: [
          ...others,
          {
            feature: selectedFeature,
            view: activePane.view,
            sideIndex,
            points: zipperLine(existing.points[0], { x, y }),
          },
        ],
      };
    });
  };

  const onShapeTap = (feature: Feature, pointIndex: number) => {
    setSession((current) => ({
      ...current,
      marks: current.marks.flatMap((mark) => {
        if (mark.feature !== feature) return [mark];
        if (shapeKind(feature) !== 'dots') return [];
        const points = mark.points.filter((_, index) => index !== pointIndex);
        if (points.length === 0) return [];
        return [{ ...mark, points }];
      }),
    }));
  };

  const canCollectNext = Boolean(session.photos.front && session.photos.back);
  const collectHint = missingPhotoHint(session.photos, {
    front: t('needFront'),
    back: t('needBack'),
    join: t('needJoin'),
  });
  const panes = availablePanes(session.photos);
  const photoSrc = paneSrc(session.photos, activePane);
  const allowedFeatures = featuresForView(activePane.view);
  const report = mergeReport(session.marks, session.photos);

  if (detecting) {
    return (
      <div className="pb-8">
        <h1 className="text-[28px] leading-tight font-semibold">
          {t('detecting')}
        </h1>
      </div>
    );
  }

  if (step === 3 && report) {
    return (
      <div className="pb-8">
        <EaseCompare photos={session.photos} marks={session.marks} />
        <div className="mt-6">
          <EaseReport report={report} extras={extras} />
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-8 h-14 min-h-14 w-full text-[20px]"
            onClick={() => {
              expandId.current += 1;
              setExtras(EMPTY_EXTRAS);
              setStep(2);
            }}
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
        <p className="mt-4 text-[18px] leading-relaxed">
          {t('markHint')}
        </p>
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
            marks={marksForSessionPane(session, activePane)}
            interactive
            onBlankTap={onBlankTap}
            onShapeTap={onShapeTap}
          />
        </div>
        <ToggleGroup
          type="single"
          value={selectedFeature ?? ''}
          onValueChange={(value) => {
            setSelectedFeature(value ? (value as Feature) : null);
          }}
          className="mt-6 flex w-full flex-wrap gap-2"
        >
          {allowedFeatures.map((feature) => (
            <ToggleGroupItem
              key={feature}
              value={feature}
              className="min-h-14 flex-1 rounded-md border text-[20px] data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {t(`features.${feature}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="sticky bottom-0 -mx-4 mt-8 bg-background px-4 py-4">
          <Button
            type="button"
            className="h-14 min-h-14 w-full text-[20px]"
            disabled={session.marks.length === 0}
            onClick={goToReport}
          >
            {t('seeReport')}
          </Button>
          {session.marks.length === 0 ? (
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
      <h1 className="text-[28px] leading-tight font-semibold">
        {t('title')}
      </h1>
      <p className="mt-4 text-[18px] leading-relaxed">
        {t('hint')}
      </p>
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
