import { setRequestLocale } from 'next-intl/server';

import { envConfigs } from '@/config';
import { defaultLocale } from '@/config/locale';
import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return {
    title: '这件衣服好不好穿？',
    alternates: {
      canonical:
        locale !== defaultLocale
          ? `${envConfigs.app_url}/${locale}/ease`
          : `${envConfigs.app_url}/ease`,
    },
  };
}

export default async function EasePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div>
      <h1 className="text-[28px] leading-tight font-semibold">
        这件衣服好不好穿？
      </h1>
      <p className="mt-4 text-[18px] leading-relaxed">
        把衣服铺平，拍能看见拉链或扣子的那一面。后拉链拍背面。
      </p>
      <Button asChild className="mt-8 h-14 min-h-14 w-full text-[20px]">
        <Link href="/">返回首页</Link>
      </Button>
    </div>
  );
}
