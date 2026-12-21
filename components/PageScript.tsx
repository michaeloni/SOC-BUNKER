'use client';
// Loads one of the page scripts in public/js once React has finished hydrating, so it never changes the page
// while React is still checking it. (The Deal Desk uses its own DealsScript, which also reports a failed load.)

import { useEffect } from 'react';

export function PageScript({ src, version }: { src: string; version: string }) {
  useEffect(() => {
    if (document.querySelector(`script[data-page-js="${src}"]`)) return;
    const s = document.createElement('script');
    s.type = 'module';
    s.src = `/js/${src}?v=${version}`;
    s.setAttribute('data-page-js', src);
    document.body.appendChild(s);
  }, [src, version]);
  return null;
}
