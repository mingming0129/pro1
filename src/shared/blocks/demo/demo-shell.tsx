'use client';

import { CSSProperties, ReactNode, useEffect } from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useTranslations } from 'next-intl';

import { Link, usePathname } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

const demoTokens = {
  '--background': '#f6f3ee',
  '--foreground': '#1b4332',
  '--card': '#ffffff',
  '--card-foreground': '#1b4332',
  '--primary': '#1b4332',
  '--primary-foreground': '#f6f3ee',
  '--secondary': '#e8efe9',
  '--secondary-foreground': '#1b4332',
  '--muted': '#ece7df',
  '--muted-foreground': '#4a5d54',
  '--destructive': '#c62828',
  '--border': '#d5ddd6',
  '--ring': '#1b4332',
  '--radius': '0.75rem',
  colorScheme: 'light',
} as CSSProperties;

const TABS = [
  { id: 'new', href: '/demo' },
  { id: 'history', href: '/demo/history' },
  { id: 'about', href: '/demo/about' },
] as const;

export function DemoShell({ children }: { children: ReactNode }) {
  const t = useTranslations('pages.demo');
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains('dark');
    root.classList.remove('dark');
    root.classList.add('light');
    const previous = root.style.colorScheme;
    root.style.colorScheme = 'light';
    return () => {
      if (hadDark) {
        root.classList.add('dark');
        root.classList.remove('light');
      }
      root.style.colorScheme = previous;
    };
  }, []);

  return (
    <NextThemesProvider
      attribute="class"
      forcedTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
    <div
      data-demo-shell
      className="min-h-screen bg-background text-foreground"
      style={demoTokens}
    >
      <header className="print:hidden border-b border-border bg-background/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/demo" className="flex items-center gap-3 no-underline">
            <span className="font-serif text-xl tracking-wide text-primary">
              {t('brand')}
            </span>
            <span className="hidden h-5 w-px bg-border sm:block" />
            <span className="hidden text-sm text-muted-foreground sm:block">
              {t('brandSub')}
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {TABS.map((tab) => {
              const active =
                tab.href === '/demo'
                  ? pathname === '/demo' || pathname.endsWith('/demo')
                  : pathname?.includes(tab.href);
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  className={cn(
                    'rounded-none px-3 py-2 no-underline',
                    active
                      ? 'border-b-2 border-primary font-medium text-primary'
                      : 'text-muted-foreground'
                  )}
                >
                  {t(`tabs.${tab.id}`)}
                </Link>
              );
            })}
          </nav>
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href="/ease">{t('prototype')}</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
      <style>{`
        @keyframes demo-scan {
          0% { top: 8%; }
          100% { top: 88%; }
        }
      `}</style>
    </div>
    </NextThemesProvider>
  );
}
