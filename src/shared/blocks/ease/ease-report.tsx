import { Badge } from '@/shared/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';

import { BLOB_HEX, VIEW_LABEL } from './rules';
import type { Report } from './types';

export function EaseReport({ report }: { report: Report }) {
  return (
    <Card className="gap-4 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-[28px] leading-tight">{report.title}</CardTitle>
        <p className="text-[18px] leading-relaxed">
          已看{report.viewsUsed.map((view) => VIEW_LABEL[view]).join('、')}
        </p>
      </CardHeader>
      <CardContent className="space-y-6 px-4 text-[18px] leading-relaxed">
        <p>建议裁缝怎么改</p>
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
}
