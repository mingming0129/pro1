'use client';

import { useRef, type ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/shared/components/ui/button';

type LocalImagePickerProps = {
  capture?: 'environment';
  accept?: string;
  label: string;
  className?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary' | 'link' | 'destructive';
  onPicked: (objectUrl: string) => void;
};

function decodeImage(url: string) {
  return new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('decode'));
    image.src = url;
  });
}

export function LocalImagePicker({
  capture,
  accept = 'image/*',
  label,
  className = 'h-14 min-h-14 flex-1 text-[20px]',
  variant = 'default',
  onPicked,
}: LocalImagePickerProps) {
  const t = useTranslations('pages.ease');
  const inputRef = useRef<HTMLInputElement>(null);

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(t('errors.notImage'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      await decodeImage(objectUrl);
    } catch {
      URL.revokeObjectURL(objectUrl);
      toast.error(t('errors.heic'));
      return;
    }

    onPicked(objectUrl);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        capture={capture}
        className="sr-only"
        onChange={onChange}
      />
      <Button
        type="button"
        variant={variant}
        className={className}
        onClick={() => inputRef.current?.click()}
      >
        {label}
      </Button>
    </>
  );
}
