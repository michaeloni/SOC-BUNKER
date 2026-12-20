/** @jsxImportSource hono/jsx */
// Shared bits for route handlers: render inside the shell, and one-time messages.

import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { AppEnv } from './types';
import { Layout, type NavKey } from '../views/layout';
import type { Flash, Undo } from '../views/parts';

export function render(
  c: Context<AppEnv>,
  opts: { title: string; nav?: NavKey; help?: { title: string; body: Child; guide?: string }; scripts?: string[] },
  body: Child,
) {
  return c.html(
    <Layout
      title={opts.title}
      nav={opts.nav}
      help={opts.help}
      scripts={opts.scripts}
      appName={c.env.APP_NAME}
      orgName={c.env.ORG_NAME}
      user={c.get('user')}
      mode={c.get('mode')}
    >
      {body}
    </Layout>,
  );
}

/** Show a message on the next page (after a save and redirect). */
export function flash(c: Context<AppEnv>, kind: 'ok' | 'err', text: string, extra: { field?: string; undo?: Undo } = {}) {
  setCookie(c, 'flash', JSON.stringify({ kind, text, ...extra }), {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    maxAge: 60,
  });
}

export function takeFlash(c: Context<AppEnv>): Flash {
  const raw = getCookie(c, 'flash');
  if (!raw) return null;
  deleteCookie(c, 'flash', { path: '/' });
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
