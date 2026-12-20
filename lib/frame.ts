// What every Next.js page hands to <Shell>: names, the signed-in person, colour mode.

import { cf, getMode, requireCap } from './session';
import type { Capability } from '../src/lib/roles';

export async function frame(cap: Capability) {
  const [user, mode, { env }] = await Promise.all([requireCap(cap), getMode(), cf()]);
  return { user, mode, appName: env.APP_NAME, orgName: env.ORG_NAME, db: env.DB };
}
