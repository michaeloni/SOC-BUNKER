/** @jsxImportSource hono/jsx */
// BUNKER: the private SONSOFCRISIS tools app.
// Start here: docs/OWNERS-HANDBOOK.md explains how it all fits together.

import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { csrf } from 'hono/csrf';
import { secureHeaders } from 'hono/secure-headers';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from './lib/types';
import { requireUser } from './lib/auth';
import { render } from './lib/page';
import { BarePage } from './views/layout';
import { Card } from './views/parts';
import admin from './admin';
import radar from './radar';
import contacts from './contacts';
import promo from './promo';
import deals from './deals';
import { nightlyBackup } from './admin/data';

const app = new Hono<AppEnv>();

app.use(
  '*',
  secureHeaders({
    xFrameOptions: 'DENY',
    referrerPolicy: 'same-origin',
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      // Bar widths are set with style="width:…" on the element.
      styleSrcAttr: ["'unsafe-inline'"],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      scriptSrc: ["'self'"],
      frameAncestors: ["'none'"],
    },
  }),
);
// Saves must come from the app's own pages.
app.use('*', csrf());
// Search engines: stay out.
app.use('*', async (c, next) => {
  await next();
  c.header('X-Robots-Tag', 'noindex, nofollow');
});
// Colour mode is remembered in a cookie so the page draws in the right mode first time.
app.use('*', async (c, next) => {
  c.set('mode', getCookie(c, 'soc-mode') === 'light' ? 'light' : 'dark');
  await next();
});

// ---------- Pages anyone can reach ----------

const WHY: Record<string, { title: string; text: string }> = {
  signin: { title: 'Sign in first', text: 'This page is behind the SONSOFCRISIS login. Open the app’s address again to sign in.' },
  notlisted: {
    title: 'You’re not on the list',
    text: 'You signed in, but this address hasn’t been added yet. Ask Michael or Josh to add you.',
  },
  off: { title: 'Your access is turned off', text: 'Ask Michael or Josh if you think this is a mistake.' },
  role: { title: 'Not available to your role', text: 'This part of the app is for owners. Head back home.' },
};

app.get('/no-access', (c) => {
  const why = WHY[c.req.query('why') ?? ''] ?? WHY.signin;
  return c.html(
    <BarePage title={why.title} appName={c.env.APP_NAME} orgName={c.env.ORG_NAME} mode={c.get('mode')}>
      <h1 class="serif">{why.title}</h1>
      <p>{why.text}</p>
      <a class="btn" href="/">
        Back to home
      </a>
    </BarePage>,
    c.req.query('why') === 'role' ? 403 : 401,
  );
});

app.get('/healthz', (c) => c.text('ok'));

// ---------- Everything below needs a signed-in person on the list ----------

app.use('*', requireUser);

// '/' (the Shows board) and /shows/:id are Next.js pages now: app/page.tsx and app/shows/.

// '/help' and its guides are Next.js pages now: app/help/ (the guides are in components/help.tsx).

app.route('/admin', admin);
app.route('/deals', deals);
app.route('/radar', radar);
app.route('/contacts', contacts);
app.route('/promo', promo);

app.notFound((c) => {
  const user = c.get('user');
  if (!user) return c.text('Not found', 404);
  c.status(404);
  return render(
    c,
    { title: 'Not here' },
    <Card>
      <p>There’s nothing at this address, or it isn’t yours to see.</p>
      <a class="btn" href="/">
        Back to home
      </a>
    </Card>,
  );
});

app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  console.error(err);
  return c.text('Something went wrong. It has been logged; try again in a moment.', 500);
});

// The Next.js app (app/) hands every page it hasn't taken over yet to this Hono app.
// See docs/CODEBASE.md, "How the move to Next.js works".
export { app };

// The nightly backup. custom-worker.ts calls this on the schedule in wrangler.jsonc
// ("triggers"), once nightly backups are switched on.
export async function scheduled(_event: ScheduledController, env: AppEnv['Bindings'], ctx: ExecutionContext) {
  ctx.waitUntil(nightlyBackup(env).then(() => undefined));
}
