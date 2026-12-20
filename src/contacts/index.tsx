/** @jsxImportSource hono/jsx */
// Contacts: agents, venues, promoters, collectives and crew. A Today screen of who needs a follow-up,
// contact pages with a timeline of every touch, "who covers this artist?", and a CSV export.
// It only records conversations. It never sends anything to anyone.

import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import { render, flash, takeFlash } from '../lib/page';
import { allSettings, logStatement } from '../lib/db';
import { Card, FlashBanner } from '../views/parts';
import { fmtDate } from '../deals/editor';
import { addDays, flagsFor, todayCentral } from '../radar/flags';
import { coverage, loadDates, radarRules } from '../radar';

const contacts = new Hono<AppEnv>();
contacts.use('*', requireCap('tools'));

const TOOL = 'contacts';
const who = (c: Context<AppEnv>) => c.get('user').email;
const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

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
  relationship: Rel;
  owner: string;
  notes: string;
  unconfirmed: number;
  follow_up: string | null;
  last_touch: string | null;
  archived: number;
};
type Touch = { id: number; contact_id: number; day: string; channel: Channel; note: string; event_id: number | null; by_email: string; event_name: string | null };

const KINDS = ['agent', 'manager', 'venue', 'promoter', 'collective', 'artist', 'crew', 'press', 'other'] as const;
type Kind = (typeof KINDS)[number];
const KIND_LABEL: Record<Kind, string> = {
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
const RELS = ['new', 'talking', 'worked', 'cold'] as const;
type Rel = (typeof RELS)[number];
const REL_INFO: Record<Rel, { label: string; pill: string; text: string }> = {
  new: { label: 'New', pill: 'p-out', text: 'Haven’t really talked yet.' },
  talking: { label: 'Talking', pill: 'p-info', text: 'In conversation now.' },
  worked: { label: 'Worked with us', pill: 'p-ok', text: 'We’ve done a show together.' },
  cold: { label: 'Cold', pill: 'p-out', text: 'Went nowhere, or no reply for a long time.' },
};
const CHANNELS = ['email', 'call', 'text', 'dm', 'in_person', 'other'] as const;
type Channel = (typeof CHANNELS)[number];
const CHANNEL_LABEL: Record<Channel, string> = { email: 'Email', call: 'Call', text: 'Text', dm: 'IG DM', in_person: 'In person', other: 'Other' };

const initials = (n: string) =>
  n
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}
function lastTalked(c: Contact, today: string) {
  if (!c.last_touch) return 'No touches logged';
  const d = daysBetween(c.last_touch, today);
  return d <= 0 ? 'Talked today' : d === 1 ? 'Talked yesterday' : `Talked ${d} days ago`;
}
function dueText(fu: string, today: string) {
  const d = daysBetween(today, fu);
  return d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : `Due ${fmtDate(fu)}`;
}

async function quietDays(db: D1Database) {
  const s = (await allSettings(db)).find((x) => x.key === 'contacts.quiet_after_days');
  return Number(s?.value ?? 30) || 30;
}

const help = {
  title: 'Contacts',
  guide: '/help/contacts/daily-routine',
  body: (
    <>
      <p>
        <b>Today</b> shows who needs you: follow-ups that are due, warm contacts who’ve gone quiet, and Act now shows on the
        Tour radar with no known agent.
      </p>
      <p>
        After any call, email or DM, open the contact and use <b>Log a touch</b>: channel, one line, and when to follow up.
        It takes about 10 seconds.
      </p>
      <p>
        <b>Who covers…</b> looks up an artist and shows which agent or manager to ask. It never sends a message for you.
      </p>
      <p>
        <a href="/help/contacts/fields">What each field means</a>
      </p>
    </>
  ),
};

function Tabs({ active }: { active: 'today' | 'people' }) {
  return (
    <div class="tool-head">
      <nav class="seg tabs-seg" aria-label="Contacts views">
        <a class="seg-item" href="/contacts" aria-current={active === 'today' ? 'page' : undefined}>
          Today
        </a>
        <a class="seg-item" href="/contacts/people" aria-current={active === 'people' ? 'page' : undefined}>
          People
        </a>
      </nav>
      <div class="btns">
        <a class="btn" href="/contacts/export.csv">
          Export CSV
        </a>
        <a class="btn pri" href="/contacts/new">
          + Add contact
        </a>
      </div>
    </div>
  );
}

