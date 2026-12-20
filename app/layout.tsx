// The document around every Next.js page: <head> (fonts, styles, scripts) and colour mode.
// Mirrors the <head> of src/views/layout.tsx. The frame inside <body> is components/Shell.tsx.

import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { APP_VERSION } from '../src/lib/whats-new';
import { cf, getMode, getNonce } from '../lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { env } = await cf();
  return {
    title: env.APP_NAME,
    robots: { index: false, follow: false },
    icons: { icon: { url: '/brand/favicon.svg', type: 'image/svg+xml' } },
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, colorScheme: 'dark light' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [mode, nonce] = await Promise.all([getMode(), getNonce()]);
  return (
    // app.js changes data-mode and classes on <html> before React starts; that's expected.
    <html lang="en" data-mode={mode} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Archivo:wdth,wght@125,800&display=swap" />
        <link rel="stylesheet" href={`/css/app.css?v=${APP_VERSION}`} />
        <script src={`/js/early.js?v=${APP_VERSION}`} nonce={nonce}></script>
        <script src={`/js/vendor/idiomorph.js?v=${APP_VERSION}`} defer nonce={nonce}></script>
        <script src={`/js/app.js?v=${APP_VERSION}`} defer nonce={nonce}></script>
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
