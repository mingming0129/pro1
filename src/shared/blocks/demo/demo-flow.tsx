'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ErrorBoundary } from '@/shared/blocks/common';
import {
  emptyAssessment,
  hasReportableParts,
  sanitizeAssessment,
  type Assessment,
} from '@/shared/blocks/ease/assessment';
import { detectAssessment } from '@/shared/blocks/ease/detect-client';
import type { Photos, View } from '@/shared/blocks/ease/types';

import { saveDemoHistory } from './demo-history';
import { DemoMark } from './demo-mark';
import {
  DEFAULT_DEMO_BACK,
  DEFAULT_DEMO_FRONT,
  WANG_PROFILE,
  profileSummary,
  type AbilityKey,
  type AbilityLevel,
  type DemoProfile,
} from './demo-profile';
import { DemoReportView } from './demo-report';
import { DemoScan } from './demo-scan';
import { DemoSetup } from './demo-setup';

type Screen = 'setup' | 'scan' | 'mark' | 'report';

const EMPTY_PHOTOS: Photos = {
  front: null,
  back: null,
  sides: [],
};

function defaultPhotos(): Photos {
  return {
    ...EMPTY_PHOTOS,
    front: DEFAULT_DEMO_FRONT,
    back: DEFAULT_DEMO_BACK,
  };
}

function revokeIfBlob(url: string | null | undefined) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

function revokePhotos(photos: Photos) {
  revokeIfBlob(photos.front);
  revokeIfBlob(photos.back);
  photos.sides.forEach(revokeIfBlob);
}

type DemoFlowProps = {
  initial?: {
    photos?: Photos;
    photo?: string;
    assessment: Assessment;
    profile: DemoProfile;
  };
};

export function DemoFlow(props: DemoFlowProps) {
  return (
    <ErrorBoundary>
      <DemoFlowInner {...props} />
    </ErrorBoundary>
  );
}

function DemoFlowInner({ initial }: DemoFlowProps) {
  const t = useTranslations('pages.demo');
  const ease = useTranslations('pages.ease');
  const locale = useLocale();
  const [screen, setScreen] = useState<Screen>(initial ? 'report' : 'setup');
  const [photos, setPhotos] = useState<Photos>(
    initial?.photos ??
      (initial?.photo
        ? { ...EMPTY_PHOTOS, front: initial.photo, back: DEFAULT_DEMO_BACK }
        : defaultPhotos())
  );
  const [profile, setProfile] = useState<DemoProfile>(
    initial?.profile ?? WANG_PROFILE
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [assessment, setAssessment] = useState<Assessment>(
    initial?.assessment ?? emptyAssessment()
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initial?.assessment.parts.find((part) => part.bbox)?.id ?? null
  );
  const [selectedDimension, setSelectedDimension] = useState<
    'opening' | 'fastening' | 'space' | null
  >(null);
  const [view, setView] = useState<View>('front');
  const [stepIndex, setStepIndex] = useState(0);
  const photosRef = useRef(photos);
  const timersRef = useRef<{ interval?: number; timeout?: number }>({});
  photosRef.current = photos;

  useEffect(() => {
    return () => {
      if (timersRef.current.interval) {
        window.clearInterval(timersRef.current.interval);
      }
      if (timersRef.current.timeout) {
        window.clearTimeout(timersRef.current.timeout);
      }
      revokePhotos(photosRef.current);
    };
  }, []);

  const onSlot = (slot: 'front' | 'back', url: string) => {
    setPhotos((current) => {
      revokeIfBlob(current[slot]);
      return { ...current, [slot]: url };
    });
    setAssessment((current) => ({
      ...current,
      parts: current.parts.filter((part) => part.source_id !== slot),
    }));
  };

  const startScan = async () => {
    if (!photos.front || !photos.back) {
      toast.info(t('needBoth'));
      return;
    }
    setScreen('scan');
    setStepIndex(0);
    setAssessment(emptyAssessment());
    setView('front');
    const started = Date.now();
    const tick = window.setInterval(() => {
      setStepIndex((current) => Math.min(2, current + 1));
    }, 800);
    timersRef.current.interval = tick;

    let next = emptyAssessment({
      origin: 'demo',
      summary: profileSummary(profile, locale),
    });
    try {
      next = await detectAssessment(photos, {
        origin: 'demo',
        summary: profileSummary(profile, locale),
      });
      if (!hasReportableParts(next)) {
        toast.error(ease('detectEmpty'));
      }
    } catch {
      next = emptyAssessment({
        origin: 'demo',
        summary: profileSummary(profile, locale),
      });
      toast.error(ease('detectFailed'));
    }

    const wait = Math.max(0, 1600 - (Date.now() - started));
    timersRef.current.timeout = window.setTimeout(() => {
      window.clearInterval(tick);
      timersRef.current.interval = undefined;
      setStepIndex(3);
      setAssessment(next);
      setSelectedId(next.parts.find((part) => part.bbox)?.id ?? null);
      setScreen('mark');
    }, wait);
  };

  const openReport = () => {
    const next = sanitizeAssessment(assessment, photos, {
      origin: 'demo',
      summary: profileSummary(profile, locale),
    });
    if (!hasReportableParts(next)) {
      toast.info(t('needMark'));
      return;
    }
    setAssessment(next);
    setSelectedId(next.parts.find((part) => part.bbox)?.id ?? null);
    saveDemoHistory({
      at: new Date().toISOString(),
      photo: photos.front ?? DEFAULT_DEMO_FRONT,
      photos,
      assessment: next,
      profile,
    });
    setScreen('report');
  };

  if (screen === 'scan') {
    return (
      <DemoScan
        photos={photos}
        parts={assessment.parts}
        view={view}
        profile={profile}
        locale={locale}
        stepIndex={stepIndex}
        onView={setView}
        onContinue={() => setScreen('mark')}
      />
    );
  }

  if (screen === 'mark') {
    return (
      <DemoMark
        photos={photos}
        parts={assessment.parts}
        view={view === 'side' ? 'front' : view}
        selectedDimension={selectedDimension}
        onView={setView}
        onSelectDimension={setSelectedDimension}
        onParts={(parts) =>
          setAssessment((current) => ({ ...current, parts }))
        }
        onContinue={openReport}
        onBack={() => {
          setScreen('setup');
          setStepIndex(0);
        }}
      />
    );
  }

  if (screen === 'report') {
    return (
      <DemoReportView
        photos={photos}
        assessment={assessment}
        profile={profile}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onRetry={() => {
          setScreen('setup');
          setStepIndex(0);
        }}
        onEditMarks={() => setScreen('mark')}
      />
    );
  }

  return (
    <DemoSetup
      photos={photos}
      profile={profile}
      customOpen={customOpen}
      onFront={(url) => onSlot('front', url)}
      onBack={(url) => onSlot('back', url)}
      onToggleCustom={() => setCustomOpen((open) => !open)}
      onAbility={(key: AbilityKey, level: AbilityLevel) => {
        setProfile((current) => ({ ...current, [key]: level }));
      }}
      onStart={() => {
        void startScan();
      }}
    />
  );
}
