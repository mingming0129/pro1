import type {
  BlobColor,
  Feature,
  Mark,
  Photos,
  Point,
  Report,
  RuleRow,
  SizeFit,
  View,
} from './types';
import {
  centroid,
  clamp01,
  defaultRing,
  parsePoints,
  shapeKind,
} from './shapes';

export const FEATURE_ORDER: Feature[] = [
  '后拉链',
  '前拉链',
  '小扣子',
  '套头',
  '袖口',
];

export const BLOB_HEX: Record<BlobColor, string> = {
  red: '#c62828',
  yellow: '#f9a825',
};

export const RULES: RuleRow[] = [
  {
    feature: '后拉链',
    difficulty: '难',
    color: 'red',
    allowedViews: ['back'],
  },
  {
    feature: '前拉链',
    difficulty: '中',
    color: 'yellow',
    allowedViews: ['front'],
  },
  {
    feature: '小扣子',
    difficulty: '难',
    color: 'red',
    allowedViews: ['front'],
  },
  {
    feature: '套头',
    difficulty: '中',
    color: 'yellow',
    allowedViews: ['front', 'side'],
  },
  {
    feature: '袖口',
    difficulty: '中',
    color: 'yellow',
    allowedViews: ['front', 'back', 'side'],
  },
];

const RULE_BY_FEATURE = new Map(RULES.map((row) => [row.feature, row]));

export function getRule(feature: string): RuleRow | undefined {
  return RULE_BY_FEATURE.get(feature as Feature);
}

export function blobHex(feature: string): string | undefined {
  const row = getRule(feature);
  return row ? BLOB_HEX[row.color] : undefined;
}

export function featuresForView(view: View): Feature[] {
  return RULES.filter((row) => row.allowedViews.includes(view)).map(
    (row) => row.feature
  );
}

function viewsUsedFromPhotos(photos: Photos): View[] {
  const views: View[] = [];
  if (photos.front) views.push('front');
  if (photos.back) views.push('back');
  if (photos.sides.length > 0) views.push('side');
  return views;
}

function dedupePoints(points: Point[], minGap: number) {
  const kept: Point[] = [];
  for (const point of points) {
    const tooClose = kept.some(
      (other) =>
        Math.hypot(other.x - point.x, other.y - point.y) < minGap
    );
    if (!tooClose) kept.push(point);
  }
  return kept;
}

function limitPoints(points: Point[], max: number) {
  if (points.length <= max) return points;
  if (max <= 1) return points.slice(0, 1);
  return Array.from({ length: max }, (_, index) => {
    const at = Math.round((index * (points.length - 1)) / (max - 1));
    return points[at];
  });
}

function normalizePoints(feature: Feature, points: Point[]) {
  const kind = shapeKind(feature);
  const clamped = points.map((point) => ({
    x: clamp01(point.x),
    y: clamp01(point.y),
  }));
  if (kind === 'dots') {
    return limitPoints(
      dedupePoints(
        [...clamped].sort((a, b) => a.y - b.y || a.x - b.x),
        0.03
      ),
      12
    );
  }
  if (kind === 'cuffs') {
    return limitPoints(
      dedupePoints(
        [...clamped].sort((a, b) => a.x - b.x || a.y - b.y),
        0.08
      ),
      2
    );
  }
  if (kind === 'line') {
    const line = limitPoints(
      [...clamped].sort((a, b) => a.y - b.y || a.x - b.x),
      8
    );
    if (line.length === 1) {
      const point = line[0];
      return [
        { x: point.x, y: clamp01(point.y - 0.08) },
        point,
        { x: point.x, y: clamp01(point.y + 0.16) },
      ];
    }
    return line;
  }
  if (clamped.length < 4) {
    const center = centroid(clamped);
    return defaultRing(center.x, center.y);
  }
  const xs = clamped.map((point) => point.x);
  const ys = clamped.map((point) => point.y);
  const boxW = Math.max(...xs) - Math.min(...xs);
  const boxH = Math.max(...ys) - Math.min(...ys);
  if (boxW > 0.22 || boxH > 0.22) {
    return defaultRing(centroid(clamped).x, centroid(clamped).y);
  }
  return limitPoints(clamped, 12);
}

function coercePoints(mark: Mark & { x?: number; y?: number }): Point[] {
  const fromList = parsePoints(mark.points);
  if (fromList.length > 0) return fromList;
  const x = mark.x;
  const y = mark.y;
  if (
    typeof x === 'number' &&
    typeof y === 'number' &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  ) {
    return [{ x: clamp01(x), y: clamp01(y) }];
  }
  return [];
}

function acceptedMarks(marks: Mark[]): Map<Feature, Mark> {
  const accepted = new Map<Feature, Mark>();
  for (const mark of marks) {
    const rule = getRule(mark.feature);
    if (!rule) continue;
    if (!rule.allowedViews.includes(mark.view)) continue;
    const points = normalizePoints(mark.feature, coercePoints(mark));
    if (points.length === 0) continue;
    const kind = shapeKind(mark.feature);
    const next: Mark = {
      feature: mark.feature,
      view: mark.view,
      sideIndex: mark.view === 'side' ? mark.sideIndex : undefined,
      points,
      size: parseSize(mark.size),
    };
    const prev = accepted.get(mark.feature);
    if (
      prev &&
      (kind === 'dots' || kind === 'cuffs') &&
      prev.view === next.view
    ) {
      accepted.set(mark.feature, {
        ...prev,
        points: normalizePoints(mark.feature, [...prev.points, ...next.points]),
        size: parseSize(next.size) ?? parseSize(prev.size),
      });
      continue;
    }
    accepted.set(mark.feature, next);
  }
  if (accepted.has('前拉链') || accepted.has('小扣子')) {
    accepted.delete('套头');
  }
  return accepted;
}

export function parseSize(raw: unknown): SizeFit | undefined {
  if (raw === 'small' || raw === 'ok' || raw === 'large') return raw;
  return undefined;
}

function ringSpan(points: Point[]) {
  if (points.length === 0) return 0;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys)
  );
}

export function inferSize(mark: Mark): SizeFit {
  const given = parseSize(mark.size);
  if (given) return given;
  const kind = shapeKind(mark.feature);
  if (kind === 'dots') {
    return mark.points.length >= 5 ? 'small' : 'ok';
  }
  if (kind === 'ring') {
    const span = ringSpan(mark.points);
    if (span < 0.07) return 'small';
    if (span > 0.16) return 'large';
    return 'ok';
  }
  return 'ok';
}

export function sanitizeMarks(input: Mark[]): Mark[] {
  return Array.from(acceptedMarks(input).values()).map((mark) => ({
    ...mark,
    size: inferSize(mark),
  }));
}

export function markCenter(mark: Mark): Point {
  return centroid(mark.points);
}

export function mergeReport(marks: Mark[], photos: Photos): Report | null {
  const accepted = acceptedMarks(marks);
  const findings = RULES.flatMap((row) => {
    const mark = accepted.get(row.feature);
    if (!mark) return [];
    const size = inferSize(mark);
    return [
      {
        feature: row.feature,
        difficulty: row.difficulty,
        view: mark.view,
        count: mark.points.length,
        size,
      },
    ];
  });

  if (findings.length === 0) {
    return null;
  }

  const hasHard = findings.some((item) => item.difficulty === '难');

  return {
    title: hasHard ? 'hard' : 'mid',
    viewsUsed: viewsUsedFromPhotos(photos),
    findings,
  };
}
