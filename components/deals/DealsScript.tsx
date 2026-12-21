'use client';
// Loads public/js/deals.js (the editor's live numbers) once React has finished hydrating the page,
// so the script never changes the page while React is still checking it.

import { useEffect } from 'react';

export function DealsScript({ version }: { version: string }) {
  useEffect(() => {
    if (document.querySelector('script[data-deals-js]')) return;
    const s = document.createElement('script');
    s.type = 'module';
    s.src = `/js/deals.js?v=${version}`;
    s.setAttribute('data-deals-js', '');
    document.body.appendChild(s);
  }, [version]);
  return null;
}
