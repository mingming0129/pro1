import type { Feature, Mark, Point, ShapeKind } from './types';

export function clamp01(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function shapeKind(feature: Feature): ShapeKind {
  if (feature === '小扣子') return 'dots';
  if (feature === '套头') return 'ring';
  if (feature === '袖口') return 'cuffs';
  return 'line';
}

export function parsePoints(raw: unknown): Point[] {
  if (!Array.isArray(raw)) return [];
  const points: Point[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const x = Number((item as Point).x);
    const y = Number((item as Point).y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    points.push({ x: clamp01(x), y: clamp01(y) });
  }
  return points;
}

export function centroid(points: Point[]): Point {
  if (points.length === 0) return { x: 0.5, y: 0.5 };
  const sum = points.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 }
  );
  return { x: sum.x / points.length, y: sum.y / points.length };
}

export function defaultRing(cx: number, cy: number): Point[] {
  const rx = 0.07;
  const ry = 0.045;
  return Array.from({ length: 8 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 8 - Math.PI / 2;
    return {
      x: clamp01(cx + Math.cos(angle) * rx),
      y: clamp01(cy + Math.sin(angle) * ry),
    };
  });
}

export function zipperLine(start: Point, end: Point): Point[] {
  return [0, 1 / 3, 2 / 3, 1].map((t) => ({
    x: clamp01(start.x + (end.x - start.x) * t),
    y: clamp01(start.y + (end.y - start.y) * t),
  }));
}

function distPx(a: Point, b: Point, width: number, height: number) {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

function distToSegmentPx(
  point: Point,
  a: Point,
  b: Point,
  width: number,
  height: number
) {
  const px = point.x * width;
  const py = point.y * height;
  const ax = a.x * width;
  const ay = a.y * height;
  const bx = b.x * width;
  const by = b.y * height;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distToPolylinePx(
  point: Point,
  points: Point[],
  width: number,
  height: number,
  closed: boolean
) {
  if (points.length === 0) return Infinity;
  if (points.length === 1) return distPx(point, points[0], width, height);
  let nearest = Infinity;
  const last = closed ? points.length : points.length - 1;
  for (let index = 0; index < last; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    nearest = Math.min(nearest, distToSegmentPx(point, a, b, width, height));
  }
  return nearest;
}

export function hitTestMark(
  mark: Mark,
  point: Point,
  width: number,
  height: number
): { pointIndex: number; distance: number } | null {
  const kind = shapeKind(mark.feature);
  const hitPx = Math.max(22, Math.min(width, height) * 0.06);

  if (kind === 'dots' || kind === 'cuffs') {
    let nearestIndex = -1;
    let nearest = Infinity;
    mark.points.forEach((dot, index) => {
      const distance = distPx(point, dot, width, height);
      if (distance < nearest) {
        nearest = distance;
        nearestIndex = index;
      }
    });
    if (nearestIndex < 0 || nearest > hitPx) return null;
    return { pointIndex: nearestIndex, distance: nearest };
  }

  const distance = distToPolylinePx(
    point,
    mark.points,
    width,
    height,
    kind === 'ring'
  );
  if (distance > hitPx) return null;
  return { pointIndex: 0, distance };
}

export function svgPoints(points: Point[], width: number, height: number) {
  return points
    .map((point) => `${point.x * width},${point.y * height}`)
    .join(' ');
}
