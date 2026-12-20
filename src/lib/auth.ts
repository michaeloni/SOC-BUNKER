// Lock 1 is Cloudflare Access, in front of the app: strangers never reach it.
// Lock 2 is here: we check Access's signed token, then look the person up in
// the People list and stop anyone who isn't on it or has been turned off.

import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv, Bindings, Person } from './types';
import { can, type Capability } from './roles';
import { logChange } from './db';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function isLocalhost(url: string): boolean {
  const host = new URL(url).hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

/** Returns the signed-in email, or null if the request isn't signed in. */
export async function signedInEmail(req: Request, env: Bindings): Promise<string | null> {
  // Local development only: Access isn't in front of your PC.
  if (env.DEV_USER_EMAIL && isLocalhost(req.url)) return env.DEV_USER_EMAIL.toLowerCase();

  const token = req.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return null;

  const issuer = `https://${env.ACCESS_TEAM_DOMAIN}.cloudflareaccess.com`;
  let jwks = jwksCache.get(issuer);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksCache.set(issuer, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: env.ACCESS_AUD });
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
    return email;
  } catch {
    return null;
  }
}

export type SignIn = { person: Person } | { why: 'signin' | 'notlisted' | 'off' };

/**
 * Who is this request? Checks Access, then the People list. Shared by the Hono pages
 * (requireUser below) and the Next.js pages (lib/session.ts).
 */
export async function signIn(req: Request, env: Bindings, waitUntil: (p: Promise<unknown>) => void): Promise<SignIn> {
  const email = await signedInEmail(req, env);
  if (!email) return { why: 'signin' };

  const db = env.DB;
  let person = await db.prepare('SELECT * FROM people WHERE email = ?').bind(email).first<Person>();

  // First run: while the app has no owners, the bootstrap emails become owners.
  if (!person) {
    const boot = (env.BOOTSTRAP_OWNERS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const owners = await db.prepare("SELECT COUNT(*) AS n FROM people WHERE role = 'owner'").first<{ n: number }>();
    if (boot.includes(email) && (owners?.n ?? 0) < boot.length) {
      await db
        .prepare("INSERT INTO people (email, role, invited_by) VALUES (?, 'owner', 'bootstrap')")
        .bind(email)
        .run();
      await logChange(db, {
        actor: 'system',
        tool: 'admin',
        entity: 'person',
        entityId: email,
        action: 'create',
        summary: `${email} added as owner on first sign-in (bootstrap list)`,
      });
      person = await db.prepare('SELECT * FROM people WHERE email = ?').bind(email).first<Person>();
    }
  }

  if (!person) return { why: 'notlisted' };
  if (!person.active) return { why: 'off' };

  // Note when they were last here (at most once every 10 minutes).
  const last = person.last_seen_at ? Date.parse(person.last_seen_at) : 0;
  if (Date.now() - last > 10 * 60 * 1000) {
    waitUntil(db.prepare("UPDATE people SET last_seen_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?").bind(person.id).run());
  }
  return { person };
}

/** Signs the person in, or shows the "not on the list" page. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const r = await signIn(c.req.raw, c.env, (p) => c.executionCtx.waitUntil(p));
  if ('why' in r) return c.redirect(`/no-access?why=${r.why}`);
  c.set('user', r.person);
  await next();
};

/** Stops the request unless the person's role has this capability. */
export function requireCap(cap: Capability): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user || !can(user.role, cap)) return c.redirect('/no-access?why=role');
    await next();
  };
}
