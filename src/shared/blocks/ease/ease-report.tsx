'use client';

import { Badge } from '@/shared/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';

import { GarmentPhoto } from './garment-photo';
import { marksForPane } from './panes';
import { BLOB_HEX, VIEW_LABEL } from './rules';
import type { Mark, Photos, Report } from './types';

function CompareFrame({
  label,
  src,
  marks,
}: {
  label: string;
  src: string;
  marks: Mark[];
}) {
  return (
    <figure>
      <figcaption className="mb-2 text-[18px] leading-relaxed">{label}</figcaption>
      <div className="overflow-hidden rounded-xl border border-border">
        <GarmentPhoto src={src} marks={marks} interactive={false} />
      </div>
    </figure>
  );
}

export function EaseCompare({
  photos,
  marks,
}: {
  photos: Photos;
  marks: Mark[];
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {photos.front ? (
          <CompareFrame
            label="正面"
            src={photos.front}
            marks={marksForPane(marks, { view: 'front' })}
          />
        ) : null}
        {photos.back ? (
          <CompareFrame
            label="背面"
            src={photos.back}
            marks={marksForPane(marks, { view: 'back' })}
          />
        ) : null}
      </div>
      {photos.sides.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {photos.sides.map((src, index) => (
            <CompareFrame
              key={`${src}-${index}`}
              label={`侧面${index + 1}`}
              src={src}
              marks={marksForPane(marks, {
                view: 'side',
                sideIndex: index as 0 | 1 | 2,
              })}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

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
