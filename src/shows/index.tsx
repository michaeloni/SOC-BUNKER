/** @jsxImportSource hono/jsx */
// Shows: the hub that ties the tools together. A show is a Deal Desk event; around it hang its radar
// date (radar_dates.event_id), its promo kit (promo.event_id), and its people (the agent who covers the
// artist, street team links, contact notes tagged with the show). Home is the board of every show by
// step; /shows/:id is one show's page. showTrail() draws the "Shows › show › tool" trail in each tool.

import { Hono } from 'hono';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import { render } from '../lib/page';
import { fmtDate } from '../deals/editor';
import { STATUS_INFO, unpack, type EventRow, type Status } from '../deals/store';
import * as M from '../../public/js/dealmath.js';
import { coverage, loadDates, radarRules } from '../radar';
import { FLAG_INFO, addDays, flagsFor, todayCentral, type FlagKey } from '../radar/flags';

export type Stage = 'spotted' | 'offer' | 'booked' | 'promo' | 'settled';
export const STAGES: { key: Stage; label: string; empty: string }[] = [
  { key: 'spotted', label: 'Spotted', empty: 'Dates from the Tour radar worth an offer show up here.' },
  { key: 'offer', label: 'Offer', empty: 'Shows with an offer being made.' },
  { key: 'booked', label: 'Booked', empty: 'Shows land here once the offer is locked.' },
  { key: 'promo', label: 'Promo', empty: 'Booked shows that are announced and selling.' },
  { key: 'settled', label: 'Settled', empty: 'Shows that are done and paid out.' },
];
const STAGE_INDEX: Record<Stage, number> = { spotted: 0, offer: 1, booked: 2, promo: 3, settled: 4 };

type ShowRow = Pick<EventRow, 'id' | 'name' | 'artist' | 'follows' | 'date' | 'city' | 'venue_name' | 'status' | 'is_sample'> & {
  promo: number;
  announced: number | null;
  ticket_url: string | null;
  slug: string | null;
  radar_id: number | null;
};

const SHOW_SQL = `SELECT e.id, e.name, e.artist, e.follows, e.date, e.city, e.venue_name, e.status, e.is_sample,
    (p.event_id IS NOT NULL AND (p.ticket_url != '' OR p.announced = 1
      OR EXISTS (SELECT 1 FROM promo_links l WHERE l.event_id = e.id)
      OR EXISTS (SELECT 1 FROM promo_checks k WHERE k.event_id = e.id))) AS promo, p.announced, p.ticket_url, p.slug,
    (SELECT r.id FROM radar_dates r WHERE r.event_id = e.id ORDER BY r.id LIMIT 1) AS radar_id
  FROM events e LEFT JOIN promo p ON p.event_id = e.id`;

export function stageOf(s: { status: Status; announced: number | null }): Stage | null {
  if (s.status === 'cancelled') return null;
  if (s.status === 'settled') return 'settled';
  if (s.status === 'locked') return s.announced ? 'promo' : 'booked';
  return 'offer';
}

type Agent = { id: number; name: string; org: string; unconfirmed: number } | undefined;

