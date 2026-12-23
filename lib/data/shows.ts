// Shows: the data behind the board, each show's page and the trail in each tool.
// A show is a Deal Desk event; around it hang its radar date (radar_dates.event_id), its promo
// kit (promo.event_id) and its people (the agent who covers the artist, street team links,
// contact notes tagged with the show). No markup here: app/ draws it, and so does the
// trail (components/trail.tsx).

import { fmtDate } from '../format';
import { STATUS_INFO, unpack, type EventRow, type Status } from '../deals/store';
import * as M from '../../public/js/dealmath.js';
import { coverage, loadDates, radarRules } from './radar';
import { FLAG_INFO, addDays, flagsFor, todayCentral, type FlagKey } from '../radar/flags';

export type Stage = 'spotted' | 'offer' | 'booked' | 'promo' | 'settled';
export const STAGES: { key: Stage; label: string; empty: string }[] = [
  { key: 'spotted', label: 'Spotted', empty: 'Dates from the Touring near us worth an offer show up here.' },
  { key: 'offer', label: 'Offer', empty: 'Shows with an offer being made.' },
  { key: 'booked', label: 'Booked', empty: 'Shows land here once the offer is locked.' },
  { key: 'promo', label: 'Promo', empty: 'Booked shows that are announced and selling.' },
  { key: 'settled', label: 'Settled', empty: 'Shows that are done and paid out.' },
];
export const STAGE_INDEX: Record<Stage, number> = { spotted: 0, offer: 1, booked: 2, promo: 3, settled: 4 };

export type ShowRow = Pick<EventRow, 'id' | 'name' | 'artist' | 'follows' | 'date' | 'city' | 'venue_name' | 'status' | 'is_sample' | 'own_show'> & {
  /** 1 once something has been done in the promo kit (opening it alone doesn't count). */
  promo: number;
  announced: number | null;
  ticket_url: string | null;
  slug: string | null;
  radar_id: number | null;
};

export const SHOW_SQL = `SELECT e.id, e.name, e.artist, e.follows, e.date, e.city, e.venue_name, e.status, e.is_sample, e.own_show,
    (p.event_id IS NOT NULL AND (p.ticket_url != '' OR p.announced = 1
      OR EXISTS (SELECT 1 FROM promo_links l WHERE l.event_id = e.id)
      OR EXISTS (SELECT 1 FROM promo_checks k WHERE k.event_id = e.id))) AS promo, p.announced, p.ticket_url, p.slug,
    (SELECT r.id FROM radar_dates r WHERE r.event_id = e.id ORDER BY r.id LIMIT 1) AS radar_id
  FROM events e LEFT JOIN promo p ON p.event_id = e.id`;

export function getShow(db: D1Database, id: number) {
  return db.prepare(`${SHOW_SQL} WHERE e.id = ?`).bind(id).first<ShowRow>();
}

/** Which of the five steps a show is on. Cancelled shows are on none. */
export function stageOf(s: { status: Status; announced: number | null }): Stage | null {
  if (s.status === 'cancelled') return null;
  if (s.status === 'settled') return 'settled';
  if (s.status === 'locked') return s.announced ? 'promo' : 'booked';
  return 'offer';
}

export type Agent = { id: number; name: string; org: string; unconfirmed: number } | undefined;

/** The one next thing to do for a show, in plain words. */
export function nextStep(s: ShowRow, agent: Agent, today: string): string {
  const past = !!s.date && s.date < today;
  if (s.own_show && (s.status === 'draft' || s.status === 'sent')) return 'Lock the plan when the lineup and budget are set';
  switch (s.status) {
    case 'draft':
      if (!agent) return `Find who represents ${s.artist || 'the artist'}`;
      return `Offer is a draft: send it to ${agent.name}`;
    case 'sent':
      return `Waiting on ${agent?.name ?? 'the agent'}. Lock the offer when they agree`;
    case 'locked':
      if (past) return 'Settle the night';
      if (!s.announced) return s.ticket_url ? 'Announce it in the Promo kit' : 'Add the ticket link, then announce';
      return s.date ? `${daysBetween(today, s.date)} days to go` : 'Selling';
    case 'settled':
      return 'Statements ready';
    default:
      return '';
  }
}

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
export const shortDate = (iso: string) => (iso ? fmtDate(iso).replace(/^\w+, /, '') : 'Date TBC');

