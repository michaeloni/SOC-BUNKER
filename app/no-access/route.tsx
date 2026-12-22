// The page for people who aren't signed in or aren't allowed (the reason is ?why=). Public: no sign-in needed.
// A route handler, not a page, so it can answer 401 or 403 as it always has. It's a whole bare document
// (no menu, no scripts), written out with react-dom/server.edge.

import { renderToStaticMarkup } from 'react-dom/server.edge';
import { cf } from '../../lib/session';
import { APP_VERSION } from '../../lib/whats-new';

export const dynamic = 'force-dynamic';

const WHY: Record<string, { title: string; text: string }> = {
  signin: { title: 'Sign in first', text: 'This page is behind the SONSOFCRISIS login. Open the app’s address again to sign in.' },
  notlisted: {
    title: 'You’re not on the list',
    text: 'You signed in, but this address hasn’t been added yet. Ask Michael or Josh to add you.',
  },
  off: { title: 'Your access is turned off', text: 'Ask Michael or Josh if you think this is a mistake.' },
  role: { title: 'Not available to your role', text: 'This part of the app is for owners. Head back home.' },
  show: { title: 'Not one of your shows', text: 'You can only open the shows you’ve been added to. Head back home.' },
};

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('why') ?? '';
  const why = WHY[q] ?? WHY.signin;
  const { env } = await cf();
  const mode = /(^|;\s*)soc-mode=light/.test(req.headers.get('cookie') ?? '') ? 'light' : 'dark';
  const page = (
    <html lang="en" data-mode={mode}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>{`${why.title} · ${env.APP_NAME}`}</title>
        <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Archivo:wdth,wght@125,800&display=swap" />
        <link rel="stylesheet" href={`/css/app.css?v=${APP_VERSION}`} />
      </head>
      <body>
        <main className="bare">
          <a className="brand" href="/" aria-label={`${env.ORG_NAME} ${env.APP_NAME}, home`}>
            <span className="logo" aria-hidden="true"></span>
            <span className="brand-text">
              <span className="org">{env.ORG_NAME}</span>
              <span className="app-name">{env.APP_NAME}</span>
            </span>
          </a>
          <div className="card bare-card">
            <h1 className="serif">{why.title}</h1>
            <p>{why.text}</p>
            <a className="btn" href="/">
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
  return new Response('<!DOCTYPE html>' + renderToStaticMarkup(page), {
    status: q === 'role' || q === 'show' ? 403 : 401,
    headers: { 'content-type': 'text/html; charset=UTF-8' },
  });
}
