// Message templates for Contacts: the wording (edited in Admin › Messages) and what fills it in on a contact's
// page. The app never sends anything: the page offers Copy and "open in your email" (public/js/messages.js).

import { unpack, type EventRow } from '../deals/store';
import { fmtDate } from '../format';

/** "Saturday, March 6": how a date reads in a message. */
const longDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
};
import * as M from '../../public/js/dealmath.js';

export type MessageTemplate = { id: number; name: string; for_kind: string; subject: string; body: string; sort: number; updated_by: string; updated_at: string };

/** The words that can go in curly brackets, with what each one is. Shown in Admin. */
export const PLACEHOLDERS: [string, string][] = [
  ['first_name', 'The contact’s first name (“there” for a venue or group with no person’s name)'],
  ['contact_name', 'The contact’s full name'],
  ['artist', 'The deal’s headliner, or the first artist the contact represents'],
  ['date', 'The show date, like Saturday, February 27'],
  ['venue', 'The venue'],
  ['city', 'The city'],
  ['capacity', 'Tickets at a sellout'],
  ['offer', 'The headliner’s deal, like $2,500 vs 85% of net'],
  ['my_name', 'Your name'],
  ['my_org', 'SONSOFCRISIS (the org name)'],
];

export const FOR_KINDS: [string, string][] = [
  ['any', 'Anyone'],
  ['agent', 'Agents and managers'],
  ['venue', 'Venues'],
  ['artist', 'Artists'],
  ['press', 'Press'],
];

export async function loadMessageTemplates(db: D1Database): Promise<MessageTemplate[]> {
  return (await db.prepare('SELECT * FROM message_templates ORDER BY sort, id').all<MessageTemplate>()).results;
}

export type MessageDeal = { id: number; label: string; artist: string; date: string; venue: string; city: string; capacity: string; offer: string; agents: string[] };

/** Each live deal, with the words a message can take from it. */
export async function loadMessageDeals(db: D1Database): Promise<MessageDeal[]> {
  const rows = (await db.prepare("SELECT * FROM events WHERE status != 'cancelled' ORDER BY date DESC, id DESC LIMIT 40").all<EventRow>()).results;
  return rows.map((r) => {
    const d = unpack(r);
    const lead = d.artists[M.leadIndex(d)];
    const cap = d.capacity || d.tiers.reduce((s, t) => s + (Number(t.qty) || 0), 0);
    return {
      id: d.id,
      label: [d.name || 'Untitled event', d.date && fmtDate(d.date)].filter(Boolean).join(' · '),
      artist: lead?.name || d.artist || '',
      date: d.date ? longDate(d.date) : '',
      venue: d.venue_name,
      city: d.city,
      capacity: cap ? String(cap) : '',
      offer: lead && (lead.fee || lead.pct) ? M.artistDeal(lead) : '',
      agents: d.artists.flatMap((a) => [a.agent_name, a.agent_email]).map((s) => s.trim().toLowerCase()).filter(Boolean),
    };
  });
}
