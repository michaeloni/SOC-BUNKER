// The per-show lock for partners and backers (step 2 of their logins; plan in docs/HANDOFF.md).
// Owners and crew see every show. A partner or backer gets into a show's pages only if they're on its
// "Partners and backers" list (show_access) AND guest logins are on. Guest logins are off until step 5:
// they turn on only where the GUEST_LOGINS setting is "on" (never set online yet; tests set it on a PC).
// Every show page, save and download that a guest could ever reach goes through guestMay() or, for a backer's
// own pages (app/backed), backerLine() on the server.

import type { Bindings, Person } from './types';
import { can } from './roles';

/** What a guest can be let into: their show page (app/partner), the promo kit, promo saves. Everything else is owners and crew only. */
export type ShowNeed = 'show-view' | 'promo-view' | 'promo-edit';

export const guestLoginsOn = (env: Pick<Bindings, 'GUEST_LOGINS'>) => env.GUEST_LOGINS === 'on';

type Access = { part: 'partner' | 'backer'; can_edit: number };

/** May this person do `need` on this show? Owners and crew always may. */
export async function guestMay(env: Bindings, person: Person, eventId: number, need: ShowNeed): Promise<boolean> {
  if (can(person.role, 'tools')) return true;
  if (!guestLoginsOn(env) || !Number.isSafeInteger(eventId)) return false;
  // The role must match the list too: a backer row never opens partner pages, whatever the person's role.
  if (person.role !== 'partner') return false;
  const a = await env.DB.prepare('SELECT part, can_edit FROM show_access WHERE event_id = ? AND email = ?')
    .bind(eventId, person.email)
    .first<Access>();
  if (!a || a.part !== 'partner') return false;
  if (need === 'promo-view' || need === 'show-view') return true;
  return need === 'promo-edit' && a.can_edit === 1;
}

/**
 * A backer's own line on a show, or null. Only for someone whose role is backer, listed on that show as a backer,
 * with guest logins on. Owners and crew use the Deal Desk instead, so they get null here too.
 */
export async function backerLine(env: Bindings, person: Person, eventId: number): Promise<string | null> {
  if (person.role !== 'backer' || !guestLoginsOn(env) || !Number.isSafeInteger(eventId)) return null;
  const a = await env.DB.prepare("SELECT backer_line FROM show_access WHERE event_id = ? AND email = ? AND part = 'backer'")
    .bind(eventId, person.email)
    .first<{ backer_line: string }>();
  return a ? a.backer_line : null;
}
