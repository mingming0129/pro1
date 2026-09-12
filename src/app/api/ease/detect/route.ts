import {
  emptyAssessment,
  parsePart,
  sanitizeAssessment,
  sourceIdForView,
  type AssessPart,
  type AssessProfile,
  type Assessment,
  UNSPECIFIED_PROFILE,
} from '@/shared/blocks/ease/assessment';
import type { DetectPhotoInput } from '@/shared/blocks/ease/detect-types';
import type { SideIndex, View } from '@/shared/blocks/ease/types';
import { respData, respErr } from '@/shared/lib/resp';

export const maxDuration = 60;

const VIEWS: View[] = ['front', 'back', 'side'];
const MAX_PHOTOS = 5;
const MAX_BASE64_CHARS = 1_800_000;
const MAX_REVIEW_PARTS = 6;

const PART_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'name',
    'dimension',
    'visibility',
    'localization',
    'bbox',
    'observations',
    'inferences',
    'required_actions',
    'unknowns',
    'follow_up',
    'status',
    'conclusion',
    'reason',
    'display_observation',
    'display_judgment',
    'display_unknown',
  ],
  properties: {
    name: { type: 'string' },
    dimension: { type: 'string', enum: ['opening', 'fastening', 'space'] },
    visibility: {
      type: 'string',
      enum: ['clear', 'partial', 'unclear', 'not_visible'],
    },
    localization: {
      type: 'string',
      enum: ['observed', 'approximate', 'unavailable'],
    },
    bbox: {
      type: 'array',
      items: { type: 'number' },
      minItems: 4,
      maxItems: 4,
    },
    observations: { type: 'array', items: { type: 'string' } },
    inferences: { type: 'array', items: { type: 'string' } },
    required_actions: { type: 'array', items: { type: 'string' } },
    unknowns: { type: 'array', items: { type: 'string' } },
    follow_up: { type: 'string' },
    status: {
      type: 'string',
      enum: ['favorable', 'caution', 'conditional', 'unknown'],
    },
    conclusion: { type: 'string' },
    reason: { type: 'string' },
    display_observation: { type: 'string' },
    display_judgment: { type: 'string' },
    display_unknown: { type: 'string' },
  },
} as const;

const PARTS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['parts'],
  properties: {
    parts: { type: 'array', items: PART_SCHEMA },
  },
} as const;

const SUMMARY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'verdict', 'reason', 'status', 'unresolved', 'comfort_conclusion', 'comfort_unknowns'],
  properties: {
    title: { type: 'string' },
    verdict: { type: 'string' },
    reason: { type: 'string' },
    status: {
      type: 'string',
      enum: ['favorable', 'caution', 'conditional', 'unknown'],
    },
    unresolved: { type: 'array', items: { type: 'string' } },
    comfort_conclusion: { type: 'string' },
    comfort_unknowns: { type: 'array', items: { type: 'string' } },
  },
} as const;

function isView(value: unknown): value is View {
  return VIEWS.includes(value as View);
}

function isSideIndex(value: unknown): value is SideIndex {
  return value === 0 || value === 1 || value === 2;
}

function parsePhotos(raw: unknown): DetectPhotoInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_PHOTOS) {
    return null;
  }
  const photos: DetectPhotoInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const view = (item as DetectPhotoInput).view;
    const imageBase64 = (item as DetectPhotoInput).imageBase64;
    const mimeType = (item as DetectPhotoInput).mimeType;
    if (!isView(view)) return null;
    if (typeof imageBase64 !== 'string' || !imageBase64) return null;
    if (imageBase64.length > MAX_BASE64_CHARS) return null;
    if (typeof mimeType !== 'string' || !mimeType.startsWith('image/')) {
      return null;
    }
    const sideIndex = (item as DetectPhotoInput).sideIndex;
    photos.push({
      view,
      imageBase64,
      mimeType,
      sideIndex: isSideIndex(sideIndex) ? sideIndex : undefined,
    });
  }
  return photos;
}

function parseProfile(raw: unknown): AssessProfile {
  if (!raw || typeof raw !== 'object') return UNSPECIFIED_PROFILE;
  const origin = (raw as AssessProfile).origin;
  const summary = (raw as AssessProfile).summary;
  if (origin !== 'user' && origin !== 'demo' && origin !== 'unspecified') {
    return UNSPECIFIED_PROFILE;
  }
  if (typeof summary !== 'string' || !summary.trim()) {
    return origin === 'unspecified' ? UNSPECIFIED_PROFILE : { origin, summary: UNSPECIFIED_PROFILE.summary };
  }
  return { origin, summary: summary.trim() };
}

