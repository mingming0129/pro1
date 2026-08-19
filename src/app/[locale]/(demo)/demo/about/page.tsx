import { getTranslations, setRequestLocale } from 'next-intl/server';

import { envConfigs } from '@/config';
import { defaultLocale } from '@/config/locale';
import { Link } from '@/core/i18n/navigation';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.demo');
  return {
    title: `${t('tabs.about')} · ${t('brand')}`,
    alternates: {
      canonical:
        locale !== defaultLocale
          ? `${envConfigs.app_url}/${locale}/demo/about`
          : `${envConfigs.app_url}/demo/about`,
    },
  };
}

export default async function DemoAboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.demo');

  return (
    <article className="max-w-2xl">
      <h1 className="font-serif text-3xl text-primary">{t('aboutTitle')}</h1>
      <p className="mt-4 text-[16px] leading-relaxed">{t('aboutBody')}</p>
      <p className="mt-4 text-sm text-muted-foreground">
        <Link href="/ease">{t('aboutEase')}</Link>
      </p>
    </article>
  );
}
