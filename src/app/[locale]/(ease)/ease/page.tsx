import { setRequestLocale } from 'next-intl/server';

import { envConfigs } from '@/config';
import { defaultLocale } from '@/config/locale';
import { EaseRulesPreview } from '@/shared/blocks/ease/ease-rules-preview';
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
        正面、背面都要拍。侧面可以不拍。衣服铺平，拉链或扣子对着镜头。
      </p>
      <Button asChild className="mt-8 h-14 min-h-14 w-full text-[20px]">
        <Link href="/">返回首页</Link>
      </Button>
      <EaseRulesPreview />
    </div>
  );
}
