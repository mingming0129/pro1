'use client';

import { CSSProperties, ReactNode, Suspense, useEffect } from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

import { envConfigs } from '@/config';
import { BrandLogo, LocaleSelector } from '@/shared/blocks/common';

const easeTokens = {
  '--background': '#f7f4ef',
  '--foreground': '#111111',
  '--card': '#ffffff',
  '--card-foreground': '#111111',
  '--primary': '#111111',
  '--primary-foreground': '#ffffff',
  '--secondary': '#ece8e1',
  '--secondary-foreground': '#111111',
  '--muted': '#ece8e1',
  '--muted-foreground': '#111111',
  '--destructive': '#c62828',
  '--border': '#111111',
  '--ring': '#111111',
  '--radius': '0.75rem',
  fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  colorScheme: 'light',
} as CSSProperties;

export function EaseShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains('dark');
    root.classList.remove('dark');
    root.classList.add('light');
    const previousScheme = root.style.colorScheme;
    root.style.colorScheme = 'light';

    return () => {
      if (hadDark) {
        root.classList.add('dark');
        root.classList.remove('light');
      }
      root.style.colorScheme = previousScheme;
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
        data-ease-shell
        className="min-h-screen bg-background text-foreground"
        style={easeTokens}
      >
        <header className="flex items-center justify-between px-4 py-4">
          <BrandLogo
            brand={{
              title: envConfigs.app_name,
              logo: {
                src: envConfigs.app_logo,
                alt: envConfigs.app_name,
              },
              url: '/',
              target: '_self',
              className: '',
            }}
          />
          <Suspense fallback={null}>
            <LocaleSelector type="button" />
          </Suspense>
        </header>
        <main className="mx-auto w-full max-w-[640px] px-4 pb-8">{children}</main>
      </div>
    </NextThemesProvider>
  );
}
