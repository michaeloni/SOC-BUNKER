// Contacts: the data behind the Today screen, People, "Who represents…" and each contact's page,
// plus the labels and the form reader the saves use. No markup here: app/contacts draws the
// pages; the saves are in lib/saves/contacts.ts.

import { allSettings } from '../db';
import { fmtDate } from '../format';
import { coverage, loadDates, radarRules } from './radar';
import { addDays, flagsFor } from '../radar/flags';

export const KINDS = ['agent', 'manager', 'venue', 'promoter', 'collective', 'artist', 'crew', 'press', 'other'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = {
  agent: 'Agent',
  manager: 'Manager',
  venue: 'Venue',
  promoter: 'Promoter',
  collective: 'Collective',
  artist: 'Artist / DJ',
  crew: 'Crew',
  press: 'Press',
  other: 'Other',
};
export const RELS = ['new', 'talking', 'worked', 'cold'] as const;
export type Rel = (typeof RELS)[number];
export const REL_INFO: Record<Rel, { label: string; pill: string; text: string }> = {
  new: { label: 'New', pill: 'p-out', text: 'Haven’t really talked yet.' },
  talking: { label: 'Talking', pill: 'p-info', text: 'In conversation now.' },
  worked: { label: 'Worked with us', pill: 'p-ok', text: 'We’ve done a show together.' },
  cold: { label: 'Cold', pill: 'p-out', text: 'Went nowhere, or no reply for a long time.' },
};
export const CHANNELS = ['email', 'call', 'text', 'dm', 'in_person', 'other'] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABEL: Record<Channel, string> = { email: 'Email', call: 'Call', text: 'Text', dm: 'IG DM', in_person: 'In person', other: 'Other' };

export type Contact = {
  id: number;
  name: string;
  kind: Kind;
  org: string;
  role: string;
  email: string;
  phone: string;
  instagram: string;
  city: string;
  covers: string;
  address: string;
  capacity: number;
  usual_terms: string;
  relationship: Rel;
  owner: string;
  notes: string;
  unconfirmed: number;
  follow_up: string | null;
  last_touch: string | null;
  archived: number;
};
export type Touch = { id: number; contact_id: number; day: string; channel: Channel; note: string; event_id: number | null; by_email: string; event_name: string | null };

/** "GH" for Greg Horbal. */
export const nameInitials = (n: string) =>
  n
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export function lastTalked(c: Contact, today: string) {
  if (!c.last_touch) return 'No touches logged';
  const d = daysBetween(c.last_touch, today);
  return d <= 0 ? 'Talked today' : d === 1 ? 'Talked yesterday' : `Talked ${d} days ago`;
}
export function dueText(fu: string, today: string) {
  const d = daysBetween(today, fu);
  return d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : `Due ${fmtDate(fu)}`;
}

export const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
export const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);

/** The contact form, cleaned: unknown types and relationships fall back, covers are tidied. */
export function readContact(f: FormData) {
  const kind = str(f, 'kind', 20);
  const rel = str(f, 'relationship', 20);
  const fu = str(f, 'follow_up', 10);
  return {
    name: str(f, 'name', 120),
    kind: ((KINDS as readonly string[]).includes(kind) ? kind : 'other') as Kind,
    org: str(f, 'org', 120),
    role: str(f, 'role', 120),
    email: str(f, 'email', 200),
    phone: str(f, 'phone', 40),
    instagram: str(f, 'instagram', 80).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, ''),
    city: str(f, 'city', 60),
    covers: str(f, 'covers', 600)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', '),
    // Venue details. Kept for any type, but the form only shows them for a venue.
    address: str(f, 'address', 300),
    capacity: Math.max(0, Math.min(100000, Math.round(Number(str(f, 'capacity', 12).replace(/[^0-9]/g, '')) || 0))),
    usual_terms: str(f, 'usual_terms', 300),
    relationship: ((RELS as readonly string[]).includes(rel) ? rel : 'new') as Rel,
    owner: str(f, 'owner', 40),
    notes: str(f, 'notes', 4000),
    unconfirmed: f.get('unconfirmed') ? 1 : 0,
    follow_up: validDate(fu) ? fu : null,
  };
}