// ---------- The board ----------

export type BoardCard = { href: string; title: string; meta: string; next: string; stage: Stage; tag?: string };
export type Board = { cols: Record<Stage, BoardCard[]>; cancelled: number; total: number };

export async function loadBoard(db: D1Database): Promise<Board> {
  const today = todayCentral();
  const [shows, dates, rules, cover] = await Promise.all([
    db.prepare(`${SHOW_SQL} ORDER BY e.date`).all<ShowRow>(),
    loadDates(db),
    radarRules(db),
    coverage(db),
  ]);
  const cols: Record<Stage, BoardCard[]> = { spotted: [], offer: [], booked: [], promo: [], settled: [] };
  // Spotted: open radar dates still worth an offer.
  const worth: FlagKey[] = ['act', 'late', 'coming', 'sxsw', 'texas-run'];
  for (const d of dates) {
    if (d.status !== 'open') continue;
    const flags = flagsFor(d, dates, today, rules);
    if (flags.includes('past')) continue;
    const f = worth.find((k) => flags.includes(k));
    if (!f) continue;
    const agent = cover.get(d.artist.toLowerCase());
    cols.spotted.push({
      href: `/radar/dates/${d.id}`,
      title: d.artist,
      meta: [shortDate(d.date), d.venue || d.city].filter(Boolean).join(' · '),
      next: f === 'act' ? (agent ? `Act now: offer to ${agent.name}` : 'Act now: find the agent') : FLAG_INFO[f].label,
      stage: 'spotted',
    });
  }
  let cancelled = 0;
  for (const s of shows.results) {
    const st = stageOf(s);
    if (!st) {
      cancelled++;
      continue;
    }
    // Settled shows more than 60 days old drop off the board (they stay in the Deal Desk).
    if (st === 'settled' && s.date && s.date < addDays(today, -60)) continue;
    cols[st].push({
      href: `/shows/${s.id}`,
      title: s.name || s.artist || 'Untitled show',
      meta: [s.date ? fmtDate(s.date) : 'Date TBC', s.venue_name || s.city.replace(/, TX$/, '')].filter(Boolean).join(' · '),
      next: nextStep(s, cover.get(s.artist.toLowerCase()), today),
      stage: st,
      tag: s.is_sample ? 'Practice' : undefined,
    });
  }
  cols.settled.reverse();
  const total = STAGES.reduce((n, x) => n + cols[x.key].length, 0);
  return { cols, cancelled, total };
}

// ---------- One show's page ----------

export type ShowPage = Awaited<ReturnType<typeof loadShowPage>>;

