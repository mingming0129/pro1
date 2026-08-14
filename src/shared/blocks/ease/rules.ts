import type {
  BlobColor,
  Feature,
  Mark,
  Photos,
  Report,
  RuleRow,
  View,
} from './types';

export const FEATURE_ORDER: Feature[] = ['后拉链', '前拉链', '小扣子', '套头'];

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

function acceptedMarks(marks: Mark[]): Map<Feature, Mark> {
  const accepted = new Map<Feature, Mark>();
  for (const mark of marks) {
    const rule = getRule(mark.feature);
    if (!rule) continue;
    if (!rule.allowedViews.includes(mark.view)) continue;
    accepted.set(mark.feature, mark);
  }
  return accepted;
}

function clamp01(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function sanitizeMarks(input: Mark[]): Mark[] {
  const cleaned: Mark[] = input.map((mark) => ({
    ...mark,
    x: clamp01(mark.x),
    y: clamp01(mark.y),
    sideIndex: mark.view === 'side' ? mark.sideIndex : undefined,
  }));
  return Array.from(acceptedMarks(cleaned).values());
}

export function mergeReport(marks: Mark[], photos: Photos): Report | null {
  const accepted = acceptedMarks(marks);
  const findings = RULES.flatMap((row) => {
    const mark = accepted.get(row.feature);
    if (!mark) return [];
    return [
      {
        feature: row.feature,
        difficulty: row.difficulty,
        view: mark.view,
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
