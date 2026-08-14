import type { Mark, Point } from './types';
import { blobHex } from './rules';
import { shapeKind, svgPoints } from './shapes';

function px(point: Point, width: number, height: number) {
  return { x: point.x * width, y: point.y * height };
}

function ZipperMark({
  points,
  color,
  width,
  height,
}: {
  points: Point[];
  color: string;
  width: number;
  height: number;
}) {
  const tape = Math.max(5, Math.min(width, height) * 0.012);
  const teeth = Math.max(2, tape * 0.45);
  const start = points[0];
  const next = points[1] ?? {
    x: start?.x ?? 0.5,
    y: (start?.y ?? 0.2) + 0.08,
  };
  if (!start) return null;
  const a = px(start, width, height);
  const b = px(next, width, height);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const tabW = tape * 2.2;
  const tabH = tape * 3.4;

  return (
    <g>
      <polyline
        points={svgPoints(points, width, height)}
        fill="none"
        stroke={color}
        strokeWidth={tape}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.35}
      />
      <polyline
        points={svgPoints(points, width, height)}
        fill="none"
        stroke={color}
        strokeWidth={teeth}
        strokeLinecap="butt"
        strokeLinejoin="round"
        strokeDasharray={`${teeth * 1.1} ${teeth * 1.4}`}
      />
      <g transform={`translate(${a.x}, ${a.y}) rotate(${angle + 90})`}>
        <rect
          x={-tabW / 2}
          y={-tabH - tape * 0.2}
          width={tabW}
          height={tabH}
          rx={tabW * 0.35}
          fill={color}
        />
        <circle cy={-tabH * 0.28} r={tabW * 0.18} fill="#fff" fillOpacity={0.9} />
      </g>
    </g>
  );
}

function ButtonMark({
  point,
  color,
  width,
  height,
}: {
  point: Point;
  color: string;
  width: number;
  height: number;
}) {
  const r = Math.max(7, Math.min(width, height) * 0.018);
  const c = px(point, width, height);
  const hole = r * 0.16;
  const off = r * 0.28;
  return (
    <g transform={`translate(${c.x}, ${c.y})`}>
      <circle r={r} fill="#fff" fillOpacity={0.92} stroke={color} strokeWidth={r * 0.28} />
      <circle r={r * 0.55} fill="none" stroke={color} strokeWidth={r * 0.12} opacity={0.7} />
      {[
        [-off, -off],
        [off, -off],
        [-off, off],
        [off, off],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={hole} fill={color} />
      ))}
    </g>
  );
}

function NeckMark({
  points,
  color,
  width,
  height,
}: {
  points: Point[];
  color: string;
  width: number;
  height: number;
}) {
  const stroke = Math.max(3, Math.min(width, height) * 0.008);
  return (
    <polygon
      points={svgPoints(points, width, height)}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeLinejoin="round"
      strokeDasharray={`${stroke * 2.2} ${stroke * 1.6}`}
    />
  );
}

export function GarmentOverlay({
  marks,
  width,
  height,
}: {
  marks: Mark[];
  width: number;
  height: number;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0"
      width={width}
      height={height}
    >
      {marks.map((mark) => {
        const color = blobHex(mark.feature) ?? '#c62828';
        const kind = shapeKind(mark.feature);
        if (kind === 'dots') {
          return (
            <g key={mark.feature}>
              {mark.points.map((point, index) => (
                <ButtonMark
                  key={`${mark.feature}-${index}`}
                  point={point}
                  color={color}
                  width={width}
                  height={height}
                />
              ))}
            </g>
          );
        }
        if (kind === 'ring') {
          return (
            <NeckMark
              key={mark.feature}
              points={mark.points}
              color={color}
              width={width}
              height={height}
            />
          );
        }
        return (
          <ZipperMark
            key={mark.feature}
            points={mark.points}
            color={color}
            width={width}
            height={height}
          />
        );
      })}
    </svg>
  );
}