function labelForPhoto(photo: DetectPhotoInput) {
  if (photo.view === 'front') return 'FRONT';
  if (photo.view === 'back') return 'BACK';
  return `SIDE ${(photo.sideIndex ?? 0) + 1}`;
}

function pass1Prompt(view: View, profile: AssessProfile): string {
  return [
    'Assess dressing accessibility of this ONE upper-body garment photo.',
    `This image is ${labelForPhoto({ view, imageBase64: '', mimeType: 'image/jpeg' } as DetectPhotoInput)}.`,
    'Coordinates are normalized [x0,y0,x1,y1] of THIS image, origin top-left.',
    'Scan opening, fastening, then space: neck, front/back placket, fasteners, cuffs.',
    'Omit what you cannot see. Do not invent zippers, buttons, necks, or cuffs.',
    'A front opening (buttons or zipper) is not a pullover. Do not mark a pullover neck if the front opens.',
    'Not seeing a back opening on the FRONT photo does not prove there is none.',
    'Cuffs are sleeve-end openings, not shoulders. Armholes are sleeve-body seams, not the outer shoulder line.',
    'observations = visible facts only. No comfort, stretch, or "good for elderly".',
    'inferences = structure guesses. required_actions = motions needed.',
    'assessment uses the wearer profile only for conclusion/reason, not for observations.',
    `Wearer profile origin=${profile.origin}. ${profile.summary}`,
    'If unseen, set visibility not_visible, localization unavailable, bbox [0,0,0.01,0.01] (will be dropped).',
    'Return JSON parts only. Cover opening, fastening, and space when evidence exists.',
  ].join('\n');
}

function pass2Prompt(sourceId: string, parts: AssessPart[], profile: AssessProfile): string {
  const regions = parts
    .filter((part) => part.bbox)
    .slice(0, MAX_REVIEW_PARTS)
    .map(
      (part) =>
        `${part.id} ${part.name} ${part.dimension} bbox=${JSON.stringify(part.bbox)}`
    )
    .join('\n');
  return [
    `Re-inspect these regions on the SAME full ${sourceId} photo.`,
    'Boxes are already in FULL-image coordinates. Return updates also in FULL-image coordinates.',
    'Do not invent new parts. You may set a part not_visible if the first pass was wrong.',
    'Cropping does not add real detail. If blurry, put a specific follow-up shot in unknowns.',
    `Wearer: origin=${profile.origin}. ${profile.summary}`,
    'Regions:',
    regions || '(none)',
  ].join('\n');
}

async function openaiJson(args: {
  apiKey: string;
  model: string;
  schemaName: string;
  schema: unknown;
  text: string;
  image?: { mimeType: string; imageBase64: string };
  timeoutMs: number;
  maxTokens: number;
}): Promise<unknown | null> {
  const userContent: Array<
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string; detail: 'high' } }
  > = [{ type: 'text', text: args.text }];
  if (args.image) {
    userContent.push({
      type: 'image_url',
      image_url: {
        url: `data:${args.image.mimeType};base64,${args.image.imageBase64}`,
        detail: 'high',
      },
    });
  }
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${args.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: args.model,
        max_tokens: args.maxTokens,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: args.schemaName,
            strict: true,
            schema: args.schema,
          },
        },
        messages: [
          {
            role: 'system',
            content:
              'You record only visible garment structure. Never invent boxes. Comfort is unknown from photos. Return JSON only.',
          },
          { role: 'user', content: userContent },
        ],
      }),
      signal: AbortSignal.timeout(args.timeoutMs),
    });
    const payload = await response.json();
    if (!response.ok) return null;
    const text = payload?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function partsFromModel(raw: unknown, sourceId: string): AssessPart[] {
  const list = Array.isArray((raw as { parts?: unknown })?.parts)
    ? ((raw as { parts: unknown[] }).parts)
    : [];
  return list
    .map((item, index) => parsePart(item, sourceId, index))
    .filter((item): item is AssessPart => Boolean(item))
    .map((part) => ({ ...part, source_id: sourceId }));
}

