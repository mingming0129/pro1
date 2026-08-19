import { setRequestLocale } from 'next-intl/server';

import { redirect } from '@/core/i18n/navigation';

export default async function DemoRedirectPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  redirect({ href: '/', locale });
}