/** The one next thing to do for a show, in plain words. */
function nextStep(s: ShowRow, agent: Agent, today: string): string {
  const past = !!s.date && s.date < today;
  switch (s.status) {
    case 'draft':
      if (!agent) return `Find who covers ${s.artist || 'the artist'}`;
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

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const shortDate = (iso: string) => (iso ? fmtDate(iso).replace(/^\w+, /, '') : 'Date TBC');

/** The little five-segment bar on a board card. */
function MiniSteps({ stage }: { stage: Stage }) {
  return (
    <span class="mini-steps" aria-label={`Step ${STAGE_INDEX[stage] + 1} of 5`}>
      {STAGES.map((x) => (
        <span class={STAGE_INDEX[x.key] <= STAGE_INDEX[stage] ? 'on' : undefined} />
      ))}
    </span>
  );
}

// ---------- The trail shown at the top of each tool page ----------

export type TrailHere = 'radar' | 'deal' | 'promo';

/** "Shows › 2hollis, Feb 27 › Deal Desk", plus a row to jump to the same show in the other tools. */
export async function showTrail(db: D1Database, eventId: number, here: TrailHere) {
  const s = await db.prepare(`${SHOW_SQL} WHERE e.id = ?`).bind(eventId).first<ShowRow>();
  if (!s) return null;
  const label = `${s.artist || s.name}, ${shortDate(s.date)}`;
  const items: { key: TrailHere; label: string; href: string | null }[] = [
    { key: 'radar', label: 'Radar date', href: s.radar_id ? `/radar/dates/${s.radar_id}` : null },
    { key: 'deal', label: 'Deal', href: `/deals/${s.id}` },
    { key: 'promo', label: 'Promo', href: `/promo/${s.id}` },
  ];
  const names: Record<TrailHere, string> = { radar: 'Tour radar', deal: 'Deal Desk', promo: 'Promo kit' };
  return (
    <div class="trail">
      <p class="crumbs trail-crumbs">
        <a href="/">Shows</a>
        <span aria-hidden="true">›</span>
        <a class="show-chip" href={`/shows/${s.id}`}>
          {label}
        </a>
        <span aria-hidden="true">›</span>
        <span class="here">{names[here]}</span>
      </p>
      <nav class="trail-switch" aria-label="This show in other tools">
        {items
          .filter((i) => i.href)
          .map((i) => (
            <a href={i.href!} aria-current={i.key === here ? 'page' : undefined}>
              {i.label}
            </a>
          ))}
      </nav>
    </div>
  );
}

// ---------- Home: the board ----------

export async function ShowsBoard({ db, first }: { db: D1Database; first: string }) {
  const today = todayCentral();
  const [shows, dates, rules, cover] = await Promise.all([
    db.prepare(`${SHOW_SQL} ORDER BY e.date`).all<ShowRow>(),
    loadDates(db),
    radarRules(db),
    coverage(db),
  ]);
  const cols: Record<Stage, { href: string; title: string; meta: string; next: string; stage: Stage; tag?: string }[]> = {
    spotted: [],
    offer: [],
    booked: [],
    promo: [],
    settled: [],
  };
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
  return (
    <>
      <p class="lead">
        Hey {first}. Every show, from first spotted to settled. Open one to see its radar date, deal, promo and people
        together.
      </p>
      <div class="board" role="list">
        {STAGES.map((x) => (
          <section class="board-col" role="listitem" aria-label={x.label}>
            <h2>
              {x.label} <span>{cols[x.key].length}</span>
            </h2>
            {cols[x.key].length === 0 ? (
              <p class="board-empty">{x.empty}</p>
            ) : (
              cols[x.key].slice(0, 12).map((s) => (
                <a class="show-card" href={s.href}>
                  <b>
                    {s.title}
                    {s.tag && <span class="pill p-out">{s.tag}</span>}
                  </b>
                  <span class="meta">{s.meta}</span>
                  {s.stage !== 'spotted' && <MiniSteps stage={s.stage} />}
                  {s.next && <span class="next">{s.next}</span>}
                </a>
              ))
            )}
            {x.key === 'spotted' && cols.spotted.length > 12 && (
              <a class="board-more" href="/radar">
                {cols.spotted.length - 12} more in the Tour radar
              </a>
            )}
          </section>
        ))}
      </div>
      <p class="small faint board-foot">
        {total === 0 ? (
          <>
            Nothing yet. Add artists in the <a href="/radar">Tour radar</a>, or start an event in the{' '}
            <a href="/deals">Deal Desk</a>.{' '}
          </>
        ) : null}
        {cancelled > 0 && (
          <>
            {cancelled} cancelled {cancelled === 1 ? 'show is' : 'shows are'} left off; they’re in the <a href="/deals">Deal Desk</a>.{' '}
          </>
        )}
      </p>
    </>
  );
}

// ---------- One show's page ----------

const shows = new Hono<AppEnv>();
shows.use('*', requireCap('tools'));

shows.get('/', (c) => c.redirect('/', 302));

shows.get('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));
  const s = await db.prepare(`${SHOW_SQL} WHERE e.id = ?`).bind(id).first<ShowRow>();
  if (!s) return c.notFound();
  const today = todayCentral();
  const [ev, radar, cover, street, touches, rules, dates] = await Promise.all([
    db.prepare('SELECT * FROM events WHERE id = ?').bind(id).first<EventRow>(),
    s.radar_id ? db.prepare('SELECT * FROM radar_dates WHERE id = ?').bind(s.radar_id).first<{ id: number; date: string; venue: string; city: string; created_at: string; note: string; status: string }>() : null,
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

  const dealLine = d.guarantee && d.artist_pct ? `${M.money(d.guarantee)} vs ${d.artist_pct}% of net` : d.guarantee ? `${M.money(d.guarantee)} guarantee` : d.artist_pct ? `${d.artist_pct}% of net` : 'No terms yet';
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
      s.status === 'settled' ? (s.announced ? 'Done' : 'Skipped') : s.announced ? 'Announced and selling' : s.promo ? 'Kit started, not announced' : 'Links, captions, street team',
    settled: s.status === 'settled' ? 'Statements ready' : past ? 'The night is done: settle it' : 'After the night',
  };
  const promoEarly = at < STAGE_INDEX.promo && !!s.promo;

  const todo: { b: string; t: string; href: string }[] = [];
  if (!agent) todo.push({ b: 'Find the agent.', t: `Nobody in Contacts covers ${s.artist || 'this artist'} yet.`, href: '/contacts/new' });
  else if (agent.unconfirmed) todo.push({ b: 'Confirm the agent.', t: `${agent.name} is marked unconfirmed.`, href: `/contacts/${agent.id}` });
  if (s.status === 'draft') todo.push({ b: 'Send the offer.', t: 'Check the letter, send it, then press Mark as sent.', href: `/deals/${id}?view=letter` });
  if (s.status === 'sent') todo.push({ b: 'Lock the offer', t: 'once the artist agrees.', href: `/deals/${id}` });
  if ((s.status === 'locked' || promoEarly) && !s.ticket_url) todo.push({ b: 'Add the ticket link', t: 'in the Promo kit once tickets are up.', href: `/promo/${id}?tab=links` });
  if (s.status === 'locked' && !s.announced && s.ticket_url) todo.push({ b: 'Announce it', t: 'from the Promo kit.', href: `/promo/${id}` });
  if (s.status === 'locked' && past) todo.push({ b: 'Settle the night.', t: 'Enter tickets sold and costs, then lock the settlement.', href: `/deals/${id}?view=settle` });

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

  return render(
    c,
    {
      title: s.name || 'Show',
      nav: 'home',
      help: {
        title: 'Show page',
        guide: '/help/shows',
        body: (
          <>
            <p>Everything about this one show in one place: where it stands, and links to its radar date, deal, promo and people.</p>
            <p>The bar shows the five steps. Click a step or a card to open that tool on this show.</p>
          </>
        ),
      },
    },
    <>
      <p class="crumbs trail-crumbs">
        <a href="/">Shows</a>
        <span aria-hidden="true">›</span>
        <span class="here">
          {s.artist || s.name}, {shortDate(s.date)}
        </span>
      </p>
      <div class="show-head">
        <p class="muted">
          {[s.date ? fmtDate(s.date) : 'Date TBC', s.city, s.follows && `after ${s.follows}`].filter(Boolean).join(' · ')}{' '}
          <span class={`pill ${STATUS_INFO[s.status].pill}`}>{STATUS_INFO[s.status].label}</span>
          {s.is_sample ? <span class="pill p-out">Practice</span> : null}
        </p>
        <a class="btn pri" href={primary.href}>
          {primary.label}
        </a>
      </div>

      <ol class="steps" aria-label="Where this show stands">
        {STAGES.map((x, i) => {
          const cls = s.status === 'cancelled' ? '' : i < at || (x.key === 'settled' && s.status === 'settled') ? 'done' : i === at ? 'now' : '';
          return (
            <li class={`step ${cls}`} aria-current={i === at ? 'step' : undefined}>
              <a href={stepHref[x.key]}>
                <b>
                  {x.label}
                  {x.key === 'promo' && promoEarly && <span class="early"> · started early</span>}
                </b>
                <span>{caption[x.key]}</span>
              </a>
            </li>
          );
        })}
      </ol>

      <div class="show-tiles">
        <a class="tile" href={stepHref.spotted}>
          <span class="k">
            Tour radar
            {radarFlags[0] && <span class={`pill ${FLAG_INFO[radarFlags[0]].pill}`}>{FLAG_INFO[radarFlags[0]].label}</span>}
          </span>
          <span class="v">{radar ? `${s.artist} at ${radar.venue || radar.city}` : 'Not from the radar'}</span>
          <span class="d">{radar ? radar.note || `${fmtDate(radar.date)} · ${radar.city}` : 'This show was started straight in the Deal Desk.'}</span>
          <span class="go">{radar ? 'Open radar date →' : 'Open the Tour radar →'}</span>
        </a>
        <a class="tile" href={`/deals/${id}`}>
          <span class="k">
            Deal Desk <span class={`pill ${STATUS_INFO[s.status].pill}`}>{STATUS_INFO[s.status].label}</span>
          </span>
          <span class="v">{dealLine}</span>
          <span class="d">
            {tickets}.
          </span>
          <span class="go">Open the deal →</span>
        </a>
        <a class="tile" href={`/promo/${id}`}>
          <span class="k">
            Promo kit
            <span class={`pill ${s.announced ? 'p-ok' : s.promo ? 'p-info' : 'p-out'}`}>{s.announced ? 'Announced' : s.promo ? 'Started' : 'Not started'}</span>
          </span>
          <span class="v">{s.slug ? `Event link /${s.slug}` : 'No event link yet'}</span>
          <span class="d">
            {s.ticket_url ? 'Ticket link added.' : 'No ticket link yet.'} Street team: {street.results.length || 'nobody yet'}
            {street.results.length ? ` (${street.results.map((x) => x.label).join(', ')})` : ''}.
          </span>
          <span class="go">{s.promo ? 'Open promo →' : 'Start the promo kit →'}</span>
        </a>
        <a class="tile" href={agent ? `/contacts/${agent.id}` : '/contacts'}>
          <span class="k">People</span>
          <span class="v">{agent ? `${agent.name}${agent.org ? `, ${agent.org}` : ''}` : 'Agent unknown'}</span>
          <span class="d">
            {agent ? (agent.unconfirmed ? 'Agent, unconfirmed.' : 'Agent.') : `Add who covers ${s.artist || 'the artist'}.`}{' '}
            {touches?.n ? `${touches.n} contact note${touches.n === 1 ? '' : 's'} about this show.` : ''}
          </span>
          <span class="go">{agent ? 'Open contact →' : 'Open contacts →'}</span>
        </a>
      </div>

      {todo.length > 0 && (
        <section class="card next-up">
          <h3>Next up for this show</h3>
          <ul>
            {todo.map((t) => (
              <li>
                <a href={t.href}>{t.b}</a> {t.t}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>,
  );
});

export default shows;
