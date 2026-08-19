'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ErrorBoundary } from '@/shared/blocks/common';
import { detectMarks } from '@/shared/blocks/ease/detect-client';
import { featuresForView, mergeReport, sanitizeMarks } from '@/shared/blocks/ease/rules';
import type {
  Feature,
  Mark,
  Photos,
  Report,
  View,
} from '@/shared/blocks/ease/types';

import { saveDemoHistory } from './demo-history';
import { DemoMark } from './demo-mark';
import {
  DEFAULT_DEMO_BACK,
  DEFAULT_DEMO_FRONT,
  WANG_PROFILE,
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
    marks: Mark[];
    report: Report;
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
  const [marks, setMarks] = useState<Mark[]>(initial?.marks ?? []);
  const [report, setReport] = useState<Report | null>(initial?.report ?? null);
  const [selected, setSelected] = useState<Feature | null>(
    initial?.report.findings[0]?.feature ?? null
  );
  const [selectedFeature, setSelectedFeature] = useState<Feature | null>(null);
  const [view, setView] = useState<View>('front');
  const [stepIndex, setStepIndex] = useState(0);
  const photosRef = useRef(photos);
  const timersRef = useRef<{ interval?: number; timeout?: number }>({});
  photosRef.current = photos;

  const labels = {
    后拉链: ease('features.后拉链'),
    前拉链: ease('features.前拉链'),
    小扣子: ease('features.小扣子'),
    套头: ease('features.套头'),
    袖口: ease('features.袖口'),
  } as Record<Feature, string>;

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

  const changeView = (next: View) => {
    setView(next);
    setSelectedFeature((current) =>
      current && featuresForView(next).includes(current) ? current : null
    );
  };

  const onSlot = (slot: 'front' | 'back', url: string) => {
    setPhotos((current) => {
      revokeIfBlob(current[slot]);
      return { ...current, [slot]: url };
    });
    setMarks((current) => current.filter((mark) => mark.view !== slot));
    setReport(null);
  };

  const loadFallback = async () => {
    const response = await fetch('/demo/session.json');
    const data = (await response.json()) as { marks: Mark[] };
    return sanitizeMarks(data.marks);
  };

  const startScan = async () => {
    if (!photos.front || !photos.back) {
      toast.info(t('needBoth'));
      return;
    }
    setScreen('scan');
    setStepIndex(0);
    setMarks([]);
    setView('front');
    const started = Date.now();
    const tick = window.setInterval(() => {
      setStepIndex((current) => Math.min(2, current + 1));
    }, 800);
    timersRef.current.interval = tick;

    let nextMarks: Mark[] = [];
    try {
      const fallback = await loadFallback();
      setMarks(fallback);
      nextMarks = await detectMarks(photos);
      if (nextMarks.length === 0) {
        nextMarks = fallback;
        toast.info(t('fallbackUsed'));
      }
    } catch {
      try {
        nextMarks = await loadFallback();
        setMarks(nextMarks);
        toast.info(t('fallbackUsed'));
      } catch {
        nextMarks = [];
      }
    }

    const wait = Math.max(0, 2800 - (Date.now() - started));
    timersRef.current.timeout = window.setTimeout(() => {
      window.clearInterval(tick);
      timersRef.current.interval = undefined;
      setStepIndex(3);
      setMarks(nextMarks);
      setScreen('mark');
    }, wait);
  };

  const openReport = () => {
    const nextReport = mergeReport(marks, photos);
    setReport(nextReport);
    setSelected(nextReport?.findings[0]?.feature ?? null);
    if (!nextReport) {
      toast.info(t('needMark'));
      return;
    }
    saveDemoHistory({
      at: new Date().toISOString(),
      photo: photos.front ?? DEFAULT_DEMO_FRONT,
      marks,
      photos,
      report: nextReport,
      profile,
    });
    setScreen('report');
  };

  if (screen === 'scan') {
    return (
      <DemoScan
        photos={photos}
        marks={marks}
        view={view}
        profile={profile}
        locale={locale}
        stepIndex={stepIndex}
        onView={changeView}
        onContinue={() => setScreen('mark')}
      />
    );
  }

  if (screen === 'mark') {
    return (
      <DemoMark
        photos={photos}
        marks={marks}
        view={view === 'side' ? 'front' : view}
        selectedFeature={selectedFeature}
        labels={labels}
        onView={changeView}
        onSelectFeature={setSelectedFeature}
        onMarks={setMarks}
        onContinue={openReport}
        onBack={() => {
          setScreen('setup');
          setStepIndex(0);
        }}
      />
    );
  }

  if (screen === 'report' && report) {
    return (
      <DemoReportView
        photos={photos}
        marks={marks}
        report={report}
        profile={profile}
        labels={labels}
        selected={selected}
        onSelect={setSelected}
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
