import type { Difficulty, Feature, Mark, Report, View } from './types';

export type ExpandFinding = {
  feature: Feature;
  difficulty: Difficulty;
  view: View;
  why: string;
  tailor: string;
  after: string;
};

export type ReportExtras = {
  overall: string;
  byFeature: Partial<Record<Feature, string>>;
};

export const EMPTY_EXTRAS: ReportExtras = {
  overall: '',
  byFeature: {},
};

export async function expandReport(input: {
  locale: string;
  title: Report['title'];
  findings: ExpandFinding[];
  marks: Mark[];
}): Promise<ReportExtras> {
  const response = await fetch('/api/ease/expand', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const result = (await response.json()) as {
    code: number;
    data?: {
      overall?: string;
      extras?: Array<{ feature?: Feature; text?: string }>;
    };
  };
  if (result.code !== 0) {
    throw new Error('expand failed');
  }

  const byFeature: ReportExtras['byFeature'] = {};
  for (const item of result.data?.extras ?? []) {
    if (!item?.feature || !item.text) continue;
    byFeature[item.feature] = item.text;
  }
  return {
    overall: typeof result.data?.overall === 'string' ? result.data.overall : '',
    byFeature,
  };
}
