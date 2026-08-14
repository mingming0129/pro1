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

export const VIEW_LABEL: Record<View, string> = {
  front: '正面',
  back: '背面',
  side: '侧面',
};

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
    why: '手要伸到背后才能拉上',
    tailor: '改到前面，或加一根大拉环',
    after: '不用把手伸到背后',
  },
  {
    feature: '前拉链',
    difficulty: '中',
    color: 'yellow',
    allowedViews: ['front'],
    why: '拉头小，手指不好捏',
    tailor: '加大拉环',
    after: '手指轻轻一拉就能开合',
  },
  {
    feature: '小扣子',
    difficulty: '难',
    color: 'red',
    allowedViews: ['front'],
    why: '扣眼小，手指不灵活就扣不上',
    tailor: '换成大扣或磁吸扣',
    after: '对准就能合上',
  },
  {
    feature: '套头',
    difficulty: '中',
    color: 'yellow',
    allowedViews: ['front', 'side'],
    why: '胳膊要抬过头顶才能套进去',
    tailor: '改成开襟',
    after: '不用把头钻进领口',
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

export const WRONG_VIEW_HINT: Record<Feature, string> = {
  后拉链: '后拉链请点背面这张',
  前拉链: '前拉链请点正面这张',
  小扣子: '小扣子请点正面这张',
  套头: '套头请点正面或侧面',
};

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
        why: row.why,
        tailor: row.tailor,
        after: row.after,
      },
    ];
  });

  if (findings.length === 0) {
    return null;
  }

  const hasHard = findings.some((item) => item.difficulty === '难');

  return {
    title: hasHard ? '穿脱偏难' : '穿脱一般',
    viewsUsed: viewsUsedFromPhotos(photos),
    findings,
  };
}
