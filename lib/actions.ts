// How a save (or a download) is answered: the same checks, in the same order, that the old Hono app's
// middleware did, and a small `c` with the few things the save code uses (env, req, redirect, notFound,
// body, get('user')) so each save's logic reads exactly as it did.
//
// Order, as before: (1) the save check: a form post must come from the app's own pages (Origin matches Host,
// or Sec-Fetch-Site says same-origin), else 403; (2) sign in, else off to /no-access; (3) the role must have
// the capability, else /no-access?why=role.

import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { Bindings, Person } from './types';
import { signIn } from './auth';
import { can, type Capability } from './roles';
import { guestMay, type ShowNeed } from './showGate';
import type { Undo } from './flash';

export type Ctx = {
  env: Bindings;
  req: {
    raw: Request;
    url: string;
    formData(): Promise<FormData>;
    param(name: string): string;
    query(name: string): string | undefined;
    header(name: string): string | undefined;
  };
  get(key: 'user'): Person;
  redirect(location: string, status?: 301 | 302 | 303 | 307 | 308): Response;
  /** "Not here": sends the browser to an address with nothing at it, so Next.js draws its own Not here page (404). */
  notFound(): Response;
  body(data: string, status?: number, headers?: Record<string, string>): Response;
  /** Set-Cookie lines to add to whatever is returned (the one-time message). */
  cookies: string[];
};

const FORMISH = /^\b(application\/x-www-form-urlencoded|multipart\/form-data|text\/(?:plain|ping))\b/i;

/** The same rule as the old Hono csrf(): form-like POSTs must be same-origin. */
export function sameOriginOk(req: Request): boolean {
  if (/^(GET|HEAD|OPTIONS)$/.test(req.method)) return true;
  if (!FORMISH.test(req.headers.get('content-type') || 'text/plain')) return true;
  if (req.headers.get('sec-fetch-site') === 'same-origin') return true;
  const origin = req.headers.get('origin');
  if (origin === null) return false;
  return origin === `${new URL(req.url).protocol}//${req.headers.get('host') ?? new URL(req.url).host}`;
}

type Params = { params: Promise<Record<string, string | string[]>> };
type Handler = (c: Ctx) => Response | Promise<Response>;

/**
 * Wraps a save (or download) in the checks above. `ids` names route parts that must be digits
 * (the old Hono `:id{[0-9]+}`); anything else is "Not here".
 */
export function act(cap: Capability, handler: Handler, ids: string[] = [], show?: ShowNeed) {
  return async (req: Request, { params }: Params): Promise<Response> => {
    if (!sameOriginOk(req)) return new Response('Forbidden', { status: 403 });
    const { env, ctx } = await getCloudflareContext({ async: true });
    const e = env as unknown as Bindings;
    const r = await signIn(req, e, (p) => ctx.waitUntil(p));
    if ('why' in r) return go(`/no-access?why=${r.why}`, 302);
    const p = (await params) ?? {}; // routes with no [parts] get no params
    const param = (n: string) => String(Array.isArray(p[n]) ? (p[n] as string[]).join('/') : (p[n] ?? ''));
    if (!can(r.person.role, cap)) {
      // A partner may reach a few show routes (`show`), only for shows they're on. Everyone else: not allowed.
      const id = param('id');
      if (!show || cap !== 'tools' || !/^[0-9]+$/.test(id)) return go('/no-access?why=role', 302);
      if (!(await guestMay(e, r.person, Number(id), show))) return go('/no-access?why=show', 302);
    }
    for (const n of ids) if (!/^[0-9]+$/.test(param(n))) return go('/not-here', 303);

    const url = new URL(req.url);
    const host = req.headers.get('host');
    if (host) url.host = host; // `next dev` reports every address as localhost
    const cookies: string[] = [];
    const c: Ctx = {
      env: e,
      req: {
        raw: req,
        url: url.href,
        formData: () => req.formData(),
        param,
        query: (n) => url.searchParams.get(n) ?? undefined,
        header: (n) => req.headers.get(n) ?? undefined,
      },
      get: () => r.person,
      redirect: (loc, status = 302) => go(loc, status),
      notFound: () => go('/not-here', 303),
      body: (data, status = 200, headers = {}) => new Response(data, { status, headers }),
      cookies,
    };
    let res: Response;
    try {
      res = await handler(c);
    } catch (err) {
      console.error(err);
      return new Response('Something went wrong. It has been logged; try again in a moment.', { status: 500 });
    }
    for (const line of cookies) res.headers.append('Set-Cookie', line);
    return res;
  };
}

/** A redirect with a plain relative Location, as the old Hono app sent it. */
function go(location: string, status: number): Response {
  return new Response(null, { status, headers: { Location: location } });
}

/** Show a message on the next page (after a save and redirect). Same cookie as before: `flash`, 60 seconds. */
export function flash(c: Ctx, kind: 'ok' | 'err', text: string, extra: { field?: string; undo?: Undo } = {}) {
  const value = encodeURIComponent(JSON.stringify({ kind, text, ...extra }));
  const secure = new URL(c.req.url).protocol === 'https:';
  c.cookies.push(`flash=${value}; Max-Age=60; Path=/; HttpOnly;${secure ? ' Secure;' : ''} SameSite=Lax`);
}
