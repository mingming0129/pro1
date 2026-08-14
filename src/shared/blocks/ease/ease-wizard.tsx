'use client';

import { useEffect, useRef, useState } from 'react';

import { ErrorBoundary } from '@/shared/blocks/common';
import { Button } from '@/shared/components/ui/button';

import { PhotoSlots } from './photo-slots';
import {
  EMPTY_SESSION,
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

function missingPhotoHint(photos: Photos) {
  const missing: string[] = [];
  if (!photos.front) missing.push('还要拍正面');
  if (!photos.back) missing.push('还要拍背面');
  return missing.join('，');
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
                sideIndex: (mark.sideIndex - 1) as 0 | 1 | 2,
              };
            }
            return mark;
          }),
      };
    });
  };

  const canNext = Boolean(session.photos.front && session.photos.back);
  const hint = missingPhotoHint(session.photos);

  if (step !== 1) {
    return (
      <div>
        <h1 className="text-[28px] leading-tight font-semibold">收图完成</h1>
        <p className="mt-4 text-[18px] leading-relaxed">
          下一步将在图上点出拉链或扣子。现在先确认正反面都在。
        </p>
        <div className="mt-6 space-y-4">
          {session.photos.front ? (
            <div>
              <p className="text-[18px]">正面</p>
              <img
                src={session.photos.front}
                alt=""
                className="mt-2 w-full rounded-xl border border-border object-contain"
                style={{ maxHeight: 220 }}
              />
            </div>
          ) : null}
          {session.photos.back ? (
            <div>
              <p className="text-[18px]">背面</p>
              <img
                src={session.photos.back}
                alt=""
                className="mt-2 w-full rounded-xl border border-border object-contain"
                style={{ maxHeight: 220 }}
              />
            </div>
          ) : null}
          {session.photos.sides.map((src, index) => (
            <div key={`${src}-${index}`}>
              <p className="text-[18px]">侧面{index + 1}</p>
              <img
                src={src}
                alt=""
                className="mt-2 w-full rounded-xl border border-border object-contain"
                style={{ maxHeight: 220 }}
              />
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-8 h-14 min-h-14 w-full text-[20px]"
          onClick={() => setStep(1)}
        >
          上一步
        </Button>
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
          disabled={!canNext}
          onClick={() => setStep(2)}
        >
          下一步
        </Button>
        {hint ? (
          <p className="mt-3 text-center text-[18px] leading-relaxed">{hint}</p>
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
