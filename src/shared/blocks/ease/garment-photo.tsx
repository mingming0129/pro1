'use client';

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

import type { AssessDimension, AssessPart, BBox } from './assessment';
import { parseBBox, pointInBBox } from './assessment';
import { DraftBox, GarmentOverlay } from './garment-overlay';

type GarmentPhotoProps = {
  src: string;
  parts: AssessPart[];
  interactive: boolean;
  selectedId?: string | null;
  drawing?: boolean;
  onBlankBox?: (bbox: BBox) => void;
  onPartTap?: (id: string) => void;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function GarmentPhoto({
  src,
  parts,
  interactive,
  selectedId,
  drawing,
  onBlankBox,
  onPartTap,
}: GarmentPhotoProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const skipClick = useRef(false);
  const [draft, setDraft] = useState<{
    start: { x: number; y: number };
    current: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const measure = () => {
      const rect = img.getBoundingClientRect();
      setBox({ w: rect.width, h: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(img);
    img.addEventListener('load', measure);
    return () => {
      observer.disconnect();
      img.removeEventListener('load', measure);
    };
  }, [src]);

  const localPoint = (event: MouseEvent | PointerEvent) => {
    const img = imgRef.current;
    if (!img) return null;
    const rect = img.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  };

  const hitPart = (x: number, y: number) => {
    for (let index = parts.length - 1; index >= 0; index -= 1) {
      const part = parts[index];
      if (part.bbox && pointInBBox(x, y, part.bbox)) return part;
    }
    return null;
  };

  const onPointerDown = (event: PointerEvent<HTMLImageElement>) => {
    if (!interactive || !drawing) return;
    const point = localPoint(event);
    if (!point) return;
    if (hitPart(point.x, point.y)) return;
    setDraft({ start: point, current: point });
  };

  const onPointerMove = (event: PointerEvent<HTMLImageElement>) => {
    if (!draft) return;
    const point = localPoint(event);
    if (!point) return;
    setDraft({ ...draft, current: point });
  };

  const finishDraft = () => {
    if (!draft) return;
    const bbox = parseBBox([
      Math.min(draft.start.x, draft.current.x),
      Math.min(draft.start.y, draft.current.y),
      Math.max(draft.start.x, draft.current.x),
      Math.max(draft.start.y, draft.current.y),
    ]);
    setDraft(null);
    if (bbox) {
      skipClick.current = true;
      onBlankBox?.(bbox);
    }
  };

  const onClick = (event: MouseEvent<HTMLImageElement>) => {
    if (!interactive) return;
    if (skipClick.current) {
      skipClick.current = false;
      return;
    }
    const point = localPoint(event);
    if (!point) return;
    const hit = hitPart(point.x, point.y);
    if (hit) {
      onPartTap?.(hit.id);
    }
  };

  return (
    <div className="relative w-full">
      <img
        ref={imgRef}
        src={src}
        alt=""
        className="h-auto w-full"
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDraft}
        onPointerLeave={finishDraft}
      />
      {box.w > 0 && box.h > 0 ? (
        <GarmentOverlay
          parts={parts}
          width={box.w}
          height={box.h}
          selectedId={selectedId}
        />
      ) : null}
      {draft && box.w > 0 ? (
        <DraftBox
          start={draft.start}
          current={draft.current}
          width={box.w}
          height={box.h}
        />
      ) : null}
    </div>
  );
}

export type { AssessDimension };
