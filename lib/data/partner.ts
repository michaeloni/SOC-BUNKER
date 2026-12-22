// A partner's own view of a show they share (app/partner and the home page for partners): the offer, the
// settlement and their split. Backers appear only as a total; nothing here names a backer or their amount.

import * as M from '../../public/js/dealmath.js';
import { getDeal } from '../deals/store';
import { fmtDate } from '../format';
import { guestLoginsOn, guestMay } from '../showGate';
import { partnerAmounts, splitWords, type Split } from '../partnerSplit';
import type { Bindings, Person } from '../types';

type Row = Split & { can_edit: number };

export async function partnerShow(env: Bindings, person: Person, eventId: number) {
  if (person.role !== 'partner' || !(await guestMay(env, person, eventId, 'show-view'))) return null;
  const [d, mine, all] = await Promise.all([
    getDeal(env.DB, eventId),
    env.DB.prepare("SELECT id, split_kind, split_value, can_edit FROM show_access WHERE event_id = ? AND email = ? AND part = 'partner'")
      .bind(eventId, person.email)
      .first<Row>(),
    env.DB.prepare("SELECT id, split_kind, split_value FROM show_access WHERE event_id = ? AND part = 'partner'").bind(eventId).all<Split>(),
  ]);
  if (!d || !mine) return null;
  const splits = all.results;
  const mineAt = (profit: number) => partnerAmounts(d, profit, splits).get(mine.id) ?? 0;
  const sell = M.run(d);
  const be = M.breakEven(d);
  const settled = d.status === 'settled';
  const s = settled ? M.settle(d) : null;
  return {
    id: d.id,
    name: d.name || 'Untitled show',
    when: d.date ? fmtDate(d.date) : 'Date to be set',
    venue: d.venue_name,
    meta: [d.capacity ? `${d.capacity} cap` : '', d.age_policy].filter(Boolean).join(' · '),
    status: d.status,
    settledOn: settled && d.settled_at ? fmtDate(d.settled_at.slice(0, 10)) : '',
    canEdit: mine.can_edit === 1,
    split: { kind: mine.split_kind, value: mine.split_value, words: splitWords(mine) },
    offer: {
      lineup: M.artistsOf(d).map((a: { name: string; role: string }) => ({ name: a.name || 'Artist to be named', role: a.role, deal: M.artistDeal(a) })),
      tiers: d.tiers.map((t) => ({ name: t.name, qty: t.qty, price: t.price })),
      costs: d.costs.map((c) => ({ name: c.name, budget: c.budget })),
      costTotal: d.costs.reduce((t, c) => t + (Number(c.budget) || 0), 0),
      feePct: d.ticket_fee_pct,
      backersIn: d.backers.reduce((t, b) => t + (Number(b.amount) || 0), 0),
      breakEven: be,
      capacity: sell.qty,
      sellout: mineAt(sell.profit),
    },
    settlement: s
      ? { sold: s.qty, of: sell.qty, gross: s.gross, tax: s.tax, costs: s.cost, artists: s.artist, venueOwes: s.venueOwes, profit: s.profit, yours: mineAt(s.profit) }
      : null,
  };
}
export type PartnerShow = NonNullable<Awaited<ReturnType<typeof partnerShow>>>;

/** Every show this partner is on, newest first. */
export async function partnerShows(env: Bindings, person: Person): Promise<PartnerShow[]> {
  if (person.role !== 'partner' || !guestLoginsOn(env)) return [];
  const rows = await env.DB.prepare(
    "SELECT a.event_id FROM show_access a JOIN events e ON e.id = a.event_id WHERE a.email = ? AND a.part = 'partner' ORDER BY e.date DESC, e.id DESC",
  )
    .bind(person.email)
    .all<{ event_id: number }>();
  const shows = await Promise.all(rows.results.map((r) => partnerShow(env, person, r.event_id)));
  return shows.filter((s): s is PartnerShow => s !== null);
}
