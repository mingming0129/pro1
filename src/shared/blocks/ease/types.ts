import type { Assessment } from './assessment';

export type Feature = '后拉链' | '前拉链' | '小扣子' | '套头' | '袖口';
export type Difficulty = '难' | '中';
export type SizeFit = 'small' | 'ok' | 'large';
export type BlobColor = 'red' | 'yellow';
export type View = 'front' | 'back' | 'side';
export type SideIndex = 0 | 1 | 2;
export type Source = 'camera' | 'album' | 'example';
export type Step = 1 | 2 | 3;
export type ShapeKind = 'line' | 'dots' | 'ring' | 'cuffs';

export type Point = {
  x: number;
  y: number;
};

export type Mark = {
  feature: Feature;
  view: View;
  sideIndex?: SideIndex;
  points: Point[];
  size?: SizeFit;
};

export type Photos = {
  front: string | null;
  back: string | null;
  sides: string[];
};

export const EMPTY_PHOTOS: Photos = {
  front: null,
  back: null,
  sides: [],
};

export type Session = {
  photos: Photos;
  source: Source | null;
  assessment: Assessment;
};

export const EMPTY_SESSION: Session = {
  photos: EMPTY_PHOTOS,
  source: null,
  assessment: {
    schema_version: '1.0',
    title: '上衣穿脱分析',
    profile: { origin: 'unspecified', summary: '未提供身体能力；以下为条件分析' },
    sources: [],
    overall: { status: 'unknown', verdict: '待确认', reason: '尚未识别可见部件。' },
    parts: [],
    unresolved: [],
    comfort: {
      conclusion: '仅凭照片暂不能确认舒适度',
      known: [],
      unknowns: ['弹性', '重量', '皮肤触感', '实际活动余量'],
    },
  },
};

export type RuleRow = {
  feature: Feature;
  difficulty: Difficulty;
  color: BlobColor;
  allowedViews: View[];
};

export type Finding = {
  feature: Feature;
  difficulty: Difficulty;
  view: View;
  count: number;
  size: SizeFit;
};

export type Report = {
  title: 'hard' | 'mid';
  viewsUsed: View[];
  findings: Finding[];
};

export type ActivePane =
  | { view: 'front' }
  | { view: 'back' }
  | { view: 'side'; sideIndex: SideIndex };