export function getContact(db: D1Database, id: number) {
  return db.prepare('SELECT * FROM contacts WHERE id = ?').bind(id).first<Contact>();
}

async function quietDays(db: D1Database) {
  const s = (await allSettings(db)).find((x) => x.key === 'contacts.quiet_after_days');
  return Number(s?.value ?? 30) || 30;
}

/** Today: follow-ups due, this week, warm contacts gone quiet, and Act now shows with no agent. */
export async function loadToday(db: D1Database, today: string) {
  const [all, quiet, rules, dates, cover] = await Promise.all([
    db.prepare('SELECT * FROM contacts WHERE archived = 0 ORDER BY name COLLATE NOCASE').all<Contact>(),
    quietDays(db),
    radarRules(db),
    loadDates(db),
    coverage(db),
  ]);
  const list = all.results;
  const byFu = (a: Contact, b: Contact) => a.follow_up!.localeCompare(b.follow_up!);
  const due = list.filter((x) => x.follow_up && x.follow_up <= today).sort(byFu);
  const soon = list.filter((x) => x.follow_up && x.follow_up > today && x.follow_up <= addDays(today, 7)).sort(byFu);
  const cutoff = addDays(today, -quiet);
  const gone = list.filter(
    (x) => (x.relationship === 'talking' || x.relationship === 'worked') && !x.follow_up && (!x.last_touch || x.last_touch < cutoff),
  );
  const noAgent = dates.filter((d) => d.status === 'open' && flagsFor(d, dates, today, rules).includes('act') && !cover.has(d.artist.toLowerCase()));
  return { total: list.length, due, soon, gone, quiet, noAgent };
}

// Sorting and the extra filters on People. Each sort is a fixed SQL order (never built from the address).
// Empty values (no company, no follow-up...) always go last, whichever way it's sorted.
export const SORTS = {
  name: { label: 'Name', sql: 'name COLLATE NOCASE' },
  kind: { label: 'Type', sql: 'kind' },
  org: { label: 'Company', sql: "NULLIF(org, '') COLLATE NOCASE" },
  covers: { label: 'Represents', sql: "NULLIF(covers, '') COLLATE NOCASE" },
  rel: { label: 'Relationship', sql: "CASE relationship WHEN 'worked' THEN 0 WHEN 'talking' THEN 1 WHEN 'new' THEN 2 ELSE 3 END" },
  last: { label: 'Last talked', sql: 'last_touch' },
  fu: { label: 'Follow-up', sql: 'follow_up' },
} as const;
export type Sort = keyof typeof SORTS;
export const DUES = { late: 'Due or late', week: 'Due in 7 days', none: 'No follow-up set' } as const;
export type Due = keyof typeof DUES;

export type PeopleQuery = {
  q: string;
  kind: Kind | '';
  owner: string;
  rel: Rel | '';
  due: Due | '';
  covers: string;
  sort: Sort | '';
  dir: 'asc' | 'desc';
  view: 'cards' | 'table';
  archived: boolean;
};

/** Reads the People filters from the address, the same way the old page did. */
export function peopleQuery(sp: Record<string, string | string[] | undefined>): PeopleQuery {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? '';
  };
  const kind = one('kind');
  const rel = one('rel');
  const due = one('due');
  const sort = one('sort');
  return {
    q: one('q').trim().slice(0, 80),
    kind: (KINDS as readonly string[]).includes(kind) ? (kind as Kind) : '',
    owner: one('owner').trim().slice(0, 40),
    rel: (RELS as readonly string[]).includes(rel) ? (rel as Rel) : '',
    due: due in DUES ? (due as Due) : '',
    covers: one('covers').trim().slice(0, 60),
    sort: sort in SORTS ? (sort as Sort) : '',
    dir: one('dir') === 'desc' ? 'desc' : 'asc',
    view: one('view') === 'table' ? 'table' : 'cards',
    archived: one('archived') === '1',
  };
}

