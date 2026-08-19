import { getRule } from './rules';
import { defaultRing, shapeKind } from './shapes';
import type { Feature, Mark, Point, SideIndex, View } from './types';

export function applyFeatureTap(
  marks: Mark[],
  feature: Feature,
  view: View,
  point: Point,
  sideIndex?: SideIndex
): { marks: Mark[]; error?: 'wrongView'; zipperStarted?: boolean } {
  const rule = getRule(feature);
  if (!rule?.allowedViews.includes(view)) {
    return { marks, error: 'wrongView' };
  }

  const kind = shapeKind(feature);
  const others = marks.filter((mark) => mark.feature !== feature);
  const existing = marks.find((mark) => mark.feature === feature);

  if (kind === 'dots' || kind === 'cuffs') {
    const sameView = existing?.view === view;
    const prev = sameView ? existing.points : [];
    const max = kind === 'cuffs' ? 2 : 12;
    const points =
      prev.length >= max ? [point] : [...prev, point];
    return {
      marks: [
        ...others,
        {
          feature,
          view,
          sideIndex,
          points,
        },
      ],
    };
  }

  if (kind === 'ring') {
    return {
      marks: [
        ...others,
        {
          feature,
          view,
          sideIndex,
          points: defaultRing(point.x, point.y),
        },
      ],
    };
  }

  if (!existing || existing.view !== view || existing.points.length >= 2) {
    return {
      marks: [
        ...others,
        { feature, view, sideIndex, points: [point] },
      ],
      zipperStarted: true,
    };
  }

  return {
    marks: [
      ...others,
      {
        feature,
        view,
        sideIndex,
        points: [existing.points[0], point],
      },
    ],
  };
}

export function removeMarkPoint(
  marks: Mark[],
  feature: Feature,
  pointIndex: number
): Mark[] {
  return marks.flatMap((mark) => {
    if (mark.feature !== feature) return [mark];
    const kind = shapeKind(feature);
    if (kind !== 'dots' && kind !== 'cuffs') return [];
    const points = mark.points.filter((_, index) => index !== pointIndex);
    if (points.length === 0) return [];
    return [{ ...mark, points }];
  });
}
