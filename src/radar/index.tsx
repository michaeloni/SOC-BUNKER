/** @jsxImportSource hono/jsx */
// Tour radar: the watchlist, tour dates with flags, sending a date to the Deal Desk,
// the weekly manual sweep, and a Monday digest to copy. Owners and crew can use it.
// The automatic Ticketmaster/SeatGeek check plugs in later and writes into radar_dates.

import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import { render, flash, takeFlash } from '../lib/page';
import { allSettings, logStatement } from '../lib/db';
import { Card, FlashBanner } from '../views/parts';
import { showTrail } from '../shows';
import { fmtDate } from '../deals/editor';
import { blankDeal, insertStatement, newDealDefaults } from '../deals/store';
import {
  FLAG_INFO,
  SOURCES,
  SOURCE_LABEL,
  SWEEP_SOURCES,
  addDays,
  flagsFor,
  mondayOf,
  todayCentral,
  weeksOut,
  type FlagKey,
  type RadarArtist,
  type RadarDate,
  type Rules,
} from './flags';

const radar = new Hono<AppEnv>();
radar.use('*', requireCap('tools'));

const TOOL = 'radar';
const who = (c: Context<AppEnv>) => c.get('user').email;
const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

type Filter = 'all' | 'act' | 'coming' | 'late' | 'texas' | 'sxsw' | 'changed' | 'done';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Open' },
  { key: 'act', label: 'Act now' },
  { key: 'coming', label: 'Coming up' },
  { key: 'late', label: 'Late' },
  { key: 'texas', label: 'Texas' },
  { key: 'sxsw', label: 'SXSW' },
  { key: 'changed', label: 'Changed' },
  { key: 'done', label: 'Sent or passed' },
];

export async function radarRules(db: D1Database): Promise<Rules> {
  const s = Object.fromEntries((await allSettings(db)).map((x) => [x.key, x.value]));
  return {
    actMin: Number(s['radar.act_now_min_weeks'] ?? 6) || 6,
    actMax: Number(s['radar.act_now_max_weeks'] ?? 10) || 10,
    sxswStart: s['radar.sxsw_start'] || '2027-03-15',
    sxswEnd: s['radar.sxsw_end'] || '2027-03-21',
  };
}

export async function loadDates(db: D1Database): Promise<RadarDate[]> {
  return (
    await db
      .prepare(
        `SELECT d.*, a.name AS artist FROM radar_dates d JOIN radar_artists a ON a.id = d.artist_id
         ORDER BY d.date, a.name`,
      )
      .all<RadarDate>()
  ).results;
}

/** Who covers each artist, from Contacts (agents and managers list the artists they cover). */
export async function coverage(db: D1Database): Promise<Map<string, { id: number; name: string; org: string; last_touch: string | null; unconfirmed: number }>> {
  const rows = (
    await db
      .prepare("SELECT id, name, org, covers, last_touch, kind, unconfirmed FROM contacts WHERE archived = 0 AND covers != '' ORDER BY unconfirmed, CASE kind WHEN 'agent' THEN 0 ELSE 1 END, last_touch DESC")
      .all<{ id: number; name: string; org: string; covers: string; last_touch: string | null; unconfirmed: number }>()
  ).results;
  const m = new Map<string, { id: number; name: string; org: string; last_touch: string | null; unconfirmed: number }>();
  for (const r of rows)
    for (const a of r.covers.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))
      if (!m.has(a)) m.set(a, { id: r.id, name: r.name, org: r.org, last_touch: r.last_touch, unconfirmed: r.unconfirmed });
  return m;
}

const help = {
  title: 'Tour radar',
  guide: '/help/tour-radar/weekly-routine',
  body: (
    <>
      <p>Tour dates for the artists on our watchlist, flagged by how soon we need to act.</p>
      <p>
        <b>Act now</b> means an Austin date 6 to 10 weeks out: find the agent and send an offer. Press <b>Send to Deal Desk</b>{' '}
        to start the offer there, or <b>Pass</b> if it isn’t for us.
      </p>
      <p>
        Each Monday, add any new dates you find and tick off the <b>manual sweep</b> (AXS, DICE, Posh, Instagram). Then copy
        the <b>digest</b> into the group chat.
      </p>
      <p>
        <a href="/help/tour-radar/flags">What each flag means</a> · <a href="/help/tour-radar/manual-sweep">The manual sweep</a>
      </p>
    </>
  ),
};

