import { FEATURE_ORDER, getRule, markCenter } from '@/shared/blocks/ease/rules';
import { parsePoints, shapeKind } from '@/shared/blocks/ease/shapes';
import type { Difficulty, Feature, Mark, View } from '@/shared/blocks/ease/types';
import { respData, respErr } from '@/shared/lib/resp';

export const maxDuration = 30;

const FEATURES: Feature[] = FEATURE_ORDER;
const VIEWS: View[] = ['front', 'back', 'side'];
const DIFFICULTIES: Difficulty[] = ['难', '中'];
const MAX_TEXT = 80;

const EXPAND_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['overall', 'extras'],
  properties: {
    overall: { type: 'string' },
    extras: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['feature', 'text'],
        properties: {
          feature: { type: 'string', enum: FEATURES },
          text: { type: 'string' },
        },
      },
    },
  },
} as const;

function isFeature(value: unknown): value is Feature {
  return FEATURES.includes(value as Feature);
}

function isView(value: unknown): value is View {
  return VIEWS.includes(value as View);
}

function isDifficulty(value: unknown): value is Difficulty {
  return DIFFICULTIES.includes(value as Difficulty);
}

function clip(text: string) {
  const cleaned = text.replace(/[*#`_]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, MAX_TEXT);
}

function place(x: number, y: number) {
  const vertical = y < 0.33 ? 'upper' : y < 0.67 ? 'middle' : 'lower';
  const horizontal = x < 0.33 ? 'left' : x < 0.67 ? 'center' : 'right';
  return `${vertical}-${horizontal}`;
}

type FindingIn = {
  feature: Feature;
  difficulty: Difficulty;
  view: View;
  why: string;
  tailor: string;
  after: string;
  count: number;
};

function parseBody(raw: unknown): {
  locale: string;
  title: 'hard' | 'mid';
  findings: FindingIn[];
  marks: Mark[];
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as {
    locale?: unknown;
    title?: unknown;
    findings?: unknown;
    marks?: unknown;
  };
  const locale = body.locale === 'en' ? 'en' : 'zh';
  const title = body.title === 'mid' ? 'mid' : body.title === 'hard' ? 'hard' : null;
  if (!title || !Array.isArray(body.findings) || body.findings.length === 0) {
    return null;
  }
  if (body.findings.length > 4) return null;

  const findings: FindingIn[] = [];
  for (const item of body.findings) {
    if (!item || typeof item !== 'object') return null;
    const row = item as FindingIn;
    if (!isFeature(row.feature) || !getRule(row.feature)) return null;
    if (!isDifficulty(row.difficulty) || !isView(row.view)) return null;
    if (!getRule(row.feature)?.allowedViews.includes(row.view)) return null;
    findings.push({
      feature: row.feature,
      difficulty: row.difficulty,
      view: row.view,
      why: String(row.why ?? '').slice(0, 80),
      tailor: String(row.tailor ?? '').slice(0, 80),
      after: String(row.after ?? '').slice(0, 80),
      count: Math.max(1, Math.round(Number((row as { count?: unknown }).count) || 1)),
    });
  }

  const marks: Mark[] = [];
  if (Array.isArray(body.marks)) {
    for (const item of body.marks) {
      if (!item || typeof item !== 'object') continue;
      const mark = item as Mark;
      if (!isFeature(mark.feature) || !isView(mark.view)) continue;
      const points = parsePoints(mark.points);
      if (points.length === 0) continue;
      marks.push({
        feature: mark.feature,
        view: mark.view,
        points,
      });
    }
  }

  return { locale, title, findings, marks };
}

function parseExtras(
  raw: unknown,
  allowed: Set<Feature>
): { overall: string; extras: Array<{ feature: Feature; text: string }> } {
  const source = raw && typeof raw === 'object' ? (raw as { overall?: unknown; extras?: unknown }) : {};
  const extras: Array<{ feature: Feature; text: string }> = [];
  if (Array.isArray(source.extras)) {
    for (const item of source.extras) {
      if (!item || typeof item !== 'object') continue;
      const row = item as { feature?: unknown; text?: unknown };
      if (!isFeature(row.feature) || !allowed.has(row.feature)) continue;
      if (typeof row.text !== 'string') continue;
      const text = clip(row.text);
      if (!text) continue;
      extras.push({ feature: row.feature, text });
    }
  }
  return {
    overall: typeof source.overall === 'string' ? clip(source.overall) : '',
    extras,
  };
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

  const parsed = parseBody(body);
  if (!parsed) {
    return respErr('invalid expand payload');
  }

  const model = process.env.OPENAI_EASE_MODEL || 'gpt-4o-mini';
  const lang = parsed.locale === 'en' ? 'English' : '简体中文';
  const lines = parsed.findings.map((finding) => {
    const mark = parsed.marks.find((item) => item.feature === finding.feature);
    const center = mark ? markCenter(mark) : null;
    const spot = center ? place(center.x, center.y) : finding.view;
    const kind = shapeKind(finding.feature);
    const extra =
      kind === 'dots'
        ? `${mark?.points.length ?? finding.count} buttons`
        : kind === 'line'
          ? `zipper line, ${mark?.points.length ?? 0} points`
          : kind === 'cuffs'
            ? `${mark?.points.length ?? finding.count} cuff openings`
            : `neck ring, ${mark?.points.length ?? 0} points`;
    const size = mark?.size ?? 'ok';
    return [
      `- ${finding.feature} (${finding.difficulty}, size ${size}) on ${finding.view} at ${spot}, ${extra}`,
      `  why: ${finding.why}`,
      `  tailor: ${finding.tailor}`,
      `  after: ${finding.after}`,
    ].join('\n');
  });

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
          max_tokens: 400,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'ease_expand',
              strict: true,
              schema: EXPAND_SCHEMA,
            },
          },
          messages: [
            {
              role: 'system',
              content:
                'You add a little situational detail to a dressing-difficulty tailor report. Do not change difficulty. Do not contradict the canned why/tailor/after. Do not repeat those canned lines. Do not invent features. No markdown.',
            },
            {
              role: 'user',
              content: [
                `Write in ${lang}. Plain spoken sentences for elderly readers.`,
                `Overall title: ${parsed.title === 'hard' ? 'hard to dress' : 'moderately awkward'}.`,
                'overall: one sentence about THIS combination (which issues together, what to fix first). If only one issue, say who it is hardest for, not a restatement of why.',
                'extras: at most one short sentence per listed feature. Talk about position on the garment, stacking with other issues, or a practical note. Never copy why/tailor/after.',
                'Keep each sentence under 40 characters if Chinese, under 12 words if English.',
                lines.join('\n'),
              ].join('\n'),
            },
          ],
        }),
        signal: AbortSignal.timeout(20000),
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

    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return respErr('invalid openai json');
    }

    const allowed = new Set(parsed.findings.map((item) => item.feature));
    return respData(parseExtras(raw, allowed));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'expand failed';
    return respErr(message);
  }
}
