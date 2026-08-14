'use client';

import { Button } from '@/shared/components/ui/button';
import { Label } from '@/shared/components/ui/label';

import { LocalImagePicker } from './local-image-picker';
import type { Photos, Source } from './types';

type PhotoSlotsProps = {
  photos: Photos;
  onFront: (url: string, source: Source) => void;
  onBack: (url: string, source: Source) => void;
  onAddSide: (url: string, source: Source) => void;
  onRemoveSide: (index: number) => void;
  onUseExample: () => void;
};

function SlotPreview({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      className="mt-3 w-full rounded-xl border border-border object-contain"
      style={{ maxHeight: 220 }}
    />
  );
}

function SlotPickers({
  onPicked,
}: {
  onPicked: (url: string, source: Source) => void;
}) {
  return (
    <div className="mt-3 flex gap-3">
      <LocalImagePicker
        capture="environment"
        label="拍照"
        onPicked={(url) => onPicked(url, 'camera')}
      />
      <LocalImagePicker
        label="相册"
        onPicked={(url) => onPicked(url, 'album')}
      />
    </div>
  );
}

export function PhotoSlots({
  photos,
  onFront,
  onBack,
  onAddSide,
  onRemoveSide,
  onUseExample,
}: PhotoSlotsProps) {
  const canAddSide = photos.sides.length < 3;

  return (
    <div className="space-y-8">
      <section>
        <Label className="text-[18px] leading-relaxed">正面（必填）</Label>
        <SlotPickers onPicked={onFront} />
        {photos.front ? <SlotPreview src={photos.front} /> : null}
      </section>

      <section>
        <Label className="text-[18px] leading-relaxed">背面（必填）</Label>
        <SlotPickers onPicked={onBack} />
        {photos.back ? <SlotPreview src={photos.back} /> : null}
      </section>

      <section>
        <Label className="text-[18px] leading-relaxed">侧面（可选）</Label>
        {photos.sides.map((src, index) => (
          <div key={`${src}-${index}`} className="mt-3">
            <p className="text-[18px]">侧面{index + 1}</p>
            <SlotPreview src={src} />
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-14 min-h-14 w-full text-[20px]"
              onClick={() => onRemoveSide(index)}
            >
              删除这张侧面
            </Button>
          </div>
        ))}
        {canAddSide ? (
          <div className="mt-3">
            <p className="text-[18px] leading-relaxed">加一张侧面</p>
            <SlotPickers onPicked={onAddSide} />
          </div>
        ) : null}
      </section>

      <Button
        type="button"
        variant="outline"
        className="h-14 min-h-14 w-full text-[20px]"
        onClick={onUseExample}
      >
        用示例衣服
      </Button>
    </div>
  );
}
