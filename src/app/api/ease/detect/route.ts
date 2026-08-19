import { FEATURE_ORDER, getRule, parseSize, sanitizeMarks } from '@/shared/blocks/ease/rules';
import type { DetectPhotoInput } from '@/shared/blocks/ease/detect-types';
import { parsePoints } from '@/shared/blocks/ease/shapes';
import type { Feature, Mark, SideIndex, View } from '@/shared/blocks/ease/types';
import { respData, respErr } from '@/shared/lib/resp';

export const maxDuration = 60;

const FEATURES: Feature[] = FEATURE_ORDER;
const VIEWS: View[] = ['front', 'back', 'side'];
const MAX_PHOTOS = 5;
const MAX_BASE64_CHARS = 1_800_000;

const MARK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['marks'],
  properties: {
    marks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['feature', 'view', 'sideIndex', 'points', 'size'],
        properties: {
          feature: { type: 'string', enum: FEATURES },
          view: { type: 'string', enum: VIEWS },
          sideIndex: { type: 'integer', enum: [0, 1, 2] },
          size: { type: 'string', enum: ['small', 'ok', 'large'] },
          points: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['x', 'y'],
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
              },
            },
          },
        },
      },
    },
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

function labelForPhoto(photo: DetectPhotoInput, index: number) {
  if (photo.view === 'front') return `Image ${index + 1}: FRONT`;
  if (photo.view === 'back') return `Image ${index + 1}: BACK`;
  const n = (photo.sideIndex ?? 0) + 1;
  return `Image ${index + 1}: SIDE ${n}`;
}

function parseMarks(raw: unknown, photos: DetectPhotoInput[]): Mark[] {
  const list = Array.isArray((raw as { marks?: unknown })?.marks)
    ? ((raw as { marks: unknown[] }).marks)
    : [];
  const marks: Mark[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Mark;
    const rule = getRule(row.feature);
    if (!rule) continue;
    if (!isView(row.view) || !rule.allowedViews.includes(row.view)) continue;
    const sideIndex =
      row.view === 'side' && isSideIndex(row.sideIndex) ? row.sideIndex : undefined;
    if (row.view === 'side' && sideIndex === undefined) continue;
    const matchesPhoto = photos.some(
      (photo) =>
        photo.view === row.view &&
        (row.view !== 'side' || photo.sideIndex === sideIndex)
    );
    if (!matchesPhoto) continue;
    const points = parsePoints((row as { points?: unknown }).points);
    if (points.length === 0) continue;
    marks.push({
      feature: row.feature,
      view: row.view,
      sideIndex,
      points,
      size: parseSize((row as { size?: unknown }).size),
    });
  }
  return sanitizeMarks(marks);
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

  const model = process.env.OPENAI_EASE_MODEL || 'gpt-4o-mini';
  const labels = photos.map((photo, index) => labelForPhoto(photo, index));

  const userContent: Array<
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string; detail: 'high' } }
  > = [
    {
      type: 'text',
      text: [
        "Trace dressing-difficulty features on these photos of one elderly woman's top.",
        'Coordinates are 0..1 of THAT image, origin top-left.',
        '后拉链: a NARROW polyline on the zipper TAPE only, 4-8 points from the pull at the TOP down to the stop. Follow the teeth, not a region.',
        '前拉链: same, narrow polyline on the FRONT zipper tape.',
        '小扣子: the center of EACH round button on the placket, 1-12 points neck to hem. Never place buttons on the zipper line unless they really are buttons.',
        '套头: ONLY if this is a closed pullover (head goes through, no front opening). Trace the neck HOLE tightly as a small oval in the top 20% of the image. Never cover chest, lapels, or shoulders.',
        '袖口: 1 or 2 points at the visible CUFF OPENINGS (sleeve hems), not the shoulder. Prefer FRONT or SIDE.',
        'If the garment opens in front (buttons or a front zipper), OMIT 套头.',
        'size is about ease of use for elderly hands/head/wrists: small | ok | large.',
        '拉链 size = pull-tab size (tiny metal pull = small; large ring = ok/large).',
        '小扣子 size = button diameter (shirt buttons = small; coat buttons = ok; very large = large).',
        '套头 size = neck hole vs an adult head (tight turtleneck = small; loose crew = ok; wide boat neck = large).',
        '袖口 size = cuff opening vs a hand (tight rib = small; easy to pass a hand = ok/large).',
        'At most one object per feature. Omit a feature if it is not clearly visible.',
        '后拉链 only on BACK. 前拉链 and 小扣子 only on FRONT. 套头 on FRONT or SIDE. 袖口 on FRONT, BACK, or SIDE.',
        'sideIndex is 0 unless view is side (then 0/1/2 matching SIDE 1/2/3).',
        labels.join('\n'),
      ].join('\n'),
    },
  ];

  for (const photo of photos) {
    userContent.push({
      type: 'image_url',
      image_url: {
        url: `data:${photo.mimeType};base64,${photo.imageBase64}`,
        detail: 'high',
      },
    });
  }

  try {
    const openaiResponse = await fetch(
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1600,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'ease_marks',
              strict: true,
              schema: MARK_SCHEMA,
            },
          },
          messages: [
            {
              role: 'system',
              content:
                'You trace only what is visible. Zippers are thin tapes. Buttons are separate round fasteners. Pullover is a small neck hole, never a chest polygon. Cuffs are sleeve-end openings. Omit 套头 on open-front jackets. Judge size for elderly use. Return JSON only.',
            },
            { role: 'user', content: userContent },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    const payload = await openaiResponse.json();
    if (!openaiResponse.ok) {
      const message =
        payload?.error?.message || `openai ${openaiResponse.status}`;
      return respErr(message);
    }

    const text = payload?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text) {
      return respErr('empty openai response');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return respErr('invalid openai json');
    }

    return respData({ marks: parseMarks(parsed, photos) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'detect failed';
    return respErr(message);
  }
}
