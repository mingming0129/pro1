'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';

import { blobHex } from './rules';
import type { Feature, Mark } from './types';

type GarmentPhotoProps = {
  src: string;
  marks: Mark[];
  interactive: boolean;
  onBlankTap?: (x: number, y: number) => void;
  onBlobTap?: (feature: Feature) => void;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function blobSizePx(width: number, height: number) {
  return Math.max(44, Math.min(width, height) * 0.12);
}

export function GarmentPhoto({
  src,
  marks,
  interactive,
  onBlankTap,
  onBlobTap,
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

  const sizePx = blobSizePx(box.w, box.h);

  const onClick = (event: MouseEvent<HTMLImageElement>) => {
    if (!interactive) return;
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = clamp01((event.clientX - rect.left) / rect.width);
    const y = clamp01((event.clientY - rect.top) / rect.height);
    const size = blobSizePx(rect.width, rect.height);

    let nearest: Mark | null = null;
    let nearestDist = Infinity;
    for (const mark of marks) {
      const dx = (mark.x - x) * rect.width;
      const dy = (mark.y - y) * rect.height;
      const distance = Math.hypot(dx, dy);
      if (distance < size / 2 && distance < nearestDist) {
        nearest = mark;
        nearestDist = distance;
      }
    }

    if (nearest) {
      onBlobTap?.(nearest.feature);
      return;
    }
    onBlankTap?.(x, y);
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
      {marks.map((mark) => (
        <div
          key={mark.feature}
          aria-hidden
          className="pointer-events-none absolute rounded-full"
          style={{
            left: `${mark.x * 100}%`,
            top: `${mark.y * 100}%`,
            width: sizePx,
            height: sizePx,
            transform: 'translate(-50%, -50%)',
            backgroundColor: blobHex(mark.feature) ?? '#c62828',
          }}
        />
      ))}
    </div>
  );
}
