'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { LocalImagePicker } from '@/shared/blocks/ease/local-image-picker';
import type { Photos } from '@/shared/blocks/ease/types';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import {
  ABILITY_KEYS,
  type AbilityKey,
  type AbilityLevel,
  type DemoProfile,
} from './demo-profile';

function PhotoCard({
  src,
  label,
  changeLabel,
  onPhoto,
}: {
  src: string | null;
  label: string;
  changeLabel: string;
  onPhoto: (url: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-sm">
      <p className="mb-3 text-sm font-medium">{label}</p>
      {src ? (
        <img src={src} alt="" className="mx-auto max-h-[280px] w-auto rounded-xl" />
      ) : (
        <div className="flex h-[200px] items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">
          {changeLabel}
        </div>
      )}
      <div className="mt-4 flex justify-center">
        <LocalImagePicker
          label={changeLabel}
          variant="ghost"
          className="h-9 px-3 text-sm"
          onPicked={onPhoto}
        />
      </div>
    </div>
  );
}

export function DemoSetup({
  photos,
  profile,
  customOpen,
  onFront,
  onBack,
  onToggleCustom,
  onAbility,
  onStart,
}: {
  photos: Photos;
  profile: DemoProfile;
  customOpen: boolean;
  onFront: (url: string) => void;
  onBack: (url: string) => void;
  onToggleCustom: () => void;
  onAbility: (key: AbilityKey, level: AbilityLevel) => void;
  onStart: () => void;
}) {
  const t = useTranslations('pages.demo');
  const locale = useLocale();
  const canStart = Boolean(photos.front && photos.back);

  return (
    <div>
      <h1 className="font-serif text-3xl leading-tight text-primary md:text-4xl">
        {t('heroTitle')}
      </h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
        {t('heroBody')}
      </p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <PhotoCard
              src={photos.front}
              label={t('views.front')}
              changeLabel={t('changeFront')}
              onPhoto={onFront}
            />
            <PhotoCard
              src={photos.back}
              label={t('views.back')}
              changeLabel={t('changeBack')}
              onPhoto={onBack}
            />
          </div>
          <p className="mt-3 text-center text-sm text-muted-foreground">
            {t('imageTip')}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-lg font-medium">{t('selectSubject')}</h2>
          <div className="mt-4 rounded-xl border border-border bg-secondary/50 p-4">
            <div className="flex items-center justify-between">
              <p className="font-medium">
                {profile.name} · {profile.age}
                {locale === 'zh' ? '岁' : ''}
              </p>
              <Check className="size-5 text-primary" />
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {ABILITY_KEYS.map((key) => {
                const limited = profile[key] === 'limited';
                return (
                  <li key={key} className="flex items-center justify-between gap-3">
                    <span>{t(`abilities.${key}`)}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs',
                        limited
                          ? 'bg-[#f3e3cc] text-[#9a5b16]'
                          : 'bg-primary text-primary-foreground'
                      )}
                    >
                      {limited ? t('limited') : t('ok')}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <button
            type="button"
            className="mt-4 flex w-full items-center justify-between rounded-xl border border-border px-4 py-3 text-left text-sm"
            onClick={onToggleCustom}
          >
            {t('customNeeds')}
            <span aria-hidden>→</span>
          </button>
          {customOpen ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {ABILITY_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left text-xs',
                    profile[key] === 'limited'
                      ? 'border-primary bg-secondary'
                      : 'border-border'
                  )}
                  onClick={() =>
                    onAbility(key, profile[key] === 'limited' ? 'ok' : 'limited')
                  }
                >
                  {t(`abilities.${key}`)}
                  <span className="mt-1 block text-muted-foreground">
                    {profile[key] === 'limited' ? t('limited') : t('ok')}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          <Button
            type="button"
            className="mt-6 h-12 w-full rounded-xl text-base"
            disabled={!canStart}
            onClick={onStart}
          >
            {t('start')}
          </Button>
          {canStart ? null : (
            <p className="mt-3 text-center text-sm text-muted-foreground">
              {t('needBoth')}
            </p>
          )}
          <p className="mt-3 text-center text-xs text-muted-foreground">
            {t('disclaimer')}
          </p>
        </div>
      </div>
    </div>
  );
}