/** Everything the show page says, worked out once. Null when there's no such show. */
export async function loadShowPage(db: D1Database, id: number) {
  const s = await getShow(db, id);
  if (!s) return null;
  const today = todayCentral();
  const [ev, radar, cover, street, touches, rules, dates] = await Promise.all([
    db.prepare('SELECT * FROM events WHERE id = ?').bind(id).first<EventRow>(),
    s.radar_id
      ? db
          .prepare('SELECT * FROM radar_dates WHERE id = ?')
          .bind(s.radar_id)
          .first<{ id: number; date: string; venue: string; city: string; created_at: string; note: string; status: string }>()
      : null,
    coverage(db),
    db.prepare("SELECT label FROM promo_links WHERE event_id = ? AND kind = 'street' ORDER BY id").bind(id).all<{ label: string }>(),
    db.prepare('SELECT COUNT(*) AS n FROM contact_touches WHERE event_id = ?').bind(id).first<{ n: number }>(),
    radarRules(db),
    s.radar_id ? loadDates(db) : Promise.resolve([]),
  ]);
  const d = unpack(ev!);
  const stage = stageOf(s);
  const agent = cover.get(s.artist.toLowerCase());
  const r = M.run(d);
  const at = stage ? STAGE_INDEX[stage] : -1;
  const radarFlags = radar ? flagsFor(dates.find((x) => x.id === radar.id)!, dates, today, rules) : [];
  const past = !!s.date && s.date < today;

  const bill = M.artistsOf(d);
  const leadLine =
    d.guarantee && d.artist_pct
      ? `${M.money(d.guarantee)} vs ${d.artist_pct}% of net`
      : d.guarantee
        ? `${M.money(d.guarantee)} guarantee`
        : d.artist_pct
          ? `${d.artist_pct}% of net`
          : 'No terms yet';
  // A bill with several artists: the lead's terms, then how many more and what they cost at a sellout.
  const dealLine = bill.length > 1 ? `${leadLine} + ${bill.length - 1} more (${M.money(r.artist)} for all artists at a sellout)` : leadLine;
  const sold = M.run(d, { sold: true, costField: 'actual' });
  const tickets =
    s.status === 'settled'
      ? `Sold ${sold.qty} tickets, ${M.money(sold.gross)} gross. The statements have the final split`
      : d.tiers.length
        ? `${r.qty} tickets, ${M.money(r.gross)} gross. Net potential ${M.money(r.net)}`
        : 'No tickets yet';

  // Step captions, under the progress bar.
  const caption: Record<Stage, string> = {
    spotted: radar ? `On the radar since ${shortDate(radar.created_at.slice(0, 10))}` : 'Started in the Deal Desk',
    offer: s.status === 'draft' ? `Draft · ${dealLine}` : s.status === 'sent' ? 'Sent, waiting on the agent' : 'Agreed',
    booked: s.status === 'locked' || s.status === 'settled' ? 'Offer locked' : 'When the offer is locked',
    promo:
      s.status === 'settled'
        ? s.announced
          ? 'Done'
          : 'Skipped'
        : s.announced
          ? 'Announced and selling'
          : s.promo
            ? 'Kit started, not announced'
            : 'Links, captions, street team',
    settled: s.status === 'settled' ? 'Statements ready' : past ? 'The night is done: settle it' : 'After the night',
  };
  const promoEarly = at < STAGE_INDEX.promo && !!s.promo;

  const todo: { b: string; t: string; href: string }[] = [];
  if (!agent) todo.push({ b: 'Find the agent.', t: `Nobody in Contacts represents ${s.artist || 'this artist'} yet.`, href: '/contacts/new' });
  else if (agent.unconfirmed) todo.push({ b: 'Confirm the agent.', t: `${agent.name} is marked unconfirmed.`, href: `/contacts/${agent.id}` });
  if (s.status === 'draft') todo.push({ b: 'Send the offer.', t: 'Check the letter, send it, then press Mark as sent.', href: `/deals/${id}?view=letter` });
  if (s.status === 'sent') todo.push({ b: 'Lock the offer', t: 'once the artist agrees.', href: `/deals/${id}` });
  if ((s.status === 'locked' || promoEarly) && !s.ticket_url)
    todo.push({ b: 'Add the ticket link', t: 'in the Promo kit once tickets are up.', href: `/promo/${id}?tab=links` });
  if (s.status === 'locked' && !s.announced && s.ticket_url) todo.push({ b: 'Announce it', t: 'from the Promo kit.', href: `/promo/${id}` });
  if (s.status === 'locked' && past)
    todo.push({ b: 'Settle the night.', t: 'Enter tickets sold and costs, then lock the settlement.', href: `/deals/${id}?view=settle` });

  const primary =
    s.status === 'draft'
      ? { label: 'Send the offer', href: `/deals/${id}?view=letter` }
      : s.status === 'locked' && past
        ? { label: 'Settle the night', href: `/deals/${id}?view=settle` }
        : s.status === 'locked'
          ? { label: 'Open promo', href: `/promo/${id}` }
          : s.status === 'settled'
            ? { label: 'Statements', href: `/deals/${id}?view=statements` }
            : { label: 'Open the deal', href: `/deals/${id}` };

  const stepHref: Record<Stage, string> = {
    spotted: s.radar_id ? `/radar/dates/${s.radar_id}` : '/radar',
    offer: `/deals/${id}`,
    booked: `/deals/${id}`,
    promo: `/promo/${id}`,
    settled: `/deals/${id}?view=${s.status === 'settled' ? 'statements' : 'settle'}`,
  };

  const steps = STAGES.map((x, i) => ({
    ...x,
    cls: s.status === 'cancelled' ? '' : i < at || (x.key === 'settled' && s.status === 'settled') ? 'done' : i === at ? 'now' : '',
    current: i === at,
    early: x.key === 'promo' && promoEarly,
    caption: caption[x.key],
    href: stepHref[x.key],
  }));

  const status = STATUS_INFO[s.status];
  const streetNames = street.results.map((x) => x.label);
  return {
    id,
    title: s.name || 'Show',
    crumb: `${s.artist || s.name}, ${shortDate(s.date)}`,
    meta: [s.date ? fmtDate(s.date) : 'Date TBC', s.city, s.follows && `after ${s.follows}`].filter(Boolean).join(' · '),
    status,
    practice: !!s.is_sample,
    primary,
    steps,
    radarTile: {
      href: stepHref.spotted,
      flag: radarFlags[0] ? FLAG_INFO[radarFlags[0]] : null,
      v: radar ? `${s.artist} at ${radar.venue || radar.city}` : 'Not from the radar',
      d: radar ? radar.note || `${fmtDate(radar.date)} · ${radar.city}` : 'This show was started straight in the Deal Desk.',
      go: radar ? 'Open this date →' : 'Open Touring near us →',
    },
    dealTile: { v: dealLine, d: `${tickets}.` },
    promoTile: {
      pill: s.announced ? 'p-ok' : s.promo ? 'p-info' : 'p-out',
      label: s.announced ? 'Announced' : s.promo ? 'Started' : 'Not started',
      v: s.slug ? `Event link /${s.slug}` : 'No event link yet',
      d: `${s.ticket_url ? 'Ticket link added.' : 'No ticket link yet.'} Street team: ${streetNames.length || 'nobody yet'}${
        streetNames.length ? ` (${streetNames.join(', ')})` : ''
      }.`,
      go: s.promo ? 'Open promo →' : 'Start the promo kit →',
    },
    peopleTile: {
      href: agent ? `/contacts/${agent.id}` : '/contacts',
      v: agent ? `${agent.name}${agent.org ? `, ${agent.org}` : ''}` : 'Agent unknown',
      d: `${agent ? (agent.unconfirmed ? 'Agent, unconfirmed.' : 'Agent.') : `Add who represents ${s.artist || 'the artist'}.`} ${
        touches?.n ? `${touches.n} contact note${touches.n === 1 ? '' : 's'} about this show.` : ''
      }`,
      go: agent ? 'Open contact →' : 'Open contacts →',
    },
    todo,
  };
}

// ---------- The trail at the top of a tool's page on a show ----------

export type TrailHere = 'radar' | 'deal' | 'promo';
export type Trail = { id: number; label: string; here: TrailHere; items: { key: TrailHere; label: string; href: string }[] };

/** "Shows › 2hollis, Feb 27 › Deal Desk", plus a row to jump to the same show in the other tools. Null if no such show. */
export async function loadTrail(db: D1Database, eventId: number, here: TrailHere): Promise<Trail | null> {
  const s = await getShow(db, eventId);
  if (!s) return null;
  const items: { key: TrailHere; label: string; href: string | null }[] = [
    { key: 'radar', label: 'Radar date', href: s.radar_id ? `/radar/dates/${s.radar_id}` : null },
    { key: 'deal', label: 'Deal', href: `/deals/${s.id}` },
    { key: 'promo', label: 'Promo', href: `/promo/${s.id}` },
  ];
  return { id: s.id, label: `${s.artist || s.name}, ${shortDate(s.date)}`, here, items: items.filter((i): i is Trail['items'][number] => !!i.href) };
}
