import {
  parseBBox,
  sanitizeAssessment,
  type Assessment,
  type AssessPart,
} from './assessment';
import type { Photos } from './types';

const photosBoth: Photos = {
  front: '/ease/front.jpg',
  back: '/ease/back.jpg',
  sides: [],
};

function part(
  patch: Partial<AssessPart> & Pick<AssessPart, 'id' | 'name' | 'dimension' | 'source_id'>
): AssessPart {
  return {
    visibility: 'clear',
    localization: 'observed',
    bbox: [0.2, 0.2, 0.4, 0.5],
    observations: ['可见结构'],
    inferences: ['可能为扣合件'],
    required_actions: ['需要捏握'],
    assessment: {
      status: 'caution',
      conclusion: '需留意',
      reason: '可见扣合步骤。',
    },
    unknowns: [],
    follow_up: '试穿确认',
    display: {
      observation: '可见结构',
      judgment: '需留意扣合',
      unknown: '操作力待确认',
    },
    ...patch,
  };
}

type Case = {
  name: string;
  check: () => string | null;
};

const cases: Case[] = [
  {
    name: 'same garment different people keep coordinates',
    check: () => {
      const base: Partial<Assessment> = {
        parts: [
          part({
            id: 'P1',
            name: '前襟纽扣',
            dimension: 'fastening',
            source_id: 'front',
            bbox: [0.4, 0.2, 0.55, 0.8],
          }),
        ],
      };
      const limited = sanitizeAssessment(base, photosBoth, {
        origin: 'user',
        summary: '抬肩受限但手部正常',
      });
      const dexterity = sanitizeAssessment(base, photosBoth, {
        origin: 'user',
        summary: '抬肩正常但精细操作困难',
      });
      const a = JSON.stringify(limited.parts[0].bbox);
      const b = JSON.stringify(dexterity.parts[0].bbox);
      if (a !== b) return 'bbox changed across profiles';
      if (limited.profile.summary === dexterity.profile.summary) {
        return 'profiles should differ';
      }
      return null;
    },
  },
  {
    name: 'missing evidence does not invent a back fastener',
    check: () => {
      const next = sanitizeAssessment(
        {
          parts: [
            part({
              id: 'P1',
              name: '正面未见扣件',
              dimension: 'fastening',
              source_id: 'front',
              visibility: 'not_visible',
              localization: 'unavailable',
              bbox: [0.1, 0.1, 0.2, 0.2],
              observations: ['检查范围内未见扣件'],
            }),
          ],
        },
        { front: '/ease/front.jpg', back: null, sides: [] },
        { origin: 'unspecified', summary: '未提供身体能力；以下为条件分析' }
      );
      const fastening = next.parts.find((item) => item.dimension === 'fastening');
      if (fastening?.bbox) return 'invisible fastening still has a box';
      if (next.parts.some((item) => item.source_id === 'back')) {
        return 'invented a back source';
      }
      return null;
    },
  },
  {
    name: 'knit silhouette does not force comfort claims',
    check: () => {
      const next = sanitizeAssessment(
        {
          parts: [
            part({
              id: 'P1',
              name: '高领轮廓',
              dimension: 'space',
              source_id: 'front',
              bbox: [0.4, 0.05, 0.6, 0.2],
            }),
          ],
          comfort: {
            conclusion: '仅凭照片暂不能确认舒适度',
            known: [],
            unknowns: ['弹性', '勒颈'],
          },
        },
        photosBoth,
        { origin: 'unspecified', summary: '未提供身体能力；以下为条件分析' }
      );
      if (!next.comfort.conclusion.includes('不能确认') && !next.comfort.unknowns.length) {
        return 'comfort should stay unknown';
      }
      return null;
    },
  },
  {
    name: 'invalid bbox is dropped',
    check: () => {
      if (parseBBox([0.9, 0.2, 0.1, 0.3])) return 'reversed bbox accepted';
      if (parseBBox([0, 0, 0, 0])) return 'zero-area bbox accepted';
      const next = sanitizeAssessment(
        {
          parts: [
            part({
              id: 'P1',
              name: '坏框',
              dimension: 'opening',
              source_id: 'front',
              bbox: [0.8, 0.8, 0.2, 0.2],
            }),
          ],
        },
        photosBoth,
        { origin: 'unspecified', summary: '未提供身体能力；以下为条件分析' }
      );
      const opening = next.parts.find((item) => item.id === 'P1');
      if (opening?.bbox) return 'bad bbox kept';
      return null;
    },
  },
  {
    name: 'covers opening fastening and space',
    check: () => {
      const next = sanitizeAssessment(
        { parts: [] },
        photosBoth,
        { origin: 'unspecified', summary: '未提供身体能力；以下为条件分析' }
      );
      const dims = new Set(next.parts.map((item) => item.dimension));
      if (!dims.has('opening') || !dims.has('fastening') || !dims.has('space')) {
        return 'missing core dimensions';
      }
      return null;
    },
  },
];

let failed = 0;
for (const item of cases) {
  const error = item.check();
  if (error) {
    failed += 1;
    console.log(`fail ${item.name}: ${error}`);
  } else {
    console.log(`ok   ${item.name}`);
  }
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log(`\n${cases.length} passed`);
