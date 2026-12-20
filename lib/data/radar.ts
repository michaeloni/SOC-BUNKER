// Tour radar: the data behind the board, a date's page and the Monday digest.
// No markup here: app/radar draws it. Saves are still answered by Hono (src/radar).
// The flag rules live in src/radar/flags.ts so the board, the digest and the help agree.

import { allSettings } from '../../src/lib/db';
import { fmtDate } from '../../src/deals/editor';
import {
  SWEEP_SOURCES,
  addDays,
  flagsFor,
  mondayOf,
  todayCentral,
  type FlagKey,
  type RadarArtist,
  type RadarDate,
  type Rules,
} from '../../src/radar/flags';

export type Filter = 'all' | 'act' | 'coming' | 'late' | 'texas' | 'sxsw' | 'changed' | 'done';
export const FILTERS: { key: Filter; label: string }[] = [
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

export function matches(f: Filter, d: RadarDate, flags: FlagKey[]): boolean {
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

export const RANK: Partial<Record<FlagKey, number>> = { changed: 0, act: 1, late: 2, coming: 3, sxsw: 4, 'texas-run': 5, later: 6, 'texas-only': 7, past: 9 };

// ---------- Digest ----------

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

// ---------- Pages ----------

export async function loadRadarPage(db: D1Database, show: string | undefined) {
  const filter = (FILTERS.find((x) => x.key === show)?.key ?? 'all') as Filter;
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
  return {
    filter,
    today,
    week,
    rules,
    total: dates.length,
    shown,
    count,
    cover,
    artists: artists.results,
    done: new Map(sweeps.results.map((s) => [s.source, s])),
  };
}

export async function loadDatePage(db: D1Database, id: number) {
  const d = await db
    .prepare('SELECT d.*, a.name AS artist FROM radar_dates d JOIN radar_artists a ON a.id = d.artist_id WHERE d.id = ?')
    .bind(id)
    .first<RadarDate>();
  if (!d) return null;
  const [rules, all, artists, cover] = await Promise.all([
    radarRules(db),
    loadDates(db),
    db.prepare('SELECT id, name FROM radar_artists WHERE active = 1 OR id = ? ORDER BY name COLLATE NOCASE').bind(d.artist_id).all<{ id: number; name: string }>(),
    coverage(db),
  ]);
  return { d, flags: flagsFor(d, all, todayCentral(), rules), artists: artists.results, agent: cover.get(d.artist.toLowerCase()) };
}

export async function loadDigest(db: D1Database) {
  const today = todayCentral();
  const [rules, dates, cover, sweeps] = await Promise.all([
    radarRules(db),
    loadDates(db),
    coverage(db),
    db.prepare('SELECT COUNT(*) AS n FROM radar_sweeps WHERE week = ?').bind(mondayOf(today)).first<{ n: number }>(),
  ]);
  const day = digestDay(today);
  const rows = dates.map((d) => ({ d, flags: flagsFor(d, dates, day, rules) }));
  return digestText(day, rows, cover, sweeps?.n ?? 0, day === today ? 'Manual sweep' : 'Manual sweep, week just ending');
}
