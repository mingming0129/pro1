import type { Mark, Point, SizeFit } from './types';
import { blobHex, inferSize } from './rules';
import { centroid, shapeKind } from './shapes';

function px(point: Point, width: number, height: number) {
  return { x: point.x * width, y: point.y * height };
}

function sizeScale(size: SizeFit) {
  if (size === 'small') return 0.72;
  if (size === 'large') return 1.35;
  return 1;
}

function Dot({
  point,
  color,
  width,
  height,
  radius,
}: {
  point: Point;
  color: string;
  width: number;
  height: number;
  radius?: number;
}) {
  const r = radius ?? Math.max(6, Math.min(width, height) * 0.016);
  const c = px(point, width, height);
  return (
    <circle
      cx={c.x}
      cy={c.y}
      r={r}
      fill={color}
      stroke="#fff"
      strokeWidth={Math.max(1.5, r * 0.28)}
    />
  );
}

function ZipperMark({
  points,
  color,
  width,
  height,
  scale,
}: {
  points: Point[];
  color: string;
  width: number;
  height: number;
  scale: number;
}) {
  if (points.length === 0) return null;
  const start = points[0];
  const end = points.length > 1 ? points[points.length - 1] : null;
  const a = px(start, width, height);
  const stroke = Math.max(3, Math.min(width, height) * 0.01 * scale);
  const dotR = Math.max(6, Math.min(width, height) * 0.016 * scale);

  return (
    <g>
      {end ? (
        <line
          x1={a.x}
          y1={a.y}
          x2={end.x * width}
          y2={end.y * height}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
      ) : null}
      <Dot
        point={start}
        color={color}
        width={width}
        height={height}
        radius={dotR}
      />
      {end ? (
        <Dot
          point={end}
          color={color}
          width={width}
          height={height}
          radius={dotR}
        />
      ) : null}
    </g>
  );
}

function NeckMark({
  points,
  color,
  width,
  height,
  scale,
}: {
  points: Point[];
  color: string;
  width: number;
  height: number;
  scale: number;
}) {
  if (points.length === 0) return null;
  const center = centroid(points);
  const c = px(center, width, height);
  const stroke = Math.max(3, Math.min(width, height) * 0.008);
  const xs = points.map((point) => point.x * width);
  const ys = points.map((point) => point.y * height);
  const rx =
    (points.length < 2
      ? Math.min(width, height) * 0.08
      : Math.max(
          (Math.max(...xs) - Math.min(...xs)) / 2,
          Math.min(width, height) * 0.05
        )) * scale;
  const ry =
    (points.length < 2
      ? Math.min(width, height) * 0.055
      : Math.max(
          (Math.max(...ys) - Math.min(...ys)) / 2,
          Math.min(width, height) * 0.035
        )) * scale;

  return (
    <ellipse
      cx={c.x}
      cy={c.y}
      rx={rx}
      ry={ry}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
    />
  );
}

function CuffMark({
  points,
  color,
  width,
  height,
  scale,
}: {
  points: Point[];
  color: string;
  width: number;
  height: number;
  scale: number;
}) {
  const r = Math.min(width, height) * 0.045 * scale;
  const stroke = Math.max(3, Math.min(width, height) * 0.008);
  return (
    <g>
      {points.map((point, index) => {
        const c = px(point, width, height);
        return (
          <g key={`cuff-${index}`}>
            <ellipse
              cx={c.x}
              cy={c.y}
              rx={r}
              ry={r * 0.72}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
            />
            <Dot
              point={point}
              color={color}
              width={width}
              height={height}
              radius={Math.max(4, r * 0.18)}
            />
          </g>
        );
      })}
    </g>
  );
}

export function GarmentOverlay({
  marks,
  width,
  height,
  color,
}: {
  marks: Mark[];
  width: number;
  height: number;
  color?: string;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0"
      width={width}
      height={height}
    >
      {marks.map((mark) => {
        const stroke = color ?? blobHex(mark.feature) ?? '#c62828';
        const kind = shapeKind(mark.feature);
        const scale = sizeScale(inferSize(mark));
        if (kind === 'dots') {
          return (
            <g key={mark.feature}>
              {mark.points.map((point, index) => (
                <Dot
                  key={`${mark.feature}-${index}`}
                  point={point}
                  color={stroke}
                  width={width}
                  height={height}
                  radius={Math.max(6, Math.min(width, height) * 0.016 * scale)}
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
              color={stroke}
              width={width}
              height={height}
              scale={scale}
            />
          );
        }
        if (kind === 'cuffs') {
          return (
            <CuffMark
              key={mark.feature}
              points={mark.points}
              color={stroke}
              width={width}
              height={height}
              scale={scale}
            />
          );
        }
        return (
          <ZipperMark
            key={mark.feature}
            points={mark.points}
            color={stroke}
            width={width}
            height={height}
            scale={scale}
          />
        );
      })}
    </svg>
  );
}
