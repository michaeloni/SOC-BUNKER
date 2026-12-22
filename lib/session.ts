// The Next.js side's one door to Cloudflare and to sign-in.
// Pages call these; nothing else in app/ reads bindings, cookies or headers for these jobs.

import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { Bindings, Person } from './types';
import { signIn } from './auth';
import { can, type Capability } from './roles';
import { parseFlash } from './flash';
import { guestMay, type ShowNeed } from './showGate';
import type { Flash } from './flash';

/** Cloudflare's bindings (DB, settings) and the request's context. */
export const cf = cache(async () => {
  const { env, ctx } = await getCloudflareContext({ async: true });
  return { env: env as unknown as Bindings, ctx };
});

/** Dark or light, from the soc-mode cookie the sun/moon button sets. */
export async function getMode(): Promise<'dark' | 'light'> {
  return (await cookies()).get('soc-mode')?.value === 'light' ? 'light' : 'dark';
}

/** The signed-in person (Access, then the People list), or off to the "no access" page. */
export const currentUser = cache(async (): Promise<Person> => {
  const { env, ctx } = await cf();
  const h = await headers();
  const host = h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? 'http';
  const req = new Request(`${proto}://${host}/`, { headers: new Headers(h) });
  const r = await signIn(req, env, (p) => ctx.waitUntil(p));
  if ('why' in r) redirect(`/no-access?why=${r.why}`);
  return r.person;
});

/** The signed-in person, if their role has this capability. */
export async function requireCap(cap: Capability): Promise<Person> {
  const user = await currentUser();
  if (!can(user.role, cap)) redirect('/no-access?why=role');
  return user;
}

/** The signed-in person, if they may do `need` on this show (owners and crew always may; see lib/showGate.ts). */
export async function requireShow(eventId: number, need: ShowNeed): Promise<Person> {
  const user = await currentUser();
  const { env } = await cf();
  if (!(await guestMay(env, user, eventId, need))) redirect('/no-access?why=show');
  return user;
}

/** "Shows · BUNKER": the browser tab title for a page. */
export async function pageTitle(title: string): Promise<{ absolute: string }> {
  const { env } = await cf();
  return { absolute: `${title} · ${env.APP_NAME}` };
}

/** The nonce for this page's scripts (set by lib/security.ts). */
export async function getNonce(): Promise<string | undefined> {
  return (await headers()).get('x-nonce') ?? undefined;
}

/**
 * The one-time message after a save, set by the saves. A page can't delete a cookie, so
 * lib/security.ts clears it on the way out (not under `npm run dev`, where it lingers 60 seconds).
 */
export async function takeFlash(): Promise<Flash> {
  const raw = (await cookies()).get('flash')?.value;
  if (!raw) return null;
  return parseFlash(raw) ?? parseFlash(safeDecode(raw));
}
const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
