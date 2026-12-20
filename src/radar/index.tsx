/** @jsxImportSource hono/jsx */
// Tour radar saves: the watchlist, tour dates with flags, sending a date to the Deal Desk,
// the weekly manual sweep, and a Monday digest to copy. Owners and crew can use it.
// The automatic Ticketmaster/SeatGeek check plugs in later and writes into radar_dates.

import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import { flash } from '../lib/page';
import { logStatement } from '../lib/db';
import { blankDeal, insertStatement, newDealDefaults } from '../deals/store';
import { SOURCES, SWEEP_SOURCES, mondayOf, todayCentral, type RadarDate } from './flags';

const radar = new Hono<AppEnv>();
radar.use('*', requireCap('tools'));

const TOOL = 'radar';
const who = (c: Context<AppEnv>) => c.get('user').email;
const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** After an action on the radar list, go back to it with the same filter on. */
function backToRadar(c: Context<AppEnv>) {
  try {
    const r = new URL(c.req.header('referer') ?? '');
    if (r.origin === new URL(c.req.url).origin && r.pathname === '/radar') {
      const show = r.searchParams.get('show');
      return show && /^[a-z]+$/.test(show) ? `/radar?show=${show}` : '/radar';
    }
  } catch {}
  return '/radar';
}

radar.post('/artists', async (c) => {
  const f = await c.req.formData();
  const name = str(f, 'name', 80);
  if (!name) return c.redirect(backToRadar(c), 303);
  const existing = await c.env.DB.prepare('SELECT id, active FROM radar_artists WHERE name = ? COLLATE NOCASE').bind(name).first<{ id: number; active: number }>();
  if (existing) {
    if (!existing.active) await c.env.DB.prepare('UPDATE radar_artists SET active = 1 WHERE id = ?').bind(existing.id).run();
    flash(c, 'ok', existing.active ? `${name} is already on the watchlist.` : `${name} is back on the watchlist.`);
    return c.redirect(backToRadar(c), 303);
  }
  const r = await c.env.DB.prepare('INSERT INTO radar_artists (name, created_by) VALUES (?, ?)').bind(name, who(c)).run();
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'artist', entityId: r.meta.last_row_id, action: 'create', summary: `Added ${name} to the watchlist` }).run();
  flash(c, 'ok', `Added ${name}.`);
  return c.redirect(backToRadar(c), 303);
});

radar.post('/artists/:id{[0-9]+}/top', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('UPDATE radar_artists SET top = 1 - top WHERE id = ?').bind(id).run();
  return c.redirect(backToRadar(c), 303);
});

radar.post('/artists/:id{[0-9]+}/remove', async (c) => {
  const id = Number(c.req.param('id'));
  const a = await c.env.DB.prepare('SELECT name FROM radar_artists WHERE id = ?').bind(id).first<{ name: string }>();
  if (!a) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE radar_artists SET active = 0 WHERE id = ?').bind(id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'artist', entityId: id, action: 'disable', summary: `Took ${a.name} off the watchlist` }),
  ]);
  flash(c, 'ok', `${a.name} is off the watchlist.`, { undo: { action: '/radar/artists', fields: { name: a.name } } });
  return c.redirect(backToRadar(c), 303);
});

