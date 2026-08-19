import { mergeReport } from './rules';
import type { Feature, Mark, Photos, View } from './types';

const photosBoth: Photos = {
  front: '/ease/front.jpg',
  back: '/ease/back.jpg',
  sides: [],
};

const photosWithSide: Photos = {
  front: '/ease/front.jpg',
  back: '/ease/back.jpg',
  sides: ['/ease/side.jpg'],
};

function mark(feature: Feature, view: View, points = [{ x: 0.5, y: 0.5 }]): Mark {
  return { feature, view, points };
}

type Case = {
  name: string;
  marks: Mark[];
  photos: Photos;
  expect: ReturnType<typeof mergeReport>;
};

const cases: Case[] = [
  {
    name: 'empty marks',
    marks: [],
    photos: photosBoth,
    expect: null,
  },
  {
    name: 'unknown feature ignored',
    marks: [{ feature: '领口' as Feature, view: 'front', points: [{ x: 0, y: 0 }] }],
    photos: photosBoth,
    expect: null,
  },
  {
    name: '后拉链 on front is illegal',
    marks: [mark('后拉链', 'front')],
    photos: photosBoth,
    expect: null,
  },
  {
    name: '后拉链 on back',
    marks: [mark('后拉链', 'back')],
    photos: photosBoth,
    expect: {
      title: 'hard',
      viewsUsed: ['front', 'back'],
      findings: [
        { feature: '后拉链', difficulty: '难', view: 'back', count: 1, size: 'ok' },
      ],
    },
  },
  {
    name: '小扣子 front + 后拉链 back',
    marks: [mark('小扣子', 'front'), mark('后拉链', 'back')],
    photos: photosBoth,
    expect: {
      title: 'hard',
      viewsUsed: ['front', 'back'],
      findings: [
        { feature: '后拉链', difficulty: '难', view: 'back', count: 1, size: 'ok' },
        { feature: '小扣子', difficulty: '难', view: 'front', count: 1, size: 'ok' },
      ],
    },
  },
  {
    name: 'later mark replaces same feature',
    marks: [mark('套头', 'front'), mark('套头', 'side')],
    photos: photosWithSide,
    expect: {
      title: 'mid',
      viewsUsed: ['front', 'back', 'side'],
      findings: [{ feature: '套头', difficulty: '中', view: 'side', count: 1, size: 'small' }],
    },
  },
  {
    name: 'three findings are not truncated',
    marks: [
      mark('后拉链', 'back'),
      mark('前拉链', 'front'),
      mark('小扣子', 'front'),
    ],
    photos: photosBoth,
    expect: {
      title: 'hard',
      viewsUsed: ['front', 'back'],
      findings: [
        { feature: '后拉链', difficulty: '难', view: 'back', count: 1, size: 'ok' },
        { feature: '前拉链', difficulty: '中', view: 'front', count: 1, size: 'ok' },
        { feature: '小扣子', difficulty: '难', view: 'front', count: 1, size: 'ok' },
      ],
    },
  },
  {
    name: 'open front drops 套头',
    marks: [
      mark('小扣子', 'front', [
        { x: 0.5, y: 0.3 },
        { x: 0.5, y: 0.5 },
      ]),
      mark('套头', 'front'),
    ],
    photos: photosBoth,
    expect: {
      title: 'hard',
      viewsUsed: ['front', 'back'],
      findings: [
        { feature: '小扣子', difficulty: '难', view: 'front', count: 2, size: 'ok' },
      ],
    },
  },
];

function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

let failed = 0;
for (const item of cases) {
  const got = mergeReport(item.marks, item.photos);
  if (!same(got, item.expect)) {
    failed += 1;
    console.error(`FAIL ${item.name}`);
    console.error('  got   ', JSON.stringify(got, null, 2));
    console.error('  expect', JSON.stringify(item.expect, null, 2));
  } else {
    console.log(`ok   ${item.name}`);
  }
}

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}

console.log(`\n${cases.length} passed`);
