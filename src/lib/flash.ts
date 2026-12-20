// The one-time message after a save ("Saved."), carried in the `flash` cookie for 60 seconds.
// Hono sets it (src/lib/page.tsx); Hono pages and Next.js pages (lib/session.ts) read it with this.

import type { Flash } from '../views/parts';

export function parseFlash(raw: string | undefined): Flash {
  if (!raw) return null;
  try {
    const f = JSON.parse(raw);
    if ((f.kind === 'ok' || f.kind === 'err') && typeof f.text === 'string') {
      const out: NonNullable<Flash> = { kind: f.kind, text: f.text };
      if (typeof f.field === 'string') out.field = f.field;
      // Undo only ever posts back into this app.
      if (f.undo && typeof f.undo.action === 'string' && f.undo.action.startsWith('/') && !f.undo.action.startsWith('//')) out.undo = f.undo;
      return out;
    }
  } catch {}
  return null;
}
