import type { AssessPart, AssessStatus, BBox } from './assessment';
import { ASSESS_COLORS } from './assessment';

export function GarmentOverlay({
  parts,
  width,
  height,
  selectedId,
}: {
  parts: AssessPart[];
  width: number;
  height: number;
  selectedId?: string | null;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0"
      width={width}
      height={height}
    >
      {parts.map((part, index) => {
        if (!part.bbox) return null;
        const [x0, y0, x1, y1] = part.bbox;
        const x = x0 * width;
        const y = y0 * height;
        const w = (x1 - x0) * width;
        const h = (y1 - y0) * height;
        const color = ASSESS_COLORS[part.assessment.status as AssessStatus];
        const active = !selectedId || selectedId === part.id;
        const cx = x + Math.min(18, w / 2);
        const cy = y + Math.min(18, h / 2);
        return (
          <g key={part.id} opacity={active ? 1 : 0.35}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill="none"
              stroke={color}
              strokeWidth={Math.max(3, Math.min(width, height) * 0.006)}
            />
            <circle cx={cx} cy={cy} r={12} fill={color} stroke="#fff" strokeWidth={2} />
            <text
              x={cx}
              y={cy + 4}
              textAnchor="middle"
              fill="#fff"
              fontSize={11}
              fontWeight={700}
            >
              {index + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function DraftBox({
  start,
  current,
  width,
  height,
}: {
  start: { x: number; y: number };
  current: { x: number; y: number };
  width: number;
  height: number;
}) {
  const x = Math.min(start.x, current.x) * width;
  const y = Math.min(start.y, current.y) * height;
  const w = Math.abs(current.x - start.x) * width;
  const h = Math.abs(current.y - start.y) * height;
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0"
      width={width}
      height={height}
    >
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="rgba(20,121,105,0.12)"
        stroke="#147969"
        strokeDasharray="6 4"
        strokeWidth={2}
      />
    </svg>
  );
}
