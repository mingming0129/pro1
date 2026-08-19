'use client';

import { useEffect, useRef, useState } from 'react';

import { markCenter } from '@/shared/blocks/ease/rules';
import type { Feature, Mark } from '@/shared/blocks/ease/types';

const ORANGE = '#d99544';

export function DemoCallouts({
  src,
  marks,
  labels,
  selected,
  onSelect,
  scanning,
}: {
  src: string;
  marks: Mark[];
  labels: Record<Feature, string>;
  selected?: Feature | null;
  onSelect?: (feature: Feature) => void;
  scanning?: boolean;
}) {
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

  return (
    <div className="relative overflow-hidden rounded-xl">
      <img ref={imgRef} src={src} alt="" className="h-auto w-full" />
      {scanning ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-x-0 h-px bg-[#d99544] shadow-[0_0_18px_6px_rgba(217,149,68,0.65)]"
            style={{
              top: '8%',
              animation: 'demo-scan 2.4s ease-in-out infinite',
            }}
          />
        </div>
      ) : null}
      {box.w > 0 && marks.length > 0 ? (
        <svg
          className="pointer-events-none absolute inset-0"
          width={box.w}
          height={box.h}
        >
          {marks.map((mark, index) => {
            const center = markCenter(mark);
            const x = center.x * box.w;
            const y = center.y * box.h;
            const side = index % 2 === 0 ? 1 : -1;
            const labelX = x + side * Math.min(120, box.w * 0.28);
            const labelY = Math.max(22, y - 28);
            const active = !selected || selected === mark.feature;
            return (
              <g
                key={mark.feature}
                opacity={active ? 1 : 0.35}
                className={onSelect ? 'pointer-events-auto cursor-pointer' : undefined}
                onClick={() => onSelect?.(mark.feature)}
              >
                <line
                  x1={x}
                  y1={y}
                  x2={labelX}
                  y2={labelY}
                  stroke={ORANGE}
                  strokeWidth={1.5}
                />
                <circle cx={x} cy={y} r={5} fill={ORANGE} />
                <circle
                  cx={labelX}
                  cy={labelY}
                  r={11}
                  fill={ORANGE}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <text
                  x={labelX}
                  y={labelY + 4}
                  textAnchor="middle"
                  fill="#fff"
                  fontSize={11}
                  fontWeight={700}
                >
                  {index + 1}
                </text>
                <text
                  x={labelX + side * 16}
                  y={labelY + 4}
                  textAnchor={side > 0 ? 'start' : 'end'}
                  fill={ORANGE}
                  fontSize={12}
                  fontWeight={600}
                >
                  {labels[mark.feature]}
                </text>
              </g>
            );
          })}
        </svg>
      ) : null}
    </div>
  );
}
