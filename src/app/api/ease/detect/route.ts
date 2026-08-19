import { getRule, parseSize, sanitizeMarks } from '@/shared/blocks/ease/rules';
import type { DetectPhotoInput } from '@/shared/blocks/ease/detect-types';
import { parsePoints } from '@/shared/blocks/ease/shapes';
import type { Feature, Mark, SideIndex, View } from '@/shared/blocks/ease/types';
import { respData, respErr } from '@/shared/lib/resp';

export const maxDuration = 60;

const VIEWS: View[] = ['front', 'back', 'side'];
const MAX_PHOTOS = 5;
const MAX_BASE64_CHARS = 1_800_000;

const FEATURES_BY_VIEW: Record<View, Feature[]> = {
  front: ['前拉链', '小扣子', '套头', '袖口'],
  back: ['后拉链', '袖口'],
  side: ['套头', '袖口'],
};

function markSchema(features: Feature[]) {
  return {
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
            feature: { type: 'string', enum: features },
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
  };
}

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

function labelForPhoto(photo: DetectPhotoInput) {
  if (photo.view === 'front') return 'FRONT';
  if (photo.view === 'back') return 'BACK';
  const n = (photo.sideIndex ?? 0) + 1;
  return `SIDE ${n}`;
}

function promptForView(view: View): string[] {
  const shared = [
    "Trace dressing-difficulty features on this ONE photo of an elderly woman's top.",
    'Coordinates are 0..1 of THIS image, origin top-left.',
    'size is about ease of use for elderly hands/head/wrists: small | ok | large.',
    'Omit a feature if it is not clearly visible. At most one object per feature.',
    'Do not invent zippers, buttons, necks, or cuffs that you cannot see.',
  ];

  if (view === 'front') {
    return [
      ...shared,
      'This image is FRONT. Only mark: 前拉链, 小扣子, 套头, 袖口.',
      '前拉链: a NARROW polyline on the FRONT zipper TAPE, 2-8 points from the pull at the TOP down to the stop. Follow the teeth, not a region.',
      '小扣子: the center of EACH round button on the placket, 1-12 points neck to hem. Never place buttons on a zipper line unless they really are buttons.',
      '套头: ONLY if this is a closed pullover (head goes through, no front opening). Trace the neck HOLE tightly as a small oval in the top 20%. Never cover chest, lapels, or shoulders.',
      'If the garment opens in front (buttons or a front zipper), OMIT 套头.',
      '袖口: 1 or 2 points at the visible CUFF OPENINGS (sleeve hems), not the shoulder.',
      '拉链 size = pull-tab size. 小扣子 size = button diameter. 套头 size = neck vs head. 袖口 size = cuff vs a hand.',
    ];
  }

  if (view === 'back') {
    return [
      ...shared,
      'This image is BACK. Only mark: 后拉链, 袖口.',
      '后拉链: a NARROW polyline on the zipper TAPE only, 2-8 points from the pull at the TOP down to the stop. Follow the teeth, not a region.',
      '袖口: 1 or 2 points at the visible CUFF OPENINGS (sleeve hems), not the shoulder.',
      '拉链 size = pull-tab size (tiny metal pull = small). 袖口 size = cuff opening vs a hand.',
    ];
  }

  return [
    ...shared,
    'This image is SIDE. Only mark: 套头, 袖口.',
    '套头: ONLY if this is a closed pullover. Trace the neck HOLE tightly. Omit if the front is clearly an open placket.',
    '袖口: 1 or 2 points at the visible CUFF OPENING.',
    '套头 size = neck vs head. 袖口 size = cuff vs a hand.',
  ];
}

function parseMarks(
  raw: unknown,
  photo: DetectPhotoInput,
  allowed: Feature[]
): Mark[] {
  const list = Array.isArray((raw as { marks?: unknown })?.marks)
    ? ((raw as { marks: unknown[] }).marks)
    : [];
  const allowedSet = new Set(allowed);
  const marks: Mark[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Mark;
    if (!allowedSet.has(row.feature)) continue;
    const rule = getRule(row.feature);
    if (!rule) continue;
    if (!rule.allowedViews.includes(photo.view)) continue;
    const sideIndex =
      photo.view === 'side' && isSideIndex(photo.sideIndex)
        ? photo.sideIndex
        : undefined;
    if (photo.view === 'side' && sideIndex === undefined) continue;
    const points = parsePoints((row as { points?: unknown }).points);
    if (points.length === 0) continue;
    marks.push({
      feature: row.feature,
      view: photo.view,
      sideIndex,
      points,
      size: parseSize((row as { size?: unknown }).size),
    });
  }
  return marks;
}

async function detectOnePhoto(
  apiKey: string,
  model: string,
  photo: DetectPhotoInput
): Promise<Mark[]> {
  const features = FEATURES_BY_VIEW[photo.view];
  const userContent: Array<
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string; detail: 'high' } }
  > = [
    {
      type: 'text',
      text: [...promptForView(photo.view), `Image label: ${labelForPhoto(photo)}`].join(
        '\n'
      ),
    },
    {
      type: 'image_url',
      image_url: {
        url: `data:${photo.mimeType};base64,${photo.imageBase64}`,
        detail: 'high',
      },
    },
  ];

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
          max_tokens: 1200,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'ease_marks',
              strict: true,
              schema: markSchema(features),
            },
          },
          messages: [
            {
              role: 'system',
              content:
                'You trace only what is visible on this single photo. Zippers are thin tapes. Buttons are separate round fasteners. Pullover is a small neck hole. Cuffs are sleeve-end openings. Return JSON only.',
            },
            { role: 'user', content: userContent },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    const payload = await openaiResponse.json();
    if (!openaiResponse.ok) {
      return [];
    }

    const text = payload?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text) {
      return [];
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return [];
    }

    return parseMarks(parsed, photo, features);
  } catch {
    return [];
  }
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

  try {
    const batches = await Promise.all(
      photos.map((photo) => detectOnePhoto(apiKey, model, photo))
    );
    return respData({ marks: sanitizeMarks(batches.flat()) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'detect failed';
    return respErr(message);
  }
}