/** The real starting point from our notes: Lucy Bedroque, 2hollis and Conceal, plus the 2hollis Austin date. */
radar.post('/starter', async (c) => {
  const db = c.env.DB;
  const me = who(c);
  const starter: [string, string, number][] = [
    ['2hollis', 'THE.TEAM. Austin Feb 27 at United Heritage Hall', 1],
    ['Lucy Bedroque', 'THE.TEAM. Dec 19 afterparty fell through', 1],
    ['Conceal', 'Ask THE.TEAM who covers', 0],
  ];
  for (const [name, note, top] of starter)
    await db.prepare('INSERT OR IGNORE INTO radar_artists (name, note, top, created_by) VALUES (?, ?, ?, ?)').bind(name, note, top, me).run();
  const hollis = await db.prepare("SELECT id FROM radar_artists WHERE name = '2hollis'").first<{ id: number }>();
  const has = hollis && (await db.prepare("SELECT id FROM radar_dates WHERE artist_id = ? AND date = '2027-02-27'").bind(hollis.id).first());
  if (hollis && !has)
    await db
      .prepare('INSERT INTO radar_dates (artist_id, date, city, state, venue, source, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(hollis.id, '2027-02-27', 'Austin', 'TX', 'United Heritage Hall', 'axs', 'With Lucy Bedroque. Venue calendar opens Mar 7, so the date could move.', me)
      .run();
  await logStatement(db, { actor: me, tool: TOOL, entity: 'artist', action: 'create', summary: 'Added the starter watchlist' }).run();
  flash(c, 'ok', 'Added the starter artists and the 2hollis Austin date.');
  return c.redirect('/radar', 303);
});

// ---------- Dates ----------

function readDate(f: FormData) {
  const state = str(f, 'state', 2).toUpperCase();
  const source = str(f, 'source', 20);
  return {
    artist_id: Number(f.get('artist_id')),
    date: str(f, 'date', 10),
    city: str(f, 'city', 60),
    state,
    venue: str(f, 'venue', 120),
    source: (SOURCES as readonly string[]).includes(source) ? source : 'manual',
    url: /^https?:\/\//i.test(str(f, 'url', 500)) ? str(f, 'url', 500) : '',
    note: str(f, 'note', 1000),
  };
}

radar.post('/dates', async (c) => {
  const f = await c.req.formData();
  const d = readDate(f);
  if (!validDate(d.date) || !d.city || !d.artist_id) {
    flash(c, 'err', 'A date needs an artist, a show date and a city.');
    return c.redirect('/radar#add-date', 303);
  }
  const a = await c.env.DB.prepare('SELECT name FROM radar_artists WHERE id = ?').bind(d.artist_id).first<{ name: string }>();
  if (!a) return c.notFound();
  const dup = await c.env.DB.prepare('SELECT id FROM radar_dates WHERE artist_id = ? AND date = ? AND city = ? COLLATE NOCASE').bind(d.artist_id, d.date, d.city).first<{ id: number }>();
  if (dup) {
    flash(c, 'err', `${a.name} in ${d.city} on that date is already on the radar.`);
    return c.redirect(`/radar/dates/${dup.id}`, 303);
  }
  const r = await c.env.DB
    .prepare('INSERT INTO radar_dates (artist_id, date, city, state, venue, source, url, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(d.artist_id, d.date, d.city, d.state, d.venue, d.source, d.url, d.note, who(c))
    .run();
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'tour_date', entityId: r.meta.last_row_id, action: 'create', summary: `${a.name}, ${d.city} ${d.date}` }).run();
  flash(c, 'ok', `Added ${a.name} in ${d.city}.`);
  return c.redirect(backToRadar(c), 303);
});

async function getDate(c: Context<AppEnv>): Promise<RadarDate | null> {
  return c.env.DB
    .prepare('SELECT d.*, a.name AS artist FROM radar_dates d JOIN radar_artists a ON a.id = d.artist_id WHERE d.id = ?')
    .bind(Number(c.req.param('id')))
    .first<RadarDate>();
}

radar.post('/dates/:id{[0-9]+}/save', async (c) => {
  const prev = await getDate(c);
  if (!prev) return c.notFound();
  const f = await c.req.formData();
  const d = readDate(f);
  if (!validDate(d.date) || !d.city) {
    flash(c, 'err', 'A date needs a show date and a city.');
    return c.redirect(`/radar/dates/${prev.id}`, 303);
  }
  const moved = d.date !== prev.date || d.venue !== prev.venue;
  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `UPDATE radar_dates SET artist_id = ?, date = ?, city = ?, state = ?, venue = ?, source = ?, url = ?, note = ?
         ${moved ? ", prev_date = ?, prev_venue = ?, changed_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')" : ''} WHERE id = ?`,
      )
      .bind(...[d.artist_id || prev.artist_id, d.date, d.city, d.state, d.venue, d.source, d.url, d.note, ...(moved ? [prev.date, prev.venue] : []), prev.id]),
    logStatement(c.env.DB, {
      actor: who(c),
      tool: TOOL,
      entity: 'tour_date',
      entityId: prev.id,
      action: 'update',
      summary: moved ? `${prev.artist}: moved from ${prev.date} ${prev.venue} to ${d.date} ${d.venue}` : `${prev.artist}, ${d.city} ${d.date}: details saved`,
    }),
  ]);
  flash(c, 'ok', moved ? 'Saved. It’s flagged Changed for two weeks.' : 'Saved.');
  return c.redirect(`/radar/dates/${prev.id}`, 303);
});