export async function loadPeople(db: D1Database, p: PeopleQuery, today: string) {
  const where = ['archived = ?'];
  const args: (string | number)[] = [p.archived ? 1 : 0];
  if (p.q) {
    where.push('(name LIKE ? OR org LIKE ? OR covers LIKE ? OR role LIKE ? OR city LIKE ? OR instagram LIKE ?)');
    for (let i = 0; i < 6; i++) args.push(`%${p.q}%`);
  }
  if (p.kind) {
    where.push('kind = ?');
    args.push(p.kind);
  }
  if (p.owner) {
    where.push('owner = ?');
    args.push(p.owner);
  }
  if (p.rel) {
    where.push('relationship = ?');
    args.push(p.rel);
  }
  if (p.due === 'late') {
    where.push('follow_up IS NOT NULL AND follow_up <= ?');
    args.push(today);
  } else if (p.due === 'week') {
    where.push('follow_up IS NOT NULL AND follow_up <= ?');
    args.push(addDays(today, 7));
  } else if (p.due === 'none') where.push('follow_up IS NULL');
  if (p.covers) {
    // Whole artist names in the comma separated covers list, any case.
    where.push("(',' || REPLACE(LOWER(covers), ', ', ',') || ',') LIKE ?");
    args.push(`%,${p.covers.toLowerCase()},%`);
  }
  const s = p.sort ? SORTS[p.sort].sql : '';
  const order = s ? `${s} IS NULL, ${s} ${p.dir === 'desc' ? 'DESC' : 'ASC'}, name COLLATE NOCASE` : 'org COLLATE NOCASE, name COLLATE NOCASE';
  const [rows, owners, covers] = await Promise.all([
    db.prepare(`SELECT * FROM contacts WHERE ${where.join(' AND ')} ORDER BY ${order}`).bind(...args).all<Contact>(),
    db.prepare("SELECT DISTINCT owner FROM contacts WHERE owner != '' ORDER BY owner").all<{ owner: string }>(),
    db.prepare("SELECT covers FROM contacts WHERE covers != ''").all<{ covers: string }>(),
  ]);
  // Every artist anyone covers, for the Covers filter.
  const artists = new Map<string, string>();
  for (const r of covers.results) for (const a of r.covers.split(',').map((x) => x.trim()).filter(Boolean)) if (!artists.has(a.toLowerCase())) artists.set(a.toLowerCase(), a);
  return {
    list: rows.results,
    owners: owners.results.map((o) => o.owner),
    artists: [...artists.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
  };
}

/** Every active contact's name, for linking typed names to Contacts (components/contactLinks.tsx). */
export async function loadContactRefs(db: D1Database) {
  return (await db.prepare('SELECT id, name, kind FROM contacts WHERE archived = 0 ORDER BY name COLLATE NOCASE').all<{ id: number; name: string; kind: Kind }>()).results;
}

/** Names the Artist box suggests: artist contacts, the watchlist, artists an agent represents, and acts on any show.
 *  Each name once (case ignored), A to Z. Owners and SOC people only: the Deal Desk isn't open to partners. */
export async function loadArtistNames(db: D1Database): Promise<string[]> {
  const [contacts, watch, covers, shows] = await db.batch([
    db.prepare("SELECT name FROM contacts WHERE archived = 0 AND kind = 'artist'"),
    db.prepare('SELECT name FROM radar_artists'),
    db.prepare("SELECT covers FROM contacts WHERE archived = 0 AND covers != ''"),
    db.prepare("SELECT artist, artists_json FROM events WHERE status != 'cancelled'"),
  ]);
  const out = new Map<string, string>();
  const add = (n: unknown) => {
    const v = String(n ?? '').trim();
    if (v && !out.has(v.toLowerCase())) out.set(v.toLowerCase(), v);
  };
  for (const r of contacts.results as { name: string }[]) add(r.name);
  for (const r of watch.results as { name: string }[]) add(r.name);
  for (const r of covers.results as { covers: string }[]) r.covers.split(',').forEach(add);
  for (const r of shows.results as { artist: string; artists_json: string | null }[]) {
    add(r.artist);
    try {
      for (const a of JSON.parse(r.artists_json ?? '[]') as { name?: string }[]) add(a?.name);
    } catch {}
  }
  return [...out.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

/** What the Deal Desk editor can fill in from: venue details, each artist's agent, and each backer's last terms.
 *  The editor copies these into the deal (and only into empty boxes), so a later change here never alters a deal. */
export type DealLookup = {
  venues: { name: string; address: string; capacity: number; terms: string }[];
  agents: { name: string; email: string; kind: string; covers: string[] }[];
  lastTerms: Record<string, { kind: string; value: number; max: number; min: number; risk: string; from: string }>;
};

export async function loadDealLookup(db: D1Database, eventId: number): Promise<DealLookup> {
  const [v, a, ev] = await Promise.all([
    db.prepare("SELECT name, address, capacity, usual_terms FROM contacts WHERE archived = 0 AND kind = 'venue' ORDER BY name COLLATE NOCASE")
      .all<{ name: string; address: string; capacity: number; usual_terms: string }>(),
    db.prepare("SELECT name, email, kind, covers FROM contacts WHERE archived = 0 AND kind IN ('agent', 'manager') ORDER BY CASE kind WHEN 'agent' THEN 0 ELSE 1 END, last_touch DESC, name COLLATE NOCASE")
      .all<{ name: string; email: string; kind: string; covers: string }>(),
    // Newest first, so the first time we see a backer's name is their latest deal.
    db.prepare("SELECT name, backers_json FROM events WHERE id != ? ORDER BY date DESC, id DESC LIMIT 200").bind(eventId)
      .all<{ name: string; backers_json: string }>(),
  ]);
  const lastTerms: DealLookup['lastTerms'] = {};
  for (const e of ev.results) {
    let bs: { name?: string; pool?: boolean; kind?: string; value?: number; max?: number; min?: number; risk?: string }[] = [];
    try {
      bs = JSON.parse(e.backers_json);
    } catch {}
    for (const b of bs) {
      const k = (b.name ?? '').trim().toLowerCase();
      if (!k || b.pool || lastTerms[k]) continue;
      lastTerms[k] = { kind: b.kind ?? 'pct', value: Number(b.value) || 0, max: Number(b.max) || 0, min: Number(b.min) || 0, risk: b.risk === 'first' ? 'first' : 'share', from: e.name };
    }
  }
  return {
    venues: v.results.map((x) => ({ name: x.name, address: x.address, capacity: Number(x.capacity) || 0, terms: x.usual_terms })),
    agents: a.results.map((x) => ({ name: x.name, email: x.email, kind: x.kind, covers: x.covers.split(',').map((s) => s.trim()).filter(Boolean) })),
    lastTerms,
  };
}

/** People who cover an artist: exact matches in the covers list first, else anything close. */
export async function loadCovers(db: D1Database, artist: string): Promise<Contact[]> {
  if (!artist) return [];
  const rows = (
    await db
      .prepare(
        "SELECT * FROM contacts WHERE archived = 0 AND (',' || REPLACE(LOWER(covers), ', ', ',') || ',') LIKE ? ORDER BY CASE kind WHEN 'agent' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, last_touch DESC",
      )
      .bind(`%,${artist.toLowerCase()},%`)
      .all<Contact>()
  ).results;
  if (rows.length) return rows;
  return (await db.prepare('SELECT * FROM contacts WHERE archived = 0 AND covers LIKE ? LIMIT 12').bind(`%${artist}%`).all<Contact>()).results;
}

/** One contact with their timeline, the shows to pick from, and upcoming radar dates for artists they cover. */
export async function loadContactPage(db: D1Database, id: number, today: string) {
  const x = await getContact(db, id);
  if (!x) return null;
  const [touches, events, dates] = await Promise.all([
    db
      .prepare('SELECT t.*, e.name AS event_name FROM contact_touches t LEFT JOIN events e ON e.id = t.event_id WHERE contact_id = ? ORDER BY day DESC, t.id DESC')
      .bind(x.id)
      .all<Touch>(),
    db.prepare("SELECT id, name, date FROM events WHERE status != 'cancelled' ORDER BY date DESC LIMIT 30").all<{ id: number; name: string; date: string }>(),
    loadDates(db),
  ]);
  const covered = x.covers
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const shows = dates.filter((d) => covered.includes(d.artist.toLowerCase()) && d.date >= today);
  return { x, touches: touches.results, events: events.results, shows };
}
