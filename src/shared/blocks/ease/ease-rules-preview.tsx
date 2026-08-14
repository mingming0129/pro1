import { Badge } from '@/shared/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';

import { BLOB_HEX, mergeReport, VIEW_LABEL } from './rules';
import type { Mark, Photos } from './types';

const photos: Photos = {
  front: '/ease/front.jpg',
  back: '/ease/back.jpg',
  sides: [],
};

const PREVIEW_CASES: Array<{ label: string; marks: Mark[] }> = [
  {
    label: '背面后拉链',
    marks: [{ feature: '后拉链', view: 'back', x: 0.5, y: 0.4 }],
  },
  {
    label: '正面小扣子 + 背面后拉链',
    marks: [
      { feature: '小扣子', view: 'front', x: 0.5, y: 0.52 },
      { feature: '后拉链', view: 'back', x: 0.5, y: 0.4 },
    ],
  },
  {
    label: '三处发现全部列出',
    marks: [
      { feature: '后拉链', view: 'back', x: 0.5, y: 0.4 },
      { feature: '前拉链', view: 'front', x: 0.5, y: 0.45 },
      { feature: '小扣子', view: 'front', x: 0.5, y: 0.52 },
    ],
  },
];

export function EaseRulesPreview() {
  return (
    <div className="mt-8 space-y-4">
      <p className="text-[18px] leading-relaxed">
        任务单预览（收图做好后会换成向导）
      </p>
      {PREVIEW_CASES.map((item) => {
        const report = mergeReport(item.marks, photos);
        if (!report) return null;
        return (
          <Card key={item.label} className="gap-4 py-4">
            <CardHeader className="px-4">
              <p className="text-[18px]">{item.label}</p>
              <CardTitle className="text-[28px] leading-tight">
                {report.title}
              </CardTitle>
              <p className="text-[18px] leading-relaxed">
                已看{report.viewsUsed.map((view) => VIEW_LABEL[view]).join('、')}
              </p>
            </CardHeader>
            <CardContent className="space-y-6 px-4 text-[18px] leading-relaxed">
              {report.findings.map((finding) => {
                const color = finding.difficulty === '难' ? 'red' : 'yellow';
                return (
                  <div key={finding.feature} className="space-y-1">
                    <Badge
                      className="border-transparent px-3 py-1 text-[18px]"
                      style={{
                        backgroundColor: BLOB_HEX[color],
                        color: color === 'red' ? '#ffffff' : '#111111',
                      }}
                    >
                      {finding.feature} · {finding.difficulty}
                    </Badge>
                    <p>在{VIEW_LABEL[finding.view]}</p>
                    <p>为什么：{finding.why}</p>
                    <p>建议裁缝：{finding.tailor}</p>
                    <p>改完后：{finding.after}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
