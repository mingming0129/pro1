'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';

import { GarmentOverlay } from './garment-overlay';
import { hitTestMark } from './shapes';
import type { Feature, Mark, Point } from './types';

type GarmentPhotoProps = {
  src: string;
  marks: Mark[];
  interactive: boolean;
  overlayColor?: string;
  onBlankTap?: (x: number, y: number) => void;
  onShapeTap?: (feature: Feature, pointIndex: number) => void;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function GarmentPhoto({
  src,
  marks,
  interactive,
  overlayColor,
  onBlankTap,
  onShapeTap,
}: GarmentPhotoProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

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

  const onClick = (event: MouseEvent<HTMLImageElement>) => {
    if (!interactive) return;
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const point: Point = {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };

    let nearest: { feature: Feature; pointIndex: number; distance: number } | null =
      null;
    for (const mark of marks) {
      const hit = hitTestMark(mark, point, rect.width, rect.height);
      if (!hit) continue;
      if (!nearest || hit.distance < nearest.distance) {
        nearest = {
          feature: mark.feature,
          pointIndex: hit.pointIndex,
          distance: hit.distance,
        };
      }
    }

    if (nearest) {
      onShapeTap?.(nearest.feature, nearest.pointIndex);
      return;
    }
    onBlankTap?.(point.x, point.y);
  };

  return (
    <div className="relative w-full">
      <img
        ref={imgRef}
        src={src}
        alt=""
        className="h-auto w-full"
        onClick={onClick}
      />
      {box.w > 0 && box.h > 0 ? (
        <GarmentOverlay
          marks={marks}
          width={box.w}
          height={box.h}
          color={overlayColor}
        />
      ) : null}
    </div>
  );
}
