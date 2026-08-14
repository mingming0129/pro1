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

function mark(feature: Feature, view: View): Mark {
  return { feature, view, x: 0.5, y: 0.5 };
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
    marks: [{ feature: '领口' as Feature, view: 'front', x: 0, y: 0 }],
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
      title: '穿脱偏难',
      viewsUsed: ['front', 'back'],
      findings: [
        {
          feature: '后拉链',
          difficulty: '难',
          view: 'back',
          why: '手要伸到背后才能拉上',
          tailor: '改到前面，或加一根大拉环',
          after: '不用把手伸到背后',
        },
      ],
    },
  },
  {
    name: '小扣子 front + 后拉链 back',
    marks: [mark('小扣子', 'front'), mark('后拉链', 'back')],
    photos: photosBoth,
    expect: {
      title: '穿脱偏难',
      viewsUsed: ['front', 'back'],
      findings: [
        {
          feature: '后拉链',
          difficulty: '难',
          view: 'back',
          why: '手要伸到背后才能拉上',
          tailor: '改到前面，或加一根大拉环',
          after: '不用把手伸到背后',
        },
        {
          feature: '小扣子',
          difficulty: '难',
          view: 'front',
          why: '扣眼小，手指不灵活就扣不上',
          tailor: '换成大扣或磁吸扣',
          after: '对准就能合上',
        },
      ],
    },
  },
  {
    name: 'later mark replaces same feature',
    marks: [mark('套头', 'front'), mark('套头', 'side')],
    photos: photosWithSide,
    expect: {
      title: '穿脱一般',
      viewsUsed: ['front', 'back', 'side'],
      findings: [
        {
          feature: '套头',
          difficulty: '中',
          view: 'side',
          why: '胳膊要抬过头顶才能套进去',
          tailor: '改成开襟',
          after: '不用把头钻进领口',
        },
      ],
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
      title: '穿脱偏难',
      viewsUsed: ['front', 'back'],
      findings: [
        {
          feature: '后拉链',
          difficulty: '难',
          view: 'back',
          why: '手要伸到背后才能拉上',
          tailor: '改到前面，或加一根大拉环',
          after: '不用把手伸到背后',
        },
        {
          feature: '前拉链',
          difficulty: '中',
          view: 'front',
          why: '拉头小，手指不好捏',
          tailor: '加大拉环',
          after: '手指轻轻一拉就能开合',
        },
        {
          feature: '小扣子',
          difficulty: '难',
          view: 'front',
          why: '扣眼小，手指不灵活就扣不上',
          tailor: '换成大扣或磁吸扣',
          after: '对准就能合上',
        },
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
