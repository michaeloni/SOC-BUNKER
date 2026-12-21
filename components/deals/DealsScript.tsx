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
    // If the file can't load, say so on the page rather than leaving the editor quietly dead.
    s.onerror = () => {
      const form = document.getElementById('deal');
      if (!form) return;
      const note = document.createElement('div');
      note.className = 'flash flash-err';
      note.textContent = 'The live numbers and + Add buttons couldn’t load. Reload the page; if it happens again, send a screenshot of this.';
      form.insertBefore(note, form.firstChild);
    };
    document.body.appendChild(s);
  }, [version]);
  return null;
}
