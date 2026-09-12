import type { Photos, View } from './types';

export type ProfileOrigin = 'user' | 'demo' | 'unspecified';
export type AssessStatus = 'favorable' | 'caution' | 'conditional' | 'unknown';
export type AssessDimension = 'opening' | 'fastening' | 'space' | 'comfort';
export type Visibility = 'clear' | 'partial' | 'unclear' | 'not_visible';
export type Localization = 'observed' | 'approximate' | 'unavailable';
export type BBox = [number, number, number, number];

export const ASSESS_STATUSES: AssessStatus[] = [
  'favorable',
  'caution',
  'conditional',
  'unknown',
];

export const ASSESS_COLORS: Record<AssessStatus, string> = {
  favorable: '#147969',
  caution: '#A25B18',
  conditional: '#846322',
  unknown: '#626C79',
};

export const CORE_DIMENSIONS: AssessDimension[] = [
  'opening',
  'fastening',
  'space',
];

export type AssessProfile = {
  origin: ProfileOrigin;
  summary: string;
};

export type AssessSource = {
  id: string;
  view: View;
  sideIndex?: 0 | 1 | 2;
  path?: string;
  synthetic: boolean;
};

export type PartAssessment = {
  status: AssessStatus;
  conclusion: string;
  reason: string;
};

export type PartDisplay = {
  observation: string;
  judgment: string;
  unknown: string;
};

export type AssessPart = {
  id: string;
  name: string;
  dimension: AssessDimension;
  source_id: string;
  visibility: Visibility;
  localization: Localization;
  bbox: BBox | null;
  crop_bbox?: BBox | null;
  observations: string[];
  inferences: string[];
  required_actions: string[];
  assessment: PartAssessment;
  unknowns: string[];
  follow_up: string;
  display?: PartDisplay;
};

export type Assessment = {
  schema_version: '1.0';
  title: string;
  profile: AssessProfile;
  sources: AssessSource[];
  overall: {
    status: AssessStatus;
    verdict: string;
    reason: string;
  };
  parts: AssessPart[];
  unresolved: string[];
  comfort: {
    conclusion: string;
    known: string[];
    unknowns: string[];
  };
};

export const UNSPECIFIED_PROFILE: AssessProfile = {
  origin: 'unspecified',
  summary: '未提供身体能力；以下为条件分析',
};

export function emptyAssessment(profile: AssessProfile = UNSPECIFIED_PROFILE): Assessment {
  return {
    schema_version: '1.0',
    title: '上衣穿脱分析',
    profile,
    sources: [],
    overall: {
      status: 'unknown',
      verdict: '待确认',
      reason: '尚未识别可见部件。',
    },
    parts: [],
    unresolved: [],
    comfort: {
      conclusion: '仅凭照片暂不能确认舒适度',
      known: [],
      unknowns: ['弹性', '重量', '皮肤触感', '实际活动余量'],
    },
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function parseBBox(raw: unknown): BBox | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const nums = raw.map((item) => Number(item));
  if (!nums.every(isFiniteNumber)) return null;
  const [x0, y0, x1, y1] = nums.map((value) => Math.min(1, Math.max(0, value)));
  if (!(x0 < x1 && y0 < y1)) return null;
  return [x0, y0, x1, y1];
}

function asString(raw: unknown, fallback = '') {
  return typeof raw === 'string' && raw.trim() ? raw.trim() : fallback;
}

function asStrings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function asStatus(raw: unknown): AssessStatus {
  return ASSESS_STATUSES.includes(raw as AssessStatus)
    ? (raw as AssessStatus)
    : 'unknown';
}

function asDimension(raw: unknown): AssessDimension | null {
  if (
    raw === 'opening' ||
    raw === 'fastening' ||
    raw === 'space' ||
    raw === 'comfort'
  ) {
    return raw;
  }
  return null;
}

function asVisibility(raw: unknown): Visibility {
  if (
    raw === 'clear' ||
    raw === 'partial' ||
    raw === 'unclear' ||
    raw === 'not_visible'
  ) {
    return raw;
  }
  return 'unclear';
}

function asLocalization(raw: unknown): Localization {
  if (raw === 'observed' || raw === 'approximate' || raw === 'unavailable') {
    return raw;
  }
  return 'unavailable';
}

export function sourceIdForView(view: View, sideIndex?: number) {
  if (view === 'side') return `side-${sideIndex ?? 0}`;
  return view;
}

export function viewFromSourceId(id: string): {
  view: View;
  sideIndex?: 0 | 1 | 2;
} {
  if (id === 'back') return { view: 'back' };
  if (id.startsWith('side-')) {
    const index = Number(id.slice(5));
    if (index === 0 || index === 1 || index === 2) {
      return { view: 'side', sideIndex: index };
    }
  }
  return { view: 'front' };
}

function placeholderPart(
  dimension: AssessDimension,
  sourceId: string,
  index: number
): AssessPart {
  return {
    id: `U-${dimension}-${index}`,
    name: dimension === 'opening' ? '开口（未见）' : dimension === 'fastening' ? '扣合（未见）' : '活动空间（未见）',
    dimension,
    source_id: sourceId,
    visibility: 'not_visible',
    localization: 'unavailable',
    bbox: null,
    observations: ['当前照片未提供足够证据'],
    inferences: [],
    required_actions: [],
    assessment: {
      status: 'unknown',
      conclusion: '待确认',
      reason: '未见该维度的明确结构，不能编造位置。',
    },
    unknowns: ['需要补拍或用户标注'],
    follow_up: '补拍该部位特写，或自己框出位置。',
    display: {
      observation: '当前照片未见该部位',
      judgment: '待确认，不根据缺失画面下结论',
      unknown: '补拍或手动框选',
    },
  };
}

export function parsePart(raw: unknown, sourceId: string, index: number): AssessPart | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const dimension = asDimension(row.dimension);
  if (!dimension || dimension === 'comfort') return null;
  const visibility = asVisibility(row.visibility);
  const localization = asLocalization(row.localization);
  const hideBox =
    visibility === 'not_visible' || localization === 'unavailable';
  const bbox = hideBox ? null : parseBBox(row.bbox);
  const assessmentRaw =
    row.assessment && typeof row.assessment === 'object'
      ? (row.assessment as Record<string, unknown>)
      : row;
  const displayRaw =
    row.display && typeof row.display === 'object'
      ? (row.display as Record<string, unknown>)
      : null;
  const observations = asStrings(row.observations);
  const conclusion = asString(
    assessmentRaw.conclusion,
    asString(row.conclusion, '待确认')
  );
  const reason = asString(
    assessmentRaw.reason,
    asString(row.reason, '证据不足')
  );
  const follow_up = asString(row.follow_up, '补拍或试穿确认');
  return {
    id: asString(row.id, `P${index + 1}`),
    name: asString(row.name, '未命名部位'),
    dimension,
    source_id: asString(row.source_id, sourceId),
    visibility,
    localization: bbox ? localization : 'unavailable',
    bbox,
    crop_bbox: hideBox ? null : parseBBox(row.crop_bbox),
    observations,
    inferences: asStrings(row.inferences),
    required_actions: asStrings(row.required_actions),
    assessment: {
      status: asStatus(assessmentRaw.status ?? row.status),
      conclusion,
      reason,
    },
    unknowns: asStrings(row.unknowns),
    follow_up,
    display: {
      observation: asString(
        displayRaw?.observation ?? row.display_observation,
        observations[0] || '未见足够证据'
      ),
      judgment: asString(
        displayRaw?.judgment ?? row.display_judgment,
        conclusion
      ),
      unknown: asString(
        displayRaw?.unknown ?? row.display_unknown,
        follow_up
      ),
    },
  };
}