function Flags({ flags }: { flags: FlagKey[] }) {
  return (
    <span class="flag-list">
      {flags.map((f) => (
        <span class={`pill ${FLAG_INFO[f].pill}`} title={FLAG_INFO[f].text}>
          {FLAG_INFO[f].label}
        </span>
      ))}
    </span>
  );
}

function matches(f: Filter, d: RadarDate, flags: FlagKey[]): boolean {
  const open = d.status === 'open';
  switch (f) {
    case 'all':
      return open && !flags.includes('past');
    case 'act':
      return open && flags.includes('act');
    case 'coming':
      return open && flags.includes('coming');
    case 'late':
      return open && flags.includes('late');
    case 'texas':
      return open && (flags.includes('texas-run') || flags.includes('texas-only'));
    case 'sxsw':
      return flags.includes('sxsw') && !flags.includes('past');
    case 'changed':
      return flags.includes('changed') || d.status === 'cancelled';
    case 'done':
      return d.status === 'pipeline' || d.status === 'passed';
  }
}

const RANK: Partial<Record<FlagKey, number>> = { changed: 0, act: 1, late: 2, coming: 3, sxsw: 4, 'texas-run': 5, later: 6, 'texas-only': 7, past: 9 };

// ---------- Main screen ----------

radar.get('/', async (c) => {
  const db = c.env.DB;
  const filter = (FILTERS.find((x) => x.key === c.req.query('show'))?.key ?? 'all') as Filter;
  const today = todayCentral();
  const week = mondayOf(today);
  const [rules, dates, artists, sweeps, cover] = await Promise.all([
    radarRules(db),
    loadDates(db),
    db.prepare('SELECT * FROM radar_artists WHERE active = 1 ORDER BY top DESC, name COLLATE NOCASE').all<RadarArtist>(),
    db.prepare('SELECT source, done_by, done_at FROM radar_sweeps WHERE week = ?').bind(week).all<{ source: string; done_by: string; done_at: string }>(),
    coverage(db),
  ]);
  const flagged = dates.map((d) => ({ d, flags: flagsFor(d, dates, today, rules) }));
  const count = (k: Filter) => flagged.filter((x) => matches(k, x.d, x.flags)).length;
  const shown = flagged
    .filter((x) => matches(filter, x.d, x.flags))
    .sort((a, b) => (RANK[a.flags.find((f) => f !== 'cancelled') ?? 'later'] ?? 8) - (RANK[b.flags.find((f) => f !== 'cancelled') ?? 'later'] ?? 8) || a.d.date.localeCompare(b.d.date));
  const done = new Map(sweeps.results.map((s) => [s.source, s]));
  const list = artists.results;

  return render(
    c,
    { title: 'Tour radar', nav: 'radar', help },
    <>
      <FlashBanner flash={takeFlash(c)} />
      <p class="lead">
        Week of {fmtDate(week)}. Austin dates {rules.actMin} to {rules.actMax} weeks out are <b>Act now</b>.
      </p>
      <div class="bento">
        {(
          [
            ['act', 'Act now', 'Austin, in the offer window'],
            ['coming', 'Coming up', 'Austin, 10 to 16 weeks out'],
            ['changed', 'Changed', 'Moved or cancelled lately'],
            ['texas', 'Texas', 'Runs and other Texas stops'],
          ] as [Filter, string, string][]
        ).map(([k, label, text]) => (
          <a class="card link-card span-3 stat-card" href={`/radar?show=${k}`} aria-current={filter === k ? 'true' : undefined}>
            <h3>{label}</h3>
            <div class="big num">{count(k)}</div>
            <div class="sub">{text}</div>
          </a>
        ))}
      </div>

      <div class="radar-grid">
        <div class="radar-main">
          <div class="tbox">
            <div class="tbar">
              <nav class="seg" aria-label="Filter dates">
                {FILTERS.map((x) => (
                  <a class="seg-item" href={x.key === 'all' ? '/radar' : `/radar?show=${x.key}`} aria-current={x.key === filter ? 'page' : undefined}>
                    {x.label}
                  </a>
                ))}
              </nav>
              <div class="btns">
                <a class="btn" href="/radar/digest">
                  Digest
                </a>
                <a class="btn pri" href="#add-date">
                  + Add a date
                </a>
              </div>
            </div>
            <table class="stack-mobile radar-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Artist</th>
                  <th>Where</th>
                  <th>Flags</th>
                  <th>Agent</th>
                  <th class="r">
                    <span class="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr>
                    <td class="empty" colspan={6}>
                      {dates.length === 0
                        ? 'No dates yet. Add artists to the watchlist, then add their tour dates below.'
                        : filter === 'act'
                          ? 'No Act now shows this week. Finish the manual sweep in case something was missed.'
                          : 'Nothing here right now.'}
                    </td>
                  </tr>
                ) : (
                  shown.map(({ d, flags }) => {
                    const agent = cover.get(d.artist.toLowerCase());
                    return (
                      <tr class={d.status !== 'open' ? 'is-done' : undefined}>
                        <td data-label="Date"><div class="cell">
                          <a href={`/radar/dates/${d.id}`} class="strong nowrap">
                            {fmtDate(d.date)}
                          </a>
                          <small class="faint block">
                            {weeksOut(d.date, today) >= 0 ? `${Math.floor(weeksOut(d.date, today))} wk out` : 'past'}
                            {d.prev_date && d.prev_date !== d.date ? ` · was ${fmtDate(d.prev_date)}` : ''}
                          </small>
                        </div></td>
                        <td data-label="Artist"><div class="cell">{d.artist}</div></td>
                        <td data-label="Where"><div class="cell">
                          {d.venue || 'Venue TBA'}
                          <small class="faint block">
                            {d.city}
                            {d.state ? `, ${d.state}` : ''} · {SOURCE_LABEL[d.source] ?? d.source}
                          </small>
                        </div></td>
                        <td data-label="Flags"><div class="cell">
                          <span class="flag-stack">
                            {flags.map((f) => (
                              <span class={`pill ${FLAG_INFO[f].pill}`} title={FLAG_INFO[f].text}>
                                {FLAG_INFO[f].label}
                              </span>
                            ))}
                            {d.status === 'pipeline' && (
                              <a class="pill p-ok" href={d.event_id ? `/deals/${d.event_id}` : '/deals'}>
                                In Deal Desk
                              </a>
                            )}
                            {d.status === 'passed' && <span class="pill p-out">Passed</span>}
                          </span>
                        </div></td>
                        <td data-label="Agent"><div class="cell">
                          {agent ? (
                            <>
                              <a href={`/contacts/${agent.id}`} class="nowrap">{agent.name}</a>
                              {agent.unconfirmed ? <small class="faint block">unconfirmed</small> : null}
                            </>
                          ) : (
                            <span class="faint">Unknown</span>
                          )}
                        </div></td>
                        <td data-label="" class="r"><div class="cell">
                          {d.status === 'open' ? (
                            <form method="post" class="row-actions">
                              <button class="btn sm pri" formaction={`/radar/dates/${d.id}/pipeline`}>
                                Send to Deal Desk
                              </button>
                              <button class="btn sm ghost" formaction={`/radar/dates/${d.id}/pass`}>
                                Pass
                              </button>
                            </form>
                          ) : (
                            <form method="post" class="row-actions">
                              <button class="btn sm ghost" formaction={`/radar/dates/${d.id}/reopen`}>
                                Reopen
                              </button>
                            </form>
                          )}
                        </div></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Card title="Add a date" class="mt" >
            <span id="add-date"></span>
            {list.length === 0 ? (
              <p class="faint">Add an artist to the watchlist first.</p>
            ) : (
              <form method="post" action="/radar/dates" class="form">
                <label class="f">
                  Artist
                  <select class="in" name="artist_id" required>
                    {list.map((a) => (
                      <option value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </label>
                <label class="f">
                  Show date
                  <input class="in" type="date" name="date" required />
                </label>
                <label class="f">
                  City
                  <input class="in" name="city" value="Austin" required />
                </label>
                <label class="f">
                  State
                  <input class="in" name="state" value="TX" maxlength={2} />
                </label>
                <label class="f">
                  Venue
                  <input class="in" name="venue" placeholder="e.g. Mohawk" />
                </label>
                <label class="f">
                  Found on
                  <select class="in" name="source">
                    {SOURCES.map((s) => (
                      <option value={s}>{SOURCE_LABEL[s]}</option>
                    ))}
                  </select>
                </label>
                <label class="f">
                  Link
                  <input class="in" type="url" name="url" placeholder="https://" />
                </label>
                <div class="form-end">
                  <button class="btn pri" type="submit">
                    Add date
                  </button>
                </div>
              </form>
            )}
          </Card>
        </div>

        <aside class="radar-side">
          <Card title={`Watchlist · ${list.length}`}>
            {list.length === 0 ? (
              <div>
                <p class="faint">No artists yet. Add the acts that fit the SONSOFCRISIS crowd.</p>
                <form method="post" action="/radar/starter">
                  <button class="btn" type="submit">
                    Add the starter artists
                  </button>
                </form>
              </div>
            ) : (
              <ul class="watch">
                {list.map((a) => (
                  <li>
                    <span class="watch-name">
                      {a.name}
                      {a.note && <small class="faint block">{a.note}</small>}
                    </span>
                    <form method="post" class="watch-actions">
                      <button
                        class={`star${a.top ? ' on' : ''}`}
                        formaction={`/radar/artists/${a.id}/top`}
                        aria-pressed={a.top ? 'true' : 'false'}
                        title={a.top ? 'Top artist: checked by hand each week' : 'Mark as top artist'}
                        aria-label={a.top ? `Unmark ${a.name} as top` : `Mark ${a.name} as top`}
                      >
                        ★
                      </button>
                      <button class="x" formaction={`/radar/artists/${a.id}/remove`} data-confirm={`Take ${a.name} off the watchlist? Their dates stay.`} data-confirm-ok="Remove" aria-label={`Remove ${a.name}`}>
                        ×
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form method="post" action="/radar/artists" class="add-inline">
              <input class="in" name="name" placeholder="Add an artist" required aria-label="Artist name" />
              <button class="btn" type="submit">
                Add
              </button>
            </form>
          </Card>

          <Card title="Manual sweep" action={<small class="faint">{done.size}/{SWEEP_SOURCES.length} this week</small>}>
            <p class="lead-sm">The APIs can’t see these. About 10 minutes, once a week.</p>
            <ul class="sweep">
              {SWEEP_SOURCES.map((s) => {
                const d = done.get(s.key);
                return (
                  <li class={d ? 'done' : ''}>
                    <form method="post" action="/radar/sweep">
                      <input type="hidden" name="source" value={s.key} />
                      <button class="tick" type="submit" aria-pressed={d ? 'true' : 'false'} aria-label={d ? `Undo ${s.label}` : `Mark ${s.label} done`}>
                        {d ? '✓' : ''}
                      </button>
                    </form>
                    <span>
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noopener noreferrer">
                          {s.label}
                        </a>
                      ) : (
                        <b>{s.label}</b>
                      )}
                      <small class="faint block">{d ? `Done by ${d.done_by.split('@')[0]}` : s.hint}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Automatic check">
            <p class="small muted">
              The Monday check of Ticketmaster and SeatGeek switches on once their keys are added. Until then, dates are added by
              hand. <a href="/help/tour-radar/automatic-check">How it will work</a>
            </p>
          </Card>
        </aside>
      </div>
    </>,
  );
});

// ---------- Watchlist ----------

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

radar.get('/dates/:id{[0-9]+}', async (c) => {
  const d = await getDate(c);
  if (!d) return c.notFound();
  const db = c.env.DB;
  const [rules, all, artists, cover] = await Promise.all([
    radarRules(db),
    loadDates(db),
    db.prepare('SELECT id, name FROM radar_artists WHERE active = 1 OR id = ? ORDER BY name COLLATE NOCASE').bind(d.artist_id).all<{ id: number; name: string }>(),
    coverage(db),
  ]);
  const flags = flagsFor(d, all, todayCentral(), rules);
  const agent = cover.get(d.artist.toLowerCase());
  return render(
    c,
    { title: `${d.artist}, ${d.city}`, nav: 'radar', help },
    <>
      {(d.event_id && (await showTrail(db, d.event_id, 'radar'))) || (
        <p class="crumbs">
          <a href="/radar">Tour radar</a> / {d.artist}
        </p>
      )}
      <FlashBanner flash={takeFlash(c)} />
      <div class="bento">
        <Card title="Where it stands" class="span-5 fit">
          <div class="big">{fmtDate(d.date)}</div>
          <p class="stand-status">
            {d.status === 'pipeline' ? (
              <a class="pill p-ok" href={d.event_id ? `/deals/${d.event_id}` : '/deals'}>
                In Deal Desk
              </a>
            ) : d.status === 'passed' ? (
              <span class="pill p-out">Passed</span>
            ) : d.status === 'cancelled' ? (
              <span class="pill p-bad">Cancelled</span>
            ) : (
              <Flags flags={flags.slice(0, 1)} />
            )}
          </p>
          {flags.length > 0 && (
            <ul class="reasons">
              {flags.map((f) => (
                <li>
                  <i class={FLAG_INFO[f].pill} />
                  <span>
                    <b>{FLAG_INFO[f].label}.</b> {FLAG_INFO[f].text}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {d.prev_date && (
            <p class="small muted mt">
              Was {fmtDate(d.prev_date)}
              {d.prev_venue ? ` at ${d.prev_venue}` : ''}.
            </p>
          )}
          <div class="sub">
            Agent:{' '}
            {agent ? (
              <>
                <a href={`/contacts/${agent.id}`}>
                  {agent.name}
                  {agent.org ? `, ${agent.org}` : ''}
                </a>
                {agent.unconfirmed ? <span class="faint"> (unconfirmed)</span> : null}
              </>
            ) : (
              <>
                unknown. <a href="/contacts/new">Add who covers {d.artist}</a>
              </>
            )}
          </div>
          <form method="post" class="btns mt">
            {d.status === 'open' && (
              <>
                <button class="btn pri" formaction={`/radar/dates/${d.id}/pipeline`}>
                  Send to Deal Desk
                </button>
                <button class="btn" formaction={`/radar/dates/${d.id}/pass`}>
                  Pass
                </button>
                <button class="btn ghost" formaction={`/radar/dates/${d.id}/cancel`} data-confirm="Mark this show as cancelled? It moves to Sent or passed, and you can reopen it." data-confirm-ok="Mark cancelled">
                  Cancelled
                </button>
              </>
            )}
            {d.status === 'pipeline' && d.event_id && (
              <a class="btn pri" href={`/deals/${d.event_id}`}>
                Open in Deal Desk
              </a>
            )}
            {d.status !== 'open' && (
              <button class="btn" formaction={`/radar/dates/${d.id}/reopen`}>
                Reopen
              </button>
            )}
          </form>
        </Card>
        <Card title="Details" class="span-7">
          <form method="post" action={`/radar/dates/${d.id}/save`} class="form two">
            <label class="f">
              Artist
              <select class="in" name="artist_id">
                {artists.results.map((a) => (
                  <option value={a.id} selected={a.id === d.artist_id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label class="f">
              Show date
              <input class="in" type="date" name="date" value={d.date} required />
            </label>
            <label class="f">
              City
              <input class="in" name="city" value={d.city} required />
            </label>
            <label class="f">
              State
              <input class="in" name="state" value={d.state} maxlength={2} />
            </label>
            <label class="f">
              Venue
              <input class="in" name="venue" value={d.venue} />
            </label>
            <label class="f">
              Found on
              <select class="in" name="source">
                {SOURCES.map((s) => (
                  <option value={s} selected={s === d.source}>
                    {SOURCE_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <label class="f wide-field">
              Link
              <input class="in" type="url" name="url" value={d.url} placeholder="https://" />
            </label>
            <label class="f wide-field">
              Notes
              <textarea class="in" name="note" rows={3}>
                {d.note}
              </textarea>
            </label>
            <div class="form-end btns">
              <button class="btn pri" type="submit">
                Save
              </button>
              {d.url && (
                <a class="btn ghost" href={d.url} target="_blank" rel="noopener noreferrer">
                  Open link
                </a>
              )}
            </div>
          </form>
          <form method="post" action={`/radar/dates/${d.id}/delete`} class="mt">
            <button class="btn ghost sm" data-confirm="Delete this date? This can’t be undone. Use it for mistakes; use Pass for shows we’re skipping." data-confirm-ok="Delete" data-danger>
              Delete this date
            </button>
          </form>
        </Card>
      </div>
    </>,
  );
});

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

// ---------- Monday digest ----------

/** The day the digest is written for: on a Sunday it looks at the week starting tomorrow. */
export const digestDay = (today: string) => (new Date(`${today}T12:00:00Z`).getUTCDay() === 0 ? addDays(today, 1) : today);

export function digestText(today: string, rows: { d: RadarDate; flags: FlagKey[] }[], cover: Awaited<ReturnType<typeof coverage>>, sweepDone: number, sweepLabel = 'Manual sweep'): string {
  const line = ({ d }: { d: RadarDate }) => {
    const agent = cover.get(d.artist.toLowerCase());
    return `• ${d.artist}, ${fmtDate(d.date)}, ${d.venue || 'venue TBA'} (${d.city})${agent ? `, agent: ${agent.name}${agent.unconfirmed ? ' (unconfirmed)' : ''}` : ', agent unknown'}`;
  };
  const open = rows.filter((x) => x.d.status === 'open' && !x.flags.includes('past'));
  const sect = (title: string, list: typeof rows) => (list.length ? `${title}\n${list.map(line).join('\n')}\n` : '');
  const changed = rows.filter((x) => x.flags.includes('changed') || (x.d.status === 'cancelled' && !x.flags.includes('past')));
  const out = [
    `SOC tour radar, week of ${fmtDate(mondayOf(today))}`,
    '',
    sect('CHANGED', changed),
    sect('ACT NOW (6 to 10 weeks out)', open.filter((x) => x.flags.includes('act'))),
    sect('COMING UP', open.filter((x) => x.flags.includes('coming'))),
    sect('LATE (only if we know the agent)', open.filter((x) => x.flags.includes('late'))),
    sect('TEXAS RUNS', open.filter((x) => x.flags.includes('texas-run'))),
    sect('SXSW', open.filter((x) => x.flags.includes('sxsw'))),
    sect('TEXAS, NO AUSTIN STOP', open.filter((x) => x.flags.includes('texas-only'))),
  ].filter((s, i) => i < 2 || s);
  if (out.length === 2) out.push('No new dates this week.\n');
  out.push(`${sweepLabel}: ${sweepDone}/${SWEEP_SOURCES.length} done.`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

radar.get('/digest', async (c) => {
  const db = c.env.DB;
  const today = todayCentral();
  const [rules, dates, cover, sweeps] = await Promise.all([
    radarRules(db),
    loadDates(db),
    coverage(db),
    db.prepare('SELECT COUNT(*) AS n FROM radar_sweeps WHERE week = ?').bind(mondayOf(today)).first<{ n: number }>(),
  ]);
  const day = digestDay(today);
  const rows = dates.map((d) => ({ d, flags: flagsFor(d, dates, day, rules) }));
  const text = digestText(day, rows, cover, sweeps?.n ?? 0, day === today ? 'Manual sweep' : 'Manual sweep, week just ending');
  return render(
    c,
    {
      title: 'Monday digest',
      nav: 'radar',
      help: {
        title: 'Monday digest',
        guide: '/help/tour-radar/weekly-routine',
        body: (
          <p>
            A short summary of what needs action this week. Press <b>Copy</b> and paste it into the group chat. Once email is
            set up, this same text goes out by itself every Monday.
          </p>
        ),
      },
    },
    <>
      <p class="crumbs">
        <a href="/radar">Tour radar</a> / Digest
      </p>
      <Card title="This week" action={<button class="btn pri" type="button" data-copy="#digest-text">Copy</button>}>
        <pre class="digest" id="digest-text">
          {text}
        </pre>
      </Card>
    </>,
  );
});

export default radar;