async function setStatus(c: Context<AppEnv>, status: RadarDate['status'], summary: string, msg: string) {
  const d = await getDate(c);
  if (!d) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE radar_dates SET status = ? WHERE id = ?').bind(status, d.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'tour_date', entityId: d.id, action: status, summary: `${d.artist}, ${d.city} ${d.date}: ${summary}` }),
  ]);
  flash(c, 'ok', msg, status === 'open' ? {} : { undo: { action: `/radar/dates/${d.id}/reopen` } });
  return c.redirect(c.req.header('referer')?.includes(`/radar/dates/${d.id}`) ? `/radar/dates/${d.id}` : backToRadar(c), 303);
}

radar.post('/dates/:id{[0-9]+}/pass', (c) => setStatus(c, 'passed', 'passed', 'Passed. Find it under Sent or passed.'));
radar.post('/dates/:id{[0-9]+}/cancel', (c) => setStatus(c, 'cancelled', 'marked cancelled', 'Marked cancelled.'));
radar.post('/dates/:id{[0-9]+}/reopen', (c) => setStatus(c, 'open', 'reopened', 'Reopened.'));

radar.post('/dates/:id{[0-9]+}/pipeline', async (c) => {
  const d = await getDate(c);
  if (!d) return c.notFound();
  if (d.status === 'pipeline' && d.event_id) return c.redirect(`/deals/${d.event_id}`, 303);
  const deal = blankDeal(await newDealDefaults(c.env.DB), {
    name: `${d.artist} afterparty`,
    artist: d.artist,
    follows: d.venue ? `${d.artist} at ${d.venue}` : d.artist,
    date: d.date,
    city: d.state ? `${d.city}, ${d.state}` : d.city,
    notes: `From Tour radar${d.url ? `: ${d.url}` : ''}.${d.note ? ` ${d.note}` : ''}`,
  });
  const r = await insertStatement(c.env.DB, deal, who(c)).run();
  const eventId = r.meta.last_row_id;
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE radar_dates SET status = 'pipeline', event_id = ? WHERE id = ?").bind(eventId, d.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'tour_date', entityId: d.id, action: 'pipeline', summary: `${d.artist}, ${d.city} ${d.date}: sent to the Deal Desk`, eventId: String(eventId) }),
    logStatement(c.env.DB, { actor: who(c), tool: 'deal-desk', entity: 'event', entityId: eventId, action: 'create', summary: `Started from Tour radar: ${d.artist}`, eventId: String(eventId) }),
  ]);
  flash(c, 'ok', `Started a draft offer for ${d.artist}. Fill in the venue and the deal.`);
  return c.redirect(`/deals/${eventId}`, 303);
});

radar.post('/dates/:id{[0-9]+}/delete', async (c) => {
  const d = await getDate(c);
  if (!d) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM radar_dates WHERE id = ?').bind(d.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'tour_date', entityId: d.id, action: 'delete', summary: `Deleted ${d.artist}, ${d.city} ${d.date}`, oldValue: JSON.stringify(d) }),
  ]);
  flash(c, 'ok', 'Deleted.');
  return c.redirect('/radar', 303);
});

// ---------- Manual sweep ----------

radar.post('/sweep', async (c) => {
  const f = await c.req.formData();
  const source = str(f, 'source', 20);
  if (!SWEEP_SOURCES.some((s) => s.key === source)) return c.redirect(backToRadar(c), 303);
  const week = mondayOf(todayCentral());
  const had = await c.env.DB.prepare('SELECT 1 FROM radar_sweeps WHERE week = ? AND source = ?').bind(week, source).first();
  if (had) await c.env.DB.prepare('DELETE FROM radar_sweeps WHERE week = ? AND source = ?').bind(week, source).run();
  else await c.env.DB.prepare('INSERT INTO radar_sweeps (week, source, done_by) VALUES (?, ?, ?)').bind(week, source, who(c)).run();
  return c.redirect(backToRadar(c), 303);
});

export default radar;
