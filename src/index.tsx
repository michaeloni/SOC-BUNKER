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
import { can, ROLE_INFO } from './lib/roles';
import { render } from './lib/page';
import { BarePage } from './views/layout';
import { Card } from './views/parts';
import admin from './admin';
import radar from './radar';
import contacts from './contacts';
import promo from './promo';
import deals from './deals';
import shows, { ShowsBoard } from './shows';
import { nightlyBackup } from './admin/data';
import { HELP } from './help/pages';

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

app.get('/', async (c) => {
  const user = c.get('user');
  const first = (user.name || user.email).split(/[\s@]/)[0];
  // Crew and owners get the board of every show; other roles keep the simple welcome.
  if (can(user.role, 'tools'))
    return render(
      c,
      {
        title: 'Shows',
        nav: 'home',
        help: {
          title: 'Shows',
          guide: '/help/shows',
          body: (
            <>
              <p>Every show, in five steps: Spotted, Offer, Booked, Promo and Settled. Each card says the one next thing to do.</p>
              <p>Open a show to see its radar date, deal, promo and people together. The tools are still in the menu.</p>
            </>
          ),
        },
      },
      await ShowsBoard({ db: c.env.DB, first }),
    );
  const tools = [
    { name: 'Deal Desk', text: 'Offers and settlements for every show.', href: '/deals' },
    { name: 'Tour radar', text: 'Who is touring near Austin and when to make an offer.', href: '/radar' },
    { name: 'Contacts', text: 'Agents, venues and collectives, and who has gone quiet.', href: '/contacts' },
    { name: 'Promo kit', text: 'Tracking links, flyers, captions and timelines.', href: '/promo' },
  ];
  return render(
    c,
    {
      title: `Hey ${first}`,
      nav: 'home',
      help: {
        title: 'Home',
        guide: '/help/getting-started',
        body: (
          <>
            <p>Your starting point. Each tool gets a card here as it arrives.</p>
            <p>Use the menu to move around, and the ? button on any screen for help with it.</p>
          </>
        ),
      },
    },
    <>
      <p class="lead">
        Welcome to {c.env.APP_NAME}, the {c.env.ORG_NAME} tools. You’re signed in as {ROLE_INFO[user.role].label.toLowerCase()}.
      </p>
      <div class="bento">
        {tools.map((t) => (
          <Card
            title={t.name}
            class="span-6 tool-card"
            action={'href' in t && t.href ? <a class="btn pri" href={t.href}>Open</a> : <span class="pill p-out">Soon</span>}
          >
            <p>{t.text}</p>
          </Card>
        ))}
        {can(user.role, 'admin') && (
          <Card title="Admin" class="span-12" action={<a class="btn pri" href="/admin">Open admin</a>}>
            <p>People, shared settings, the change log, and downloads.</p>
          </Card>
        )}
      </div>
    </>,
  );
});

app.get('/help', (c) => {
  const user = c.get('user');
  const pages = HELP.filter((p) => !p.needs || can(user.role, p.needs));
  const sections = [...new Set(pages.map((p) => p.section))];
  return render(
    c,
    {
      title: 'Help',
      nav: 'help',
      help: { title: 'Help center', body: <p>Guides for every part of the app. Each screen’s ? button links to its guide.</p> },
    },
    <div class="stack">
      {sections.map((s) => (
        <section>
          <h2 class="section-title serif">{s}</h2>
          <div class="grid">
            {pages
              .filter((p) => p.section === s)
              .map((p) => (
                <a class="card link-card" href={`/help/${p.slug}`}>
                  <b>{p.title}</b>
                  <p>{p.summary}</p>
                </a>
              ))}
          </div>
        </section>
      ))}
    </div>,
  );
});

app.get('/help/:slug{.+}', (c) => {
  const user = c.get('user');
  const page = HELP.find((p) => p.slug === c.req.param('slug'));
  if (!page || (page.needs && !can(user.role, page.needs))) return c.notFound();
  return render(
    c,
    { title: page.title, nav: 'help' },
    <article class="card prose help-article">
      <p class="crumbs">
        <a href="/help">Help</a> · {page.section}
      </p>
      {page.body()}
    </article>,
  );
});

app.route('/admin', admin);
app.route('/deals', deals);
app.route('/radar', radar);
app.route('/contacts', contacts);
app.route('/promo', promo);
app.route('/shows', shows);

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
