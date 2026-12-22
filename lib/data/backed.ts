// A backer's own view of the shows they put money into (app/backed and the home page for backers).
// Built only from their own backer line: other backers, the SOC Fund, artist fees and costs never leave the server.
// The show's profit is included only when their payout is a share of it (Michael's rule, 2026-12-22).

import * as M from '../../public/js/dealmath.js';
import { FUND, getDeal, type Backer, type Deal } from '../deals/store';
import { fmtDate } from '../format';
import { backerLine, guestLoginsOn } from '../showGate';
import type { Bindings, Person } from '../types';

export type Level = { label: string; short: string; profit: number; back: number; share: number; total: number; mid: boolean };

export type BackedShow = {
  id: number;
  name: string;
  when: string;
  venue: string;
  state: 'coming' | 'settled' | 'cancelled' | 'missing';
  amount: number;
  termsShort: string;
  termsSentence: string;
  /** Their payout depends on the show's profit, so the profit may be shown. */
  profitShare: boolean;
  levels: Level[];
  low: number;
  high: number;
  paid: { back: number; gain: number; total: number } | null;
  settledOn: string;
};

/** The backer line on a deal that belongs to them, by name (never the SOC Fund). */
export function lineIndex(d: Deal, line: string): number {
  return d.backers.findIndex((b: Backer) => !b.pool && b.name !== FUND && b.name.trim() === line.trim());
}

const LEVELS: [number, string, string][] = [
  [0.5, 'Half the tickets', 'Half'],
  [0.75, 'Three quarters', '¾'],
  [1, 'Sold out', 'Sold out'],
];

/** One show, as this backer may see it. Null if they aren't a backer on it (or guest logins are off). */
export async function backedShow(env: Bindings, person: Person, eventId: number): Promise<BackedShow | null> {
  const line = await backerLine(env, person, eventId);
  if (line === null) return null;
  const d = await getDeal(env.DB, eventId);
  if (!d) return null;
  const i = lineIndex(d, line);
  const base = { id: d.id, name: d.name || 'Untitled show', when: d.date ? fmtDate(d.date) : 'Date to be set', venue: d.venue_name };
  if (i < 0) {
    // Their line was renamed or removed on the deal: show nothing rather than a wrong number.
    return { ...base, state: 'missing', amount: 0, termsShort: '', termsSentence: '', profitShare: false, levels: [], low: 0, high: 0, paid: null, settledOn: '' };
  }
  const b = d.backers[i];
  const poolShares = !!d.pool_shares;
  const profitShare = b.kind === 'pct' || b.kind === 'pro';
  const levels = LEVELS.map(([f, label, short]) => {
    const profit = M.profitAtShare(d, f);
    const p = M.waterfall(d, profit)[i];
    return { label, short, profit, back: p.back, share: p.gain, total: p.total, mid: f === 0.75 };
  });
  const totals = levels.map((l) => l.total);
  const settled = d.status === 'settled';
  return {
    ...base,
    state: settled ? 'settled' : d.status === 'cancelled' ? 'cancelled' : 'coming',
    amount: b.amount,
    termsShort: M.dealShort(b, poolShares),
    termsSentence: youSentence(b),
    profitShare,
    levels,
    low: Math.min(...totals),
    high: Math.max(...totals),
    paid: settled ? M.settle(d).payouts[i] : null,
    settledOn: settled && d.settled_at ? fmtDate(d.settled_at.slice(0, 10)) : '',
  };
}

/** M.dealSentence, said to the backer ("you"). Keep the two in step. */
function youSentence(b: Backer): string {
  const get =
    b.kind === 'pct' ? `${M.num(b.value)}% of the profit` : b.kind === 'fixed' ? `a ${M.num(b.value)}% return on your money` : b.kind === 'flat' ? `a ${M.money(b.value)} bonus` : 'a share of the profit in line with the money you put in';
  const cap = M.num(b.max) > 0 ? ` Your profit is capped at ${M.money(b.max)}.` : '';
  const min = M.num(b.min) > 0 ? ` You get at least ${M.money(b.min)} profit if there is any.` : '';
  const risk = b.risk === 'first' ? ' You get your money back before the SOC Fund.' : ' If the night loses money, you share the loss in line with what you put in.';
  return `You put in ${M.money(b.amount)} and get your money back plus ${get}.${cap}${min}${risk}`;
}

/** Every show this backer is on, newest first. */
export async function backedShows(env: Bindings, person: Person): Promise<BackedShow[]> {
  if (person.role !== 'backer' || !guestLoginsOn(env)) return [];
  const rows = await env.DB.prepare(
    "SELECT a.event_id FROM show_access a JOIN events e ON e.id = a.event_id WHERE a.email = ? AND a.part = 'backer' ORDER BY e.date DESC, e.id DESC",
  )
    .bind(person.email)
    .all<{ event_id: number }>();
  const shows = await Promise.all(rows.results.map((r) => backedShow(env, person, r.event_id)));
  return shows.filter((s): s is BackedShow => s !== null);
}
