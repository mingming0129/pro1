'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { ErrorBoundary } from '@/shared/blocks/common';
import { Button } from '@/shared/components/ui/button';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/components/ui/toggle-group';

import { EaseReport } from './ease-report';
import { GarmentPhoto } from './garment-photo';
import { PhotoSlots } from './photo-slots';
import {
  featuresForView,
  getRule,
  mergeReport,
  VIEW_LABEL,
  WRONG_VIEW_HINT,
} from './rules';
import {
  EMPTY_SESSION,
  type ActivePane,
  type Feature,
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

function missingPhotoHint(photos: Photos) {
  const missing: string[] = [];
  if (!photos.front) missing.push('还要拍正面');
  if (!photos.back) missing.push('还要拍背面');
  return missing.join('，');
}

function availablePanes(photos: Photos): ActivePane[] {
  const panes: ActivePane[] = [];
  if (photos.front) panes.push({ view: 'front' });
  if (photos.back) panes.push({ view: 'back' });
  photos.sides.forEach((_, index) => {
    panes.push({ view: 'side', sideIndex: index as SideIndex });
  });
  return panes;
}

function paneKey(pane: ActivePane) {
  return pane.view === 'side' ? `side-${pane.sideIndex}` : pane.view;
}

function paneLabel(pane: ActivePane) {
  if (pane.view === 'side') return `侧面${pane.sideIndex + 1}`;
  return VIEW_LABEL[pane.view];
}

function paneSrc(photos: Photos, pane: ActivePane) {
  if (pane.view === 'front') return photos.front;
  if (pane.view === 'back') return photos.back;
  return photos.sides[pane.sideIndex] ?? null;
}

function marksForPane(session: Session, pane: ActivePane) {
  if (pane.view !== 'side') {
    return session.marks.filter((mark) => mark.view === pane.view);
  }
  return session.marks.filter(
    (mark) => mark.view === 'side' && mark.sideIndex === pane.sideIndex
  );
}

function parsePaneKey(value: string): ActivePane | null {
  if (value === 'front' || value === 'back') return { view: value };
  if (value.startsWith('side-')) {
    const index = Number(value.slice(5));
    if (index === 0 || index === 1 || index === 2) {
      return { view: 'side', sideIndex: index };
    }
  }
  return null;
}

function EaseWizardFallback() {
  return (
    <div className="space-y-4">
      <p className="text-[28px] leading-tight font-semibold">出了点问题</p>
      <p className="text-[18px] leading-relaxed">请再试一次</p>
      <Button
        type="button"
        className="h-14 min-h-14 w-full text-[20px]"
        onClick={() => window.location.reload()}
      >
        重新开始
      </Button>
    </div>
  );
}

function EaseWizardInner() {
  const [step, setStep] = useState<Step>(1);
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [activePane, setActivePane] = useState<ActivePane>({ view: 'front' });
  const [selectedFeature, setSelectedFeature] = useState<Feature | null>(null);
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

  const goToMarkStep = () => {
    setActivePane({ view: 'front' });
    setSelectedFeature(null);
    setStep(2);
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
      toast.error('先点下面的按钮');
      return;
    }
    const rule = getRule(selectedFeature);
    if (!rule?.allowedViews.includes(activePane.view)) {
      toast.error(WRONG_VIEW_HINT[selectedFeature]);
      return;
    }
    setSession((current) => ({
      ...current,
      marks: [
        ...current.marks.filter((mark) => mark.feature !== selectedFeature),
        {
          feature: selectedFeature,
          view: activePane.view,
          sideIndex:
            activePane.view === 'side' ? activePane.sideIndex : undefined,
          x,
          y,
        },
      ],
    }));
  };

  const onBlobTap = (feature: Feature) => {
    setSession((current) => ({
      ...current,
      marks: current.marks.filter((mark) => mark.feature !== feature),
    }));
  };

  const canCollectNext = Boolean(session.photos.front && session.photos.back);
  const collectHint = missingPhotoHint(session.photos);
  const panes = availablePanes(session.photos);
  const photoSrc = paneSrc(session.photos, activePane);
  const allowedFeatures = featuresForView(activePane.view);
  const report = mergeReport(session.marks, session.photos);

  if (step === 3 && report) {
    return (
      <div className="pb-8">
        <EaseReport report={report} />
        <Button
          type="button"
          variant="outline"
          className="mt-8 h-14 min-h-14 w-full text-[20px]"
          onClick={() => setStep(2)}
        >
          上一步
        </Button>
      </div>
    );
  }

  if (step === 2 && photoSrc) {
    return (
      <div className="pb-8">
        <h1 className="text-[28px] leading-tight font-semibold">点出难穿的地方</h1>
        <p className="mt-4 text-[18px] leading-relaxed">
          先选下面的按钮，再点照片。后拉链点背面。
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
              {paneLabel(pane)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="mt-4 overflow-hidden rounded-xl border border-border">
          <GarmentPhoto
            src={photoSrc}
            marks={marksForPane(session, activePane)}
            interactive
            onBlankTap={onBlankTap}
            onBlobTap={onBlobTap}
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
              {feature}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="sticky bottom-0 -mx-4 mt-8 bg-background px-4 py-4">
          <Button
            type="button"
            className="h-14 min-h-14 w-full text-[20px]"
            disabled={session.marks.length === 0}
            onClick={() => setStep(3)}
          >
            看报告
          </Button>
          {session.marks.length === 0 ? (
            <p className="mt-3 text-center text-[18px] leading-relaxed">
              先点出拉链或扣子
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="mt-3 h-14 min-h-14 w-full text-[20px]"
            onClick={() => setStep(1)}
          >
            上一步
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <h1 className="text-[28px] leading-tight font-semibold">
        这件衣服好不好穿？
      </h1>
      <p className="mt-4 text-[18px] leading-relaxed">
        正面、背面都要拍。侧面可以不拍。衣服铺平，拉链或扣子对着镜头。
      </p>
      <div className="mt-8">
        <PhotoSlots
          photos={session.photos}
          onFront={onFront}
          onBack={onBack}
          onAddSide={onAddSide}
          onRemoveSide={onRemoveSide}
        />
      </div>
      <div className="sticky bottom-0 -mx-4 mt-8 bg-background px-4 py-4">
        <Button
          type="button"
          className="h-14 min-h-14 w-full text-[20px]"
          disabled={!canCollectNext}
          onClick={goToMarkStep}
        >
          下一步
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
