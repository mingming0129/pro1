import {
  nextPartId,
  sourceIdForView,
  type AssessDimension,
  type AssessPart,
  type BBox,
} from './assessment';
import type { View } from './types';

const DIMENSION_NAME: Record<Exclude<AssessDimension, 'comfort'>, string> = {
  opening: '开口',
  fastening: '扣合',
  space: '活动空间',
};

export function addPartBox(
  parts: AssessPart[],
  dimension: Exclude<AssessDimension, 'comfort'>,
  view: View,
  bbox: BBox,
  sideIndex?: 0 | 1 | 2
): AssessPart[] {
  const id = nextPartId(parts);
  const name = DIMENSION_NAME[dimension];
  const part: AssessPart = {
    id,
    name,
    dimension,
    source_id: sourceIdForView(view, sideIndex),
    visibility: 'clear',
    localization: 'observed',
    bbox,
    observations: ['用户框选的部位'],
    inferences: [],
    required_actions: [],
    assessment: {
      status: 'conditional',
      conclusion: '条件判断',
      reason: '由用户标注位置，动作难度需结合试穿确认。',
    },
    unknowns: ['实际操作力与合身程度'],
    follow_up: '试穿确认该步骤是否卡住。',
    display: {
      observation: '用户框出该部位',
      judgment: '位置已标；适用性仍取决于抬臂与手部能力',
      unknown: '实际操作力待确认',
    },
  };
  return [...parts.filter((item) => item.bbox || item.dimension !== dimension || item.visibility !== 'not_visible'), part];
}

export function removePart(parts: AssessPart[], id: string) {
  return parts.filter((part) => part.id !== id);
}