export function sanitizeAssessment(
  input: Partial<Assessment> | null | undefined,
  photos: Photos,
  profile: AssessProfile
): Assessment {
  const sources: AssessSource[] = [];
  if (photos.front) {
    sources.push({ id: 'front', view: 'front', synthetic: false });
  }
  if (photos.back) {
    sources.push({ id: 'back', view: 'back', synthetic: false });
  }
  photos.sides.forEach((_, index) => {
    if (index > 2) return;
    sources.push({
      id: `side-${index}`,
      view: 'side',
      sideIndex: index as 0 | 1 | 2,
      synthetic: false,
    });
  });
  const sourceIds = new Set(sources.map((item) => item.id));
  const fallbackSource = sources[0]?.id ?? 'front';
  const seenIds = new Set<string>();
  const parts: AssessPart[] = [];
  for (const [index, raw] of (input?.parts ?? []).entries()) {
    const part = parsePart(raw, fallbackSource, index);
    if (!part) continue;
    if (!sourceIds.has(part.source_id)) continue;
    let id = part.id;
    if (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    parts.push({ ...part, id });
  }

  const present = new Set(parts.map((part) => part.dimension));
  CORE_DIMENSIONS.forEach((dimension, index) => {
    if (!present.has(dimension)) {
      parts.push(placeholderPart(dimension, fallbackSource, index));
    }
  });

  const overallRaw = input?.overall;
  const comfortRaw = input?.comfort;
  const located = parts.filter((part) => part.bbox);
  const overallStatus = asStatus(overallRaw?.status);
  return {
    schema_version: '1.0',
    title: asString(input?.title, '上衣穿脱分析'),
    profile,
    sources,
    overall: {
      status: located.length === 0 ? 'unknown' : overallStatus,
      verdict: asString(
        overallRaw?.verdict,
        located.length === 0 ? '待确认' : '条件判断'
      ),
      reason: asString(
        overallRaw?.reason,
        located.length === 0
          ? '未见可定位部件，请补拍或自己框选。'
          : '依据可见开口、扣合与活动空间作初步判断。'
      ),
    },
    parts,
    unresolved: asStrings(input?.unresolved),
    comfort: {
      conclusion: asString(
        comfortRaw?.conclusion,
        '仅凭照片暂不能确认舒适度'
      ),
      known: asStrings(comfortRaw?.known),
      unknowns: asStrings(comfortRaw?.unknowns).length
        ? asStrings(comfortRaw?.unknowns)
        : ['弹性', '重量', '皮肤触感', '实际活动余量'],
    },
  };
}

export function locatedParts(assessment: Assessment) {
  return assessment.parts.filter((part) => part.bbox);
}

export function partsForSource(parts: AssessPart[], sourceId: string) {
  return parts.filter((part) => part.source_id === sourceId);
}

export function bboxCenter(bbox: BBox) {
  return {
    x: (bbox[0] + bbox[2]) / 2,
    y: (bbox[1] + bbox[3]) / 2,
  };
}

export function pointInBBox(x: number, y: number, bbox: BBox, pad = 0.01) {
  return (
    x >= bbox[0] - pad &&
    x <= bbox[2] + pad &&
    y >= bbox[1] - pad &&
    y <= bbox[3] + pad
  );
}

export function cornersToBBox(a: { x: number; y: number }, b: { x: number; y: number }): BBox | null {
  return parseBBox([
    Math.min(a.x, b.x),
    Math.min(a.y, b.y),
    Math.max(a.x, b.x),
    Math.max(a.y, b.y),
  ]);
}

export function hasReportableParts(assessment: Assessment) {
  return locatedParts(assessment).length > 0;
}

export function nextPartId(parts: AssessPart[]) {
  return `P${parts.length + 1}`;
}