function PersonCard({ c, today, why }: { c: Contact; today: string; why?: string }) {
  const overdue = c.follow_up && c.follow_up < today;
  return (
    <a class={`card link-card contact-card k-${c.kind}${overdue ? ' overdue' : ''}`} href={`/contacts/${c.id}`}>
      <div class="contact-top">
        <span class="av tint">{initials(c.name)}</span>
        <span class="contact-id">
          <b>{c.name}</b>
          <small>{[c.role || KIND_LABEL[c.kind], c.org !== c.name && c.org].filter(Boolean).join(' · ')}</small>
        </span>
        <span class={`rel-dot r-${c.relationship}`} title={REL_INFO[c.relationship].label}></span>
      </div>
      {why && <p class="contact-why">{why}</p>}
      <div class="contact-foot">
        <span>{lastTalked(c, today)}</span>
        {c.follow_up && <span class={overdue ? 'neg strong' : ''}>{dueText(c.follow_up, today)}</span>}
        {c.unconfirmed ? <span class="pill p-hold">Unconfirmed</span> : null}
      </div>
    </a>
  );
}

// ---------- Today ----------

contacts.get('/', async (c) => {
  const db = c.env.DB;
  const today = todayCentral();
  const [all, quiet, rules, dates, cover] = await Promise.all([
    db.prepare('SELECT * FROM contacts WHERE archived = 0 ORDER BY name COLLATE NOCASE').all<Contact>(),
    quietDays(db),
    radarRules(db),
    loadDates(db),
    coverage(db),
  ]);
  const list = all.results;
  const due = list.filter((x) => x.follow_up && x.follow_up <= addDays(today, 0)).sort((a, b) => a.follow_up!.localeCompare(b.follow_up!));
  const soon = list.filter((x) => x.follow_up && x.follow_up > today && x.follow_up <= addDays(today, 7)).sort((a, b) => a.follow_up!.localeCompare(b.follow_up!));
  const cutoff = addDays(today, -quiet);
  const gone = list.filter(
    (x) => (x.relationship === 'talking' || x.relationship === 'worked') && !x.follow_up && (!x.last_touch || x.last_touch < cutoff),
  );
  const noAgent = dates
    .filter((d) => d.status === 'open' && flagsFor(d, dates, today, rules).includes('act') && !cover.has(d.artist.toLowerCase()))
    .map((d) => d);

  return render(
    c,
    { title: 'Contacts', nav: 'contacts', help },
    <>
      <FlashBanner flash={takeFlash(c)} />
      <Tabs active="today" />
      {list.length === 0 ? (
        <Card>
          <p>No contacts yet.</p>
          <p class="faint">
            Add your first one, or load the starter list: about 27 people and places from our notes (THE.TEAM, Cheer Up
            Charlies, the Feb 27 venues, the collectives). Anything we haven’t checked is marked Unconfirmed.
          </p>
          <form method="post" action="/contacts/starter" class="btns mt">
            <button class="btn pri">Load the starter list</button>
            <a class="btn" href="/contacts/new">
              Add a contact
            </a>
          </form>
        </Card>
      ) : (
        <>
          <form method="get" action="/contacts/covers" class="card covers-search">
            <label class="f">
              <span>Who covers this artist?</span>
              <span class="add-inline">
                <input class="in" name="artist" placeholder="e.g. 2hollis" required />
                <button class="btn">Look up</button>
              </span>
            </label>
          </form>

          <h2 class="section-title serif">
            Follow up now <small class="faint">{due.length}</small>
          </h2>
          {due.length ? (
            <div class="contact-grid">
              {due.map((x) => (
                <PersonCard c={x} today={today} why={x.notes.split('\n')[0]?.slice(0, 120)} />
              ))}
            </div>
          ) : (
            <p class="faint">Nothing due. Nice.</p>
          )}

          {soon.length > 0 && (
            <>
              <h2 class="section-title serif">
                This week <small class="faint">{soon.length}</small>
              </h2>
              <div class="contact-grid">
                {soon.map((x) => (
                  <PersonCard c={x} today={today} />
                ))}
              </div>
            </>
          )}

          <h2 class="section-title serif">
            Gone quiet <small class="faint">{gone.length}</small>
          </h2>
          {gone.length ? (
            <div class="contact-grid">
              {gone.map((x) => (
                <PersonCard c={x} today={today} why={`Warm, but no touch in ${quiet}+ days and no follow-up set.`} />
              ))}
            </div>
          ) : (
            <p class="faint">Every warm contact has been touched in the last {quiet} days or has a follow-up set.</p>
          )}

          <h2 class="section-title serif">
            Act now shows with no agent <small class="faint">{noAgent.length}</small>
          </h2>
          {noAgent.length ? (
            <div class="tbox">
              <table class="stack-mobile">
                <tbody>
                  {noAgent.map((d) => (
                    <tr>
                      <td data-label="Artist">
                        <div class="cell">
                          <b>{d.artist}</b>
                        </div>
                      </td>
                      <td data-label="Show">
                        <div class="cell">
                          {fmtDate(d.date)} · {d.venue || 'venue TBA'}
                        </div>
                      </td>
                      <td data-label="" class="r">
                        <div class="cell">
                          <a class="btn sm" href={`/contacts/new?covers=${encodeURIComponent(d.artist)}`}>
                            Add their agent
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p class="faint">Every Act now show on the Tour radar has a known agent.</p>
          )}
        </>
      )}
    </>,
  );
});

// ---------- People ----------

contacts.get('/people', async (c) => {
  const db = c.env.DB;
  const today = todayCentral();
  const q = (c.req.query('q') ?? '').trim().slice(0, 80);
  const kind = (KINDS as readonly string[]).includes(c.req.query('kind') ?? '') ? (c.req.query('kind') as Kind) : '';
  const owner = (c.req.query('owner') ?? '').trim().slice(0, 40);
  const view = c.req.query('view') === 'table' ? 'table' : 'cards';
  const archived = c.req.query('archived') === '1';
  const where = ['archived = ?'];
  const args: (string | number)[] = [archived ? 1 : 0];
  if (q) {
    where.push("(name LIKE ? OR org LIKE ? OR covers LIKE ? OR role LIKE ? OR city LIKE ? OR instagram LIKE ?)");
    for (let i = 0; i < 6; i++) args.push(`%${q}%`);
  }
  if (kind) {
    where.push('kind = ?');
    args.push(kind);
  }
  if (owner) {
    where.push('owner = ?');
    args.push(owner);
  }
  const [rows, owners] = await Promise.all([
    db.prepare(`SELECT * FROM contacts WHERE ${where.join(' AND ')} ORDER BY org COLLATE NOCASE, name COLLATE NOCASE`).bind(...args).all<Contact>(),
    db.prepare("SELECT DISTINCT owner FROM contacts WHERE owner != '' ORDER BY owner").all<{ owner: string }>(),
  ]);
  const list = rows.results;
  const qs = (o: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(kind && { kind }), ...(owner && { owner }), ...(view === 'table' && { view }), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/contacts/people${s ? `?${s}` : ''}`;
  };
  return render(
    c,
    { title: 'Contacts', nav: 'contacts', help },
    <>
      <FlashBanner flash={takeFlash(c)} />
      <Tabs active="people" />
      <form method="get" class="filters people-filters">
        <input class="in" type="search" name="q" value={q} placeholder="Search name, company, artist, city" aria-label="Search contacts" data-hotkey="/" />
        <select class="in" name="kind" data-autosubmit aria-label="Type">
          <option value="">All types</option>
          {KINDS.map((k) => (
            <option value={k} selected={k === kind}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        {owners.results.length > 0 && (
          <select class="in" name="owner" data-autosubmit aria-label="Owner">
            <option value="">Anyone’s</option>
            {owners.results.map((o) => (
              <option value={o.owner} selected={o.owner === owner}>
                {o.owner}’s
              </option>
            ))}
          </select>
        )}
        {view === 'table' && <input type="hidden" name="view" value="table" />}
        <button class="btn">Search</button>
        <span class="seg" role="group" aria-label="Layout">
          <a class="seg-item" href={qs({ view: '' })} aria-current={view === 'cards' ? 'page' : undefined}>
            Cards
          </a>
          <a class="seg-item" href={qs({ view: 'table' })} aria-current={view === 'table' ? 'page' : undefined}>
            Table
          </a>
        </span>
      </form>
      <p class="small faint">
        {list.length} {list.length === 1 ? 'contact' : 'contacts'}
        {archived ? ' in the archive' : ''} ·{' '}
        <a href={archived ? '/contacts/people' : '/contacts/people?archived=1'}>{archived ? 'Back to active' : 'Archived'}</a>
      </p>
      {list.length === 0 ? (
        <Card>
          <p class="faint">No one matches. Try fewer words, or add them.</p>
        </Card>
      ) : view === 'cards' ? (
        <div class="contact-grid">
          {list.map((x) => (
            <PersonCard c={x} today={today} />
          ))}
        </div>
      ) : (
        <div class="tbox">
          <table class="stack-mobile">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Company</th>
                <th>Covers</th>
                <th>Relationship</th>
                <th>Last talked</th>
                <th>Follow-up</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr>
                  <td data-label="Name">
                    <div class="cell">
                      <a class="strong" href={`/contacts/${x.id}`}>
                        {x.name}
                      </a>
                    </div>
                  </td>
                  <td data-label="Type">
                    <div class="cell">{KIND_LABEL[x.kind]}</div>
                  </td>
                  <td data-label="Company">
                    <div class="cell">{x.org || '—'}</div>
                  </td>
                  <td data-label="Covers">
                    <div class="cell">{x.covers || '—'}</div>
                  </td>
                  <td data-label="Relationship">
                    <div class="cell">
                      <span class={`pill ${REL_INFO[x.relationship].pill}`}>{REL_INFO[x.relationship].label}</span>
                    </div>
                  </td>
                  <td data-label="Last talked">
                    <div class="cell">{x.last_touch ? fmtDate(x.last_touch) : '—'}</div>
                  </td>
                  <td data-label="Follow-up">
                    <div class={`cell${x.follow_up && x.follow_up < today ? ' neg strong' : ''}`}>{x.follow_up ? fmtDate(x.follow_up) : '—'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>,
  );
});

// ---------- Who covers ----------

contacts.get('/covers', async (c) => {
  const artist = (c.req.query('artist') ?? '').trim().slice(0, 80);
  const today = todayCentral();
  const rows = artist
    ? (
        await c.env.DB
          .prepare("SELECT * FROM contacts WHERE archived = 0 AND (',' || REPLACE(LOWER(covers), ', ', ',') || ',') LIKE ? ORDER BY CASE kind WHEN 'agent' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, last_touch DESC")
          .bind(`%,${artist.toLowerCase()},%`)
          .all<Contact>()
      ).results
    : [];
  const loose = artist && !rows.length
    ? (await c.env.DB.prepare('SELECT * FROM contacts WHERE archived = 0 AND covers LIKE ? LIMIT 12').bind(`%${artist}%`).all<Contact>()).results
    : [];
  return render(
    c,
    { title: 'Who covers…', nav: 'contacts', help },
    <>
      <p class="crumbs">
        <a href="/contacts">Contacts</a> / Who covers
      </p>
      <form method="get" class="card covers-search">
        <label class="f">
          <span>Artist</span>
          <span class="add-inline">
            <input class="in" name="artist" value={artist} placeholder="e.g. 2hollis" required />
            <button class="btn pri">Look up</button>
          </span>
        </label>
      </form>
      {artist && (
        <>
          <h2 class="section-title serif">{artist}</h2>
          {rows.length || loose.length ? (
            <div class="contact-grid">
              {[...rows, ...loose].map((x) => (
                <PersonCard c={x} today={today} why={`${REL_INFO[x.relationship].label}. Covers ${x.covers}.`} />
              ))}
            </div>
          ) : (
            <Card>
              <p>We don’t know who covers {artist} yet.</p>
              <p class="faint">Ask an agent we already talk to, then add them here so the Tour radar can show it.</p>
              <a class="btn pri mt" href={`/contacts/new?covers=${encodeURIComponent(artist)}`}>
                Add who covers {artist}
              </a>
            </Card>
          )}
        </>
      )}
    </>,
  );
});

// ---------- Contact form ----------

function ContactForm({ x, action, submit }: { x: Partial<Contact>; action: string; submit: string }) {
  return (
    <form method="post" action={action} class="form two">
      <label class="f">
        Name
        <input class="in" name="name" value={x.name ?? ''} required autocomplete="off" />
      </label>
      <label class="f">
        Type
        <select class="in" name="kind">
          {KINDS.map((k) => (
            <option value={k} selected={k === (x.kind ?? 'agent')}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <label class="f">
        Company
        <input class="in" name="org" value={x.org ?? ''} placeholder="Agency, venue or crew" />
      </label>
      <label class="f">
        Role
        <input class="in" name="role" value={x.role ?? ''} placeholder="e.g. VP Agent" />
      </label>
      <label class="f">
        Email
        <input class="in" type="email" name="email" value={x.email ?? ''} autocomplete="off" />
      </label>
      <label class="f">
        Phone
        <input class="in" type="tel" name="phone" value={x.phone ?? ''} autocomplete="off" />
      </label>
      <label class="f">
        Instagram
        <input class="in" name="instagram" value={x.instagram ?? ''} placeholder="@handle" />
      </label>
      <label class="f">
        City
        <input class="in" name="city" value={x.city ?? 'Austin'} />
      </label>
      <label class="f wide-field">
        <span>Covers (artists they represent)</span>
        <input class="in" name="covers" value={x.covers ?? ''} placeholder="Comma separated, same spelling as the Tour radar watchlist" />
      </label>
      <label class="f">
        Relationship
        <select class="in" name="relationship">
          {RELS.map((r) => (
            <option value={r} selected={r === (x.relationship ?? 'new')}>
              {REL_INFO[r].label}
            </option>
          ))}
        </select>
      </label>
      <label class="f">
        <span>Owner (who keeps this relationship)</span>
        <input class="in" name="owner" value={x.owner ?? ''} placeholder="e.g. Joshua" />
      </label>
      <label class="f">
        Next follow-up
        <input class="in" type="date" name="follow_up" value={x.follow_up ?? ''} />
      </label>
      <label class="f check-f">
        <input type="checkbox" name="unconfirmed" value="1" checked={!!x.unconfirmed} />
        <span>Unconfirmed (from notes, not yet checked)</span>
      </label>
      <label class="f wide-field">
        Notes
        <textarea class="in" name="notes" rows={4}>
          {x.notes ?? ''}
        </textarea>
      </label>
      <div class="form-end">
        <button class="btn pri" type="submit">
          {submit}
        </button>
      </div>
    </form>
  );
}

function readContact(f: FormData) {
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
    relationship: ((RELS as readonly string[]).includes(rel) ? rel : 'new') as Rel,
    owner: str(f, 'owner', 40),
    notes: str(f, 'notes', 4000),
    unconfirmed: f.get('unconfirmed') ? 1 : 0,
    follow_up: validDate(fu) ? fu : null,
  };
}

contacts.get('/new', (c) =>
  render(
    c,
    { title: 'Add a contact', nav: 'contacts', help },
    <>
      <p class="crumbs">
        <a href="/contacts">Contacts</a> / New
      </p>
      <Card>
        <ContactForm x={{ covers: (c.req.query('covers') ?? '').slice(0, 80), kind: c.req.query('covers') ? 'agent' : 'agent' }} action="/contacts" submit="Add contact" />
      </Card>
    </>,
  ),
);

contacts.post('/', async (c) => {
  const x = readContact(await c.req.formData());
  if (!x.name) {
    flash(c, 'err', 'A contact needs a name.');
    return c.redirect('/contacts/new', 303);
  }
  const r = await c.env.DB
    .prepare(
      `INSERT INTO contacts (name, kind, org, role, email, phone, instagram, city, covers, relationship, owner, notes, unconfirmed, follow_up, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(x.name, x.kind, x.org, x.role, x.email, x.phone, x.instagram, x.city, x.covers, x.relationship, x.owner, x.notes, x.unconfirmed, x.follow_up, who(c))
    .run();
  const id = r.meta.last_row_id;
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: id, action: 'create', summary: `Added ${x.name}${x.org ? `, ${x.org}` : ''}` }).run();
  flash(c, 'ok', `Added ${x.name}.`);
  return c.redirect(`/contacts/${id}`, 303);
});

// ---------- Contact page ----------

async function getContact(c: Context<AppEnv>) {
  return c.env.DB.prepare('SELECT * FROM contacts WHERE id = ?').bind(Number(c.req.param('id'))).first<Contact>();
}

contacts.get('/:id{[0-9]+}', async (c) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  const db = c.env.DB;
  const today = todayCentral();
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
  const handle = x.instagram.replace(/^@/, '');
  return render(
    c,
    {
      title: x.name,
      nav: 'contacts',
      help: {
        ...help,
        body: (
          <>
            <p>Everything about one contact. The left side is the log of every conversation, newest first.</p>
            <p>
              <b>Log a touch</b> after any call, email or DM. Pick when to follow up and it shows on the Today screen on that
              day. <b>Follow-up done</b> clears it.
            </p>
            <p>Edit details on the right and press Save. Archive hides someone without deleting their history.</p>
          </>
        ),
      },
    },
    <>
      <p class="crumbs">
        <a href="/contacts">Contacts</a> / <a href="/contacts/people">People</a> / {x.name}
      </p>
      <FlashBanner flash={takeFlash(c)} />
      <div class={`contact-hero k-${x.kind}`}>
        <span class="av tint lg">{initials(x.name)}</span>
        <div>
          <p class="contact-sub">
            {[x.role || KIND_LABEL[x.kind], x.org !== x.name && x.org, x.city].filter(Boolean).join(' · ')}
          </p>
          <p class="btns">
            <span class={`pill ${REL_INFO[x.relationship].pill}`}>{REL_INFO[x.relationship].label}</span>
            {x.unconfirmed ? <span class="pill p-hold">Unconfirmed</span> : null}
            {x.archived ? <span class="pill p-out">Archived</span> : null}
            <span class="small faint">{lastTalked(x, today)}</span>
          </p>
          <p class="btns">
            {x.email && (
              <>
                <a class="btn sm" href={`mailto:${x.email}`}>
                  Email
                </a>
                <button class="btn sm ghost" type="button" data-copy-text={x.email}>
                  Copy email
                </button>
              </>
            )}
            {x.phone && (
              <a class="btn sm" href={`tel:${x.phone.replace(/[^\d+]/g, '')}`}>
                Call
              </a>
            )}
            {handle && (
              <a class="btn sm" href={`https://instagram.com/${encodeURIComponent(handle)}`} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            )}
          </p>
        </div>
      </div>

      <div class="contact-layout">
        <div>
          <Card title="Log a touch" class={x.follow_up && x.follow_up <= today ? 'due-card' : ''}>
            {x.follow_up && (
              <form method="post" action={`/contacts/${x.id}/followup-done`} class="fu-line">
                <span class={x.follow_up < today ? 'neg strong' : ''}>Follow-up: {dueText(x.follow_up, today)}</span>
                <button class="btn sm">Follow-up done</button>
              </form>
            )}
            <form method="post" action={`/contacts/${x.id}/touch`} class="form two" id="log">
              <label class="f">
                When
                <input class="in" type="date" name="day" value={today} max={today} required />
              </label>
              <label class="f">
                How
                <select class="in" name="channel">
                  {CHANNELS.map((ch) => (
                    <option value={ch} selected={ch === (x.kind === 'agent' ? 'email' : 'dm')}>
                      {CHANNEL_LABEL[ch]}
                    </option>
                  ))}
                </select>
              </label>
              <label class="f wide-field">
                What was said
                <input class="in" name="note" placeholder="One line" maxlength={500} />
              </label>
              <label class="f">
                About a show
                <select class="in" name="event_id">
                  <option value="">No show</option>
                  {events.results.map((e) => (
                    <option value={e.id}>
                      {e.name}
                      {e.date ? `, ${fmtDate(e.date)}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label class="f">
                Next follow-up
                <select class="in" name="next">
                  <option value="keep">{x.follow_up ? `Keep (${fmtDate(x.follow_up)})` : 'None'}</option>
                  <option value="3">In 3 days</option>
                  <option value="7">In a week</option>
                  <option value="14">In 2 weeks</option>
                  {x.follow_up && <option value="none">Clear it</option>}
                </select>
              </label>
              <div class="form-end">
                <button class="btn pri" type="submit">
                  Log it
                </button>
              </div>
            </form>
          </Card>

          <h2 class="section-title serif">Timeline</h2>
          {touches.results.length ? (
            <ol class="timeline">
              {touches.results.map((t) => (
                <li>
                  <span class="tl-dot" aria-hidden="true"></span>
                  <div>
                    <div class="tl-head">
                      <b>{CHANNEL_LABEL[t.channel]}</b>
                      <span class="faint small">
                        {fmtDate(t.day)} · {t.by_email.split('@')[0]}
                      </span>
                    </div>
                    {t.note && <p>{t.note}</p>}
                    {t.event_id && (
                      <a class="small" href={`/deals/${t.event_id}`}>
                        {t.event_name ?? 'Event'}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p class="faint">Nothing logged yet. Log your first touch above.</p>
          )}
        </div>

        <aside class="contact-side">
          {(x.covers || shows.length > 0) && (
            <Card title="Covers">
              <p>
                {x.covers.split(',').map((a, i) => (
                  <>
                    {i > 0 && ', '}
                    <a href={`/contacts/covers?artist=${encodeURIComponent(a.trim())}`}>{a.trim()}</a>
                  </>
                ))}
              </p>
              {shows.length > 0 && (
                <ul class="rows">
                  {shows.map((d) => (
                    <li class="row">
                      <span>
                        <a href={`/radar/dates/${d.id}`}>{d.artist}</a>
                        <small>
                          {fmtDate(d.date)} · {d.city}
                        </small>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          <Card title="Details">
            <ContactForm x={x} action={`/contacts/${x.id}/save`} submit="Save" />
          </Card>
          <form method="post" action={`/contacts/${x.id}/archive`}>
            <button class="btn ghost sm" data-confirm={x.archived ? undefined : `Archive ${x.name}? Their history stays and you can bring them back.`} data-confirm-ok="Archive">
              {x.archived ? 'Bring back from the archive' : 'Archive this contact'}
            </button>
          </form>
        </aside>
      </div>
    </>,
  );
});

contacts.post('/:id{[0-9]+}/save', async (c) => {
  const prev = await getContact(c);
  if (!prev) return c.notFound();
  const x = readContact(await c.req.formData());
  if (!x.name) {
    flash(c, 'err', 'A contact needs a name.');
    return c.redirect(`/contacts/${prev.id}`, 303);
  }
  const changed = (Object.keys(x) as (keyof typeof x)[]).filter((k) => String(x[k] ?? '') !== String(prev[k] ?? ''));
  if (!changed.length) {
    flash(c, 'ok', 'No changes to save.');
    return c.redirect(`/contacts/${prev.id}`, 303);
  }
  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `UPDATE contacts SET name = ?, kind = ?, org = ?, role = ?, email = ?, phone = ?, instagram = ?, city = ?, covers = ?,
         relationship = ?, owner = ?, notes = ?, unconfirmed = ?, follow_up = ? WHERE id = ?`,
      )
      .bind(x.name, x.kind, x.org, x.role, x.email, x.phone, x.instagram, x.city, x.covers, x.relationship, x.owner, x.notes, x.unconfirmed, x.follow_up, prev.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: prev.id, action: 'update', summary: `${x.name}: ${changed.join(', ')}` }),
  ]);
  flash(c, 'ok', 'Saved.');
  return c.redirect(`/contacts/${prev.id}`, 303);
});

contacts.post('/:id{[0-9]+}/touch', async (c) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  const f = await c.req.formData();
  const today = todayCentral();
  let day = str(f, 'day', 10);
  if (!validDate(day) || day > today) day = today;
  const ch = str(f, 'channel', 20);
  const channel = ((CHANNELS as readonly string[]).includes(ch) ? ch : 'other') as Channel;
  const note = str(f, 'note', 500);
  const ev = Number(f.get('event_id')) || null;
  const next = str(f, 'next', 10);
  const fu = next === 'none' ? null : ['3', '7', '14'].includes(next) ? addDays(today, Number(next)) : x.follow_up;
  const last = !x.last_touch || day > x.last_touch ? day : x.last_touch;
  const rel = x.relationship === 'new' ? 'talking' : x.relationship;
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO contact_touches (contact_id, day, channel, note, event_id, by_email) VALUES (?, ?, ?, ?, ?, ?)').bind(x.id, day, channel, note, ev, who(c)),
    c.env.DB.prepare('UPDATE contacts SET last_touch = ?, follow_up = ?, relationship = ? WHERE id = ?').bind(last, fu, rel, x.id),
    logStatement(c.env.DB, {
      actor: who(c),
      tool: TOOL,
      entity: 'contact',
      entityId: x.id,
      action: 'touch',
      summary: `${x.name}: ${CHANNEL_LABEL[channel]}${note ? `, ${note.slice(0, 120)}` : ''}`,
      eventId: ev ? String(ev) : null,
    }),
  ]);
  flash(c, 'ok', fu && fu !== x.follow_up ? `Logged. Follow up ${fmtDate(fu)}.` : 'Logged.');
  return c.redirect(`/contacts/${x.id}`, 303);
});

contacts.post('/:id{[0-9]+}/followup-done', async (c) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  await c.env.DB.prepare('UPDATE contacts SET follow_up = NULL WHERE id = ?').bind(x.id).run();
  flash(c, 'ok', 'Follow-up cleared. Log a touch if you talked.');
  return c.redirect(`/contacts/${x.id}`, 303);
});

contacts.post('/:id{[0-9]+}/archive', async (c) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  const to = x.archived ? 0 : 1;
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE contacts SET archived = ? WHERE id = ?').bind(to, x.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: x.id, action: to ? 'disable' : 'enable', summary: `${to ? 'Archived' : 'Brought back'} ${x.name}` }),
  ]);
  flash(c, 'ok', to ? `${x.name} is archived.` : `${x.name} is back.`, to ? { undo: { action: `/contacts/${x.id}/archive` } } : {});
  return c.redirect(to ? '/contacts/people' : `/contacts/${x.id}`, 303);
});

// ---------- Export ----------

const csvCell = (v: unknown) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheets running it as a formula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

contacts.get('/export.csv', async (c) => {
  const rows = (await c.env.DB.prepare('SELECT * FROM contacts ORDER BY archived, name COLLATE NOCASE').all<Contact>()).results;
  const cols: (keyof Contact)[] = ['name', 'kind', 'org', 'role', 'email', 'phone', 'instagram', 'city', 'covers', 'relationship', 'owner', 'last_touch', 'follow_up', 'unconfirmed', 'archived', 'notes'];
  const body = [cols.join(','), ...rows.map((r) => cols.map((k) => csvCell(r[k])).join(','))].join('\r\n');
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', action: 'export', summary: `Exported ${rows.length} contacts as CSV` }).run();
  return new Response('\uFEFF' + body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="soc-contacts-${todayCentral()}.csv"`,
      'cache-control': 'no-store',
    },
  });
});

// ---------- Starter list (from the project notes, Dec 2026) ----------

contacts.post('/starter', async (c) => {
  const db = c.env.DB;
  const have = await db.prepare('SELECT COUNT(*) AS n FROM contacts').first<{ n: number }>();
  if ((have?.n ?? 0) > 0) {
    flash(c, 'err', 'The starter list only loads into an empty contacts list.');
    return c.redirect('/contacts', 303);
  }
  const today = todayCentral();
  type S = [string, Kind, string, string, string, Rel, string, string, number, string | null];
  // name, kind, org, role, covers, relationship, owner, notes, unconfirmed, follow-up
  const starter: S[] = [
    ['Greg Horbal', 'agent', 'THE.TEAM', 'VP Agent', 'Lucy Bedroque', 'talking', 'Joshua', 'Lucy Dec 19 fell through. Next: thank-you, ask why, ask who covers 2hollis and Conceal.', 0, today],
    ['Rebecca Besada', 'agent', 'THE.TEAM', 'Agent team', '', 'talking', '', 'Sent the offer sheet template; we returned it by Dec 15.', 0, null],
    ['Hayden', 'agent', 'THE.TEAM', '', '', 'talking', '', 'On the Lucy thread; role unknown.', 1, null],
    ['Mike Malak', 'agent', 'THE.TEAM', 'Agent', '2hollis', 'new', '', 'Past 2hollis agent; current coverage unconfirmed.', 1, null],
    ['Geoff Meall', 'agent', 'THE.TEAM', 'Agent', '2hollis', 'new', '', 'Past 2hollis agent; current coverage unconfirmed.', 1, null],
    ['Sam Hunt', 'agent', 'THE.TEAM', 'Agent', '2hollis', 'new', '', 'Past 2hollis agent; current coverage unconfirmed.', 1, null],
    ['Neil Jacobson', 'manager', '', 'Manager', '2hollis', 'new', '', 'Reference only. Money goes through the agent, per the playbook.', 1, null],
    ['Cheer Up Charlies', 'venue', 'Cheer Up Charlies', 'Venue', '', 'worked', '', '$0 fee, venue keeps bar, 500 cap (we cap 450). 18+ in writing still open.', 0, null],
    ['Hotel Vegas', 'venue', 'Hotel Vegas', 'Venue', '', 'new', '', 'Feb 27 afterparty idea; not contacted.', 0, null],
    ['Moonline', 'venue', 'Moonline', 'Venue', '', 'new', '', 'Feb 27 afterparty idea; not contacted.', 0, null],
    ['United Heritage Hall', 'venue', 'United Heritage Hall', 'Main-show venue', '', 'new', '', 'Reference for tour dates (AEG, sells on AXS).', 0, null],
    ['Mohawk', 'venue', 'Mohawk', 'Main-show venue', '', 'new', '', 'Reference for tour dates.', 0, null],
    ['Resound Presents', 'promoter', 'Resound Presents', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['AEG Presents', 'promoter', 'AEG Presents', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['Live Nation Texas', 'promoter', 'Live Nation', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['C3 Presents', 'promoter', 'C3 Presents', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['Onebeepresents', 'collective', 'Onebeepresents', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['MoonBaby', 'collective', 'MoonBaby', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['EthernetVomit', 'collective', 'EthernetVomit', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['SuperHellaRad', 'collective', 'SuperHellaRad', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['TrueStatus', 'collective', 'TrueStatus', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['Yowen', 'artist', '', 'DJ', '', 'worked', '', 'On the Dec 19 lineup.', 0, null],
    ['Yomme', 'artist', '', 'DJ', '', 'new', '', '', 0, null],
    ['Will', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
    ['Justus', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
    ['Mason', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
    ['Austin', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
  ];
  const stmts = starter.map(([name, kind, org, role, covers, rel, owner, notes, unc, fu]) =>
    db
      .prepare('INSERT INTO contacts (name, kind, org, role, covers, relationship, owner, notes, unconfirmed, follow_up, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(name, kind, org, role, covers, rel, owner, notes, unc, fu, who(c)),
  );
  stmts.push(logStatement(db, { actor: who(c), tool: TOOL, entity: 'contact', action: 'create', summary: `Loaded the starter list (${starter.length} contacts)` }));
  await db.batch(stmts);
  flash(c, 'ok', `Loaded ${starter.length} contacts. Check the ones marked Unconfirmed.`);
  return c.redirect('/contacts', 303);
});

export default contacts;