async function detectOnePhoto(
  apiKey: string,
  model: string,
  photo: DetectPhotoInput,
  profile: AssessProfile
): Promise<AssessPart[]> {
  const sourceId = sourceIdForView(photo.view, photo.sideIndex);
  const image = { mimeType: photo.mimeType, imageBase64: photo.imageBase64 };
  const first = await openaiJson({
    apiKey,
    model,
    schemaName: 'dressing_parts',
    schema: PARTS_SCHEMA,
    text: pass1Prompt(photo.view, profile),
    image,
    timeoutMs: 28000,
    maxTokens: 1800,
  });
  let parts = partsFromModel(first, sourceId);
  const reviewable = parts.filter((part) => part.bbox).slice(0, MAX_REVIEW_PARTS);
  if (reviewable.length === 0) return parts;
  const second = await openaiJson({
    apiKey,
    model,
    schemaName: 'dressing_parts_review',
    schema: PARTS_SCHEMA,
    text: pass2Prompt(sourceId, reviewable, profile),
    image,
    timeoutMs: 28000,
    maxTokens: 1800,
  });
  const reviewed = partsFromModel(second, sourceId);
  if (reviewed.length === 0) return parts;
  const byName = new Map(reviewed.map((part) => [part.name, part]));
  return parts.map((part) => {
    const next = byName.get(part.name);
    return next ? { ...next, id: part.id, source_id: sourceId } : part;
  });
}

function photosFromPayload(photos: DetectPhotoInput[]) {
  const front = photos.some((item) => item.view === 'front') ? 'front' : null;
  const back = photos.some((item) => item.view === 'back') ? 'back' : null;
  const sides = photos
    .filter((item) => item.view === 'side')
    .map((_, index) => `side-${index}`);
  return { front, back, sides };
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return respErr('missing OPENAI_API_KEY');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respErr('invalid json');
  }

  const photos = parsePhotos(
    body && typeof body === 'object'
      ? (body as { photos?: unknown }).photos
      : undefined
  );
  if (!photos) {
    return respErr('invalid photos');
  }

  const profile = parseProfile(
    body && typeof body === 'object'
      ? (body as { profile?: unknown }).profile
      : undefined
  );
  const model = process.env.OPENAI_EASE_MODEL || 'gpt-4o-mini';

  try {
    const batches = await Promise.all(
      photos.map((photo) => detectOnePhoto(apiKey, model, photo, profile))
    );
    const parts = batches.flat().map((part, index) => ({
      ...part,
      id: `P${index + 1}`,
    }));
    const draft = emptyAssessment(profile);
    draft.parts = parts;

    const summary = await openaiJson({
      apiKey,
      model,
      schemaName: 'dressing_summary',
      schema: SUMMARY_SCHEMA,
      text: [
        'Write overall dressing verdict from these parts. Do not add new parts.',
        'Keep hedging: 若 / 可能 / 未见. Do not score. Comfort stays unknown from photos.',
        `Wearer origin=${profile.origin}. ${profile.summary}`,
        JSON.stringify(
          parts.map((part) => ({
            name: part.name,
            dimension: part.dimension,
            visibility: part.visibility,
            conclusion: part.assessment.conclusion,
            unknowns: part.unknowns,
          }))
        ),
      ].join('\n'),
      timeoutMs: 20000,
      maxTokens: 700,
    });
    const sum = (summary ?? {}) as Record<string, unknown>;
    draft.title = typeof sum.title === 'string' ? sum.title : draft.title;
    draft.overall = {
      status:
        sum.status === 'favorable' ||
        sum.status === 'caution' ||
        sum.status === 'conditional' ||
        sum.status === 'unknown'
          ? sum.status
          : 'unknown',
      verdict: typeof sum.verdict === 'string' ? sum.verdict : '待确认',
      reason: typeof sum.reason === 'string' ? sum.reason : draft.overall.reason,
    };
    draft.unresolved = Array.isArray(sum.unresolved)
      ? sum.unresolved.filter((item): item is string => typeof item === 'string')
      : [];
    draft.comfort = {
      conclusion:
        typeof sum.comfort_conclusion === 'string'
          ? sum.comfort_conclusion
          : draft.comfort.conclusion,
      known: [],
      unknowns: Array.isArray(sum.comfort_unknowns)
        ? sum.comfort_unknowns.filter((item): item is string => typeof item === 'string')
        : draft.comfort.unknowns,
    };

    const assessment: Assessment = sanitizeAssessment(
      draft,
      photosFromPayload(photos),
      profile
    );
    return respData({ assessment });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'detect failed';
    return respErr(message);
  }
}
