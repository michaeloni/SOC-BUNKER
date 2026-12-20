/** @jsxImportSource hono/jsx */
// Promo kit: one page per Deal Desk event with tracked links and QR codes, flyer specs and checks,
// caption drafts, a dated timeline, the street team and the budget split. Owners and crew can use it.

import { Hono } from 'hono';
import type { Context } from 'hono';
import qrcode from 'qrcode-generator';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import { render, flash, takeFlash } from '../lib/page';
import { allSettings, logStatement } from '../lib/db';
import { showTrail } from '../shows';
import { Card, FlashBanner } from '../views/parts';
import { fmtDate } from '../deals/editor';
import { money } from '../../public/js/dealmath.js';
import { todayCentral } from '../radar/flags';
import {
  FLYER_CHECKS,
  FLYER_SIZES,
  STREET_KIT,
  STREET_RULES,
  TIMELINE,
  addDays,
  allLinks,
  campaign,
  captions,
  defaultSlug,
  eventLink,
  tagify,
  type Promo,
  type PromoEvent,
  type PromoLink,
} from './content';

const promo = new Hono<AppEnv>();
promo.use('*', requireCap('tools'));

const TOOL = 'promo';
const who = (c: Context<AppEnv>) => c.get('user').email;
const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);

const TABS = [
  { key: 'show', label: 'Show' },
  { key: 'links', label: 'Links + QR' },
  { key: 'flyers', label: 'Flyers' },
  { key: 'captions', label: 'Captions' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'street', label: 'Street team' },
  { key: 'budget', label: 'Budget' },
] as const;
type Tab = (typeof TABS)[number]['key'];

const TAB_HELP: Record<Tab, string> = {
  show: 'The show details come from the Deal Desk. Here you set the short name for the link, the ticket link and the partner crews, and switch it to Announced once it’s public.',
  links: 'One event link, with a different ?from= tag for each place you post it, so we can see where ticket buyers came from. Copy a link, or download its QR code for flyers.',
  flyers: 'Sizes and safe zones for every flyer, and the things that must be on each one. Tick them off before anything goes out.',
  captions: 'Drafts for each step of the promo, filled in from the show details. Edit in the box, then Copy.',
  timeline: 'Promo steps with real dates, counted back from the show. Tick each one when it’s done; late ones turn red.',
  street: 'The street team rules, who’s out and where, each person’s own link, and what to bring.',
  budget: 'Type the budget and how much goes to paid social and print. Whatever is left is the reserve.',
};

async function linkBase(db: D1Database) {
  const s = (await allSettings(db)).find((x) => x.key === 'promo.link_base');
  return s?.value || 'https://sonsofcrisis.com/';
}

/** Another live event already using this short name, if any. */
async function slugOwner(db: D1Database, slug: string, eventId: number) {
  if (!slug) return null;
  return db
    .prepare(`SELECT e.id, e.name FROM promo p JOIN events e ON e.id = p.event_id WHERE p.slug = ? AND p.event_id != ? AND e.status != 'cancelled' LIMIT 1`)
    .bind(slug, eventId)
    .first<{ id: number; name: string }>();
}
/** The short name to start with: mmmdd, or mmmdd-yy when another event already has it (a show on the same date next year). */
async function freeSlug(db: D1Database, slug: string, date: string, eventId: number) {
  if (!slug || !(await slugOwner(db, slug, eventId))) return slug;
  const alt = `${slug}-${date.slice(2, 4)}`;
  return (await slugOwner(db, alt, eventId)) ? '' : alt;
}

async function load(c: Context<AppEnv>) {
  const id = Number(c.req.param('id'));
  const e = await c.env.DB
    .prepare('SELECT id, name, artist, follows, date, doors, set_time, lineup, age_policy, venue_name, venue_address, city, status, tiers_json FROM events WHERE id = ?')
    .bind(id)
    .first<PromoEvent>();
  if (!e) return null;
  let p = await c.env.DB.prepare('SELECT * FROM promo WHERE event_id = ?').bind(id).first<Promo>();
  if (!p) {
    const set = Object.fromEntries((await allSettings(c.env.DB)).map((x) => [x.key, Number(x.value)]));
    const pick = (k: string, d: number) => (Number.isFinite(set[k]) ? set[k]! : d);
    await c.env.DB
      .prepare('INSERT OR IGNORE INTO promo (event_id, slug, budget, social_pct, print_pct) VALUES (?, ?, ?, ?, ?)')
      .bind(id, await freeSlug(c.env.DB, defaultSlug(e.date), e.date, id), pick('promo.default_budget', 300), pick('promo.social_pct', 50), pick('promo.print_pct', 30))
      .run();
    p = (await c.env.DB.prepare('SELECT * FROM promo WHERE event_id = ?').bind(id).first<Promo>())!;
  }
  return { e, p };
}

// ---------- List ----------

promo.get('/', async (c) => {
  const rows = (
    await c.env.DB
      .prepare(
        `SELECT e.id, e.name, e.artist, e.date, e.venue_name, e.status, e.is_sample, p.slug, p.announced
         FROM events e LEFT JOIN promo p ON p.event_id = e.id
         WHERE e.status != 'cancelled' ORDER BY CASE WHEN e.date >= ? THEN 0 ELSE 1 END, e.date`,
      )
      .bind(todayCentral())
      .all<{ id: number; name: string; artist: string; date: string; venue_name: string; status: string; is_sample: number; slug: string | null; announced: number | null }>()
  ).results;
  const today = todayCentral();
  return render(
    c,
    {
      title: 'Promo kit',
      nav: 'promo',
      help: {
        title: 'Promo kit',
        guide: '/help/promo-kit/start',
        body: (
          <>
            <p>Every event in the Deal Desk gets a promo kit. Pick one to get its links, captions, flyer checks and timeline.</p>
            <p>To add a show, start it in the Deal Desk (or send it there from the Tour radar). It shows up here straight away.</p>
          </>
        ),
      },
    },
    <>
      <FlashBanner flash={takeFlash(c)} />
      <p class="lead">Links, QR codes, captions, flyers and the promo timeline for every show. Pick an event.</p>
      {rows.length === 0 ? (
        <Card>
          <p class="faint">No events yet. Start one in the Deal Desk and its promo kit appears here.</p>
          <a class="btn pri mt" href="/deals">
            Open the Deal Desk
          </a>
        </Card>
      ) : (
        <div class="deal-list">
          {rows.map((r) => {
            const next = r.date ? TIMELINE.find((s) => addDays(r.date, s.offset) >= today) : undefined;
            return (
              <a class="card link-card deal-card" href={`/promo/${r.id}`}>
                <div class="deal-card-top">
                  <span class={`pill ${r.announced ? 'p-ok' : 'p-hold'}`}>{r.announced ? 'Announced' : 'Draft'}</span>
                  {r.is_sample ? <span class="pill p-out">Practice</span> : null}
                  {r.date && r.date < today ? <span class="pill p-out">Past</span> : null}
                </div>
                <b>{r.name || 'Untitled event'}</b>
                <p>{[r.date && fmtDate(r.date), r.venue_name].filter(Boolean).join(' · ') || 'No date or venue yet'}</p>
                <div class="deal-card-num">
                  <small>Next step</small>
                  <span class="small">{!r.date ? 'Set a date' : addDays(r.date, 1) < today ? 'Past show' : next ? `${next.title}, ${fmtDate(addDays(r.date, next.offset))}` : 'All done'}</span>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </>,
  );
});

// ---------- One event ----------

function CopyRow({ id, value, label }: { id: string; value: string; label?: string }) {
  return (
    <span class="copy-row">
      <input class="in mono" id={id} value={value} readonly aria-label={label ?? 'Link'} />
      <button class="btn sm" type="button" data-copy={`#${id}`}>
        Copy
      </button>
    </span>
  );
}

function Tick({ eventId, k, done, label, tab }: { eventId: number; k: string; done: boolean; label: string; tab: Tab }) {
  return (
    <form method="post" action={`/promo/${eventId}/check`} class="tick-form">
      <input type="hidden" name="key" value={k} />
      <input type="hidden" name="tab" value={tab} />
      <button class="tick" type="submit" aria-pressed={done ? 'true' : 'false'} aria-label={done ? `Undo: ${label}` : `Done: ${label}`}>
        {done ? '✓' : ''}
      </button>
    </form>
  );
}

promo.get('/:id{[0-9]+}', async (c) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const { e, p } = data;
  const tab = (TABS.find((t) => t.key === c.req.query('tab'))?.key ?? 'show') as Tab;
  const db = c.env.DB;
  const [base, extra, checks] = await Promise.all([
    linkBase(db),
    db.prepare('SELECT id, tag, label, kind, detail FROM promo_links WHERE event_id = ? ORDER BY kind, id').bind(e.id).all<PromoLink>(),
    db.prepare('SELECT key, done_by FROM promo_checks WHERE event_id = ?').bind(e.id).all<{ key: string; done_by: string }>(),
  ]);
  const done = new Map(checks.results.map((x) => [x.key, x.done_by]));
  const links = allLinks(p, extra.results);
  const slug = p.slug || defaultSlug(e.date);
  const link = (tag?: string) => (slug ? eventLink(base, slug, tag) : '');
  const today = todayCentral();
  const draft = !p.announced;
  const tiers: { price: number }[] = JSON.parse(e.tiers_json || '[]');

  const body = (() => {
    switch (tab) {
      case 'show':
        return (
          <div class="bento">
            <Card title="From the Deal Desk" class="span-5" action={<a href={`/deals/${e.id}`}>Edit</a>}>
              <dl class="facts one-col">
                <dt>Show</dt>
                <dd>{e.name || '—'}</dd>
                <dt>Date</dt>
                <dd>{e.date ? fmtDate(e.date) : <span class="neg">No date yet</span>}</dd>
                <dt>Venue</dt>
                <dd>{e.venue_name || <span class="neg">No venue yet</span>}</dd>
                <dt>Doors · age</dt>
                <dd>{[e.doors || 'doors TBA', e.age_policy].filter(Boolean).join(' · ')}</dd>
                <dt>After</dt>
                <dd>{e.follows || '—'}</dd>
                <dt>Lineup</dt>
                <dd class="pre-line">{e.lineup || '—'}</dd>
                <dt>Tickets from</dt>
                <dd>{tiers.length ? money(Math.min(...tiers.map((t) => Number(t.price) || 0))) : '—'}</dd>
              </dl>
            </Card>
            <Card title="Promo details" class="span-7">
              <form method="post" action={`/promo/${e.id}/save`} class="form two">
                <input type="hidden" name="tab" value="show" />
                <label class="f">
                  <span>Short name</span>
                  <span class="affix has-pre">
                    <span class="pre">{base.replace(/^https?:\/\//, '')}</span>
                    <input class="in" name="slug" value={slug} pattern="[a-z0-9-]{2,40}" placeholder={defaultSlug(e.date) || 'mar06'} />
                  </span>
                </label>
                <label class="f">
                  Ticket link
                  <input class="in" type="url" name="ticket_url" value={p.ticket_url} placeholder="https://" />
                </label>
                <label class="f wide-field">
                  <span>Partner crews (comma separated)</span>
                  <input class="in" name="partners" value={p.partners} placeholder="e.g. MoonBaby, TrueStatus" />
                </label>
                <label class="f check-f wide-field">
                  <input type="checkbox" name="announced" value="1" checked={!!p.announced} />
                  <span>Announced: the show is public, so captions and links are no longer drafts</span>
                </label>
                <div class="form-end">
                  <button class="btn pri">Save</button>
                </div>
              </form>
              <p class="hint mt">
                The short name follows the URL plan: month and day, like <code>{defaultSlug(e.date) || 'mar06'}</code>. The site needs a
                matching redirect to the event page.
              </p>
            </Card>
          </div>
        );
      case 'links':
        return (
          <>
            <Card title="The event link">
              {slug ? (
                <>
                  <CopyRow id="main-link" value={link()} label="Event link" />
                  <p class="hint mt">
                    Campaign <code>{campaign(e.date)}</code>. Every link below is this one with <code>?from=</code> added, so the site
                    can count where people came from once link tracking is switched on.
                  </p>
                </>
              ) : (
                <p class="neg">Set a short name on the Show tab first.</p>
              )}
            </Card>
            <Card title="Where tickets are sold" class="mt">
              {p.ticket_url ? (
                <>
                  <CopyRow id="ticket-link" value={p.ticket_url} label="Ticket link" />
                  <p class="hint mt">
                    The event page sends people here. Post the event link above, not this one, so we can see where buyers came from.
                  </p>
                </>
              ) : (
                <p class="neg">
                  No ticket link yet. Add it on the <a href={`/promo/${e.id}`}>Show tab</a> so the event page can send people to buy.
                </p>
              )}
            </Card>
            {slug && (
              <div class="tbox mt">
                <table class="stack-mobile link-table">
                  <thead>
                    <tr>
                      <th>Where</th>
                      <th>Link</th>
                      <th class="r">QR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {links.map((l, i) => (
                      <tr>
                        <td data-label="Where">
                          <div class="cell">
                            <b>{l.label}</b>
                            <small class="faint block">{l.kind === 'partner' ? 'Partner crew' : l.kind === 'street' ? 'Street team' : 'Channel'}</small>
                          </div>
                        </td>
                        <td data-label="Link">
                          <div class="cell">
                            <CopyRow id={`l${i}`} value={link(l.tag)} label={`Link for ${l.label}`} />
                          </div>
                        </td>
                        <td data-label="QR" class="r">
                          <div class="cell qr-cell">
                            <a href={`/promo/${e.id}/qr/${encodeURIComponent(l.tag)}.svg`} target="_blank" rel="noopener" title="Open QR code">
                              <img src={`/promo/${e.id}/qr/${encodeURIComponent(l.tag)}.svg`} alt={`QR code for ${l.label}`} width={44} height={44} loading="lazy" />
                            </a>
                            <a class="btn sm ghost" href={`/promo/${e.id}/qr/${encodeURIComponent(l.tag)}.svg?dl=1`}>
                              Download
                            </a>
                            {l.id && l.kind === 'channel' && (
                              <form method="post" action={`/promo/${e.id}/links/${l.id}/remove`}>
                                <button class="x" aria-label={`Remove ${l.label}`}>
                                  ×
                                </button>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Card title="Add a place" class="mt">
              <form method="post" action={`/promo/${e.id}/links`} class="form">
                <input type="hidden" name="kind" value="channel" />
                <label class="f">
                  Name
                  <input class="in" name="label" placeholder="e.g. Reddit r/Austin" required />
                </label>
                <label class="f">
                  <span>Tag (optional)</span>
                  <input class="in" name="tag" placeholder="made from the name" />
                </label>
                <div class="form-end">
                  <button class="btn">Add link</button>
                </div>
              </form>
              <p class="hint mt">Partner crews come from the Show tab, and street team links from the Street team tab.</p>
            </Card>
          </>
        );
      case 'flyers':
        return (
          <div class="bento">
            <Card title="Must be on every flyer" class="span-5">
              <ul class="sweep">
                {FLYER_CHECKS.map((f) => {
                  const known = f.field ? (f.field === 'slug' ? !!slug : !!String(e[f.field] ?? '').trim()) : true;
                  return (
                    <li class={done.has(`flyer:${f.key}`) ? 'done' : ''}>
                      <Tick eventId={e.id} k={`flyer:${f.key}`} done={done.has(`flyer:${f.key}`)} label={f.label} tab="flyers" />
                      <span>
                        <b>{f.label}</b>
                        {!known && <small class="neg block">Not filled in yet</small>}
                        {known && f.field === 'date' && e.date && <small class="faint block">{fmtDate(e.date)}</small>}
                        {known && f.field === 'venue_name' && <small class="faint block">{e.venue_name}</small>}
                        {known && f.field === 'doors' && <small class="faint block">{e.doors}</small>}
                        {known && f.field === 'age_policy' && <small class="faint block">{e.age_policy}</small>}
                        {known && f.field === 'slug' && <small class="faint block">{link().replace(/^https?:\/\//, '')}</small>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card title="Sizes and safe zones" class="span-7">
              <ul class="rows">
                {FLYER_SIZES.map((s) => (
                  <li class="row">
                    <span>
                      <b>{s.name}</b>
                      <small>{s.note}</small>
                    </span>
                    <span class="mono small r">{s.size}</span>
                  </li>
                ))}
              </ul>
              <p class="hint">
                Use the <b>Flyer QR code</b> from the Links tab on print, so scans are counted apart from Instagram.
              </p>
            </Card>
          </div>
        );
      case 'captions':
        return (
          <>
            {draft && <div class="flash flash-info">Draft: this show isn’t announced yet. Don’t post until it is.</div>}
            {!p.ticket_url && (
              <div class="flash flash-info">
                No ticket link yet. The captions point to the event page, which needs the ticket link to send people on. Add it on
                the <a href={`/promo/${e.id}`}>Show tab</a>.
              </div>
            )}
            <div class="caption-grid">
              {captions(e, (t) => link(t) || '[link]').map((cap) => (
                <Card title={cap.title} class="caption-card" action={draft ? <span class="pill p-hold">Draft</span> : undefined}>
                  {cap.versions.map((v, i) => {
                    const id = `cap-${cap.stage}-${i}`;
                    return (
                      <div class="caption">
                        <div class="caption-head">
                          <span class="small muted">{v.label}</span>
                          <button class="btn sm" type="button" data-copy={`#${id}`}>
                            Copy
                          </button>
                        </div>
                        <textarea class="in" id={id} rows={Math.min(9, v.text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 38)), 0) + 1)} aria-label={`${cap.title}, ${v.label}`}>
                          {v.text}
                        </textarea>
                      </div>
                    );
                  })}
                </Card>
              ))}
            </div>
          </>
        );
      case 'timeline':
        return e.date ? (
          <ol class="promo-timeline">
            {TIMELINE.map((s) => {
              const day = addDays(e.date, s.offset);
              const isDone = done.has(`step:${s.key}`);
              const late = !isDone && day < today;
              const now = !isDone && day >= today && day <= addDays(today, 3);
              return (
                <li class={`${isDone ? 'done' : ''}${late ? ' late' : ''}${now ? ' now' : ''}`}>
                  <Tick eventId={e.id} k={`step:${s.key}`} done={isDone} label={s.title} tab="timeline" />
                  <div class="pt-body">
                    <div class="pt-head">
                      <b>{s.title}</b>
                      <span class={`small ${late ? 'neg strong' : 'faint'}`}>
                        {fmtDate(day)} · {s.offset === 0 ? 'show day' : s.offset < 0 ? `${-s.offset} days before` : `${s.offset} day after`}
                        {late ? ' · late' : ''}
                      </span>
                    </div>
                    <p>{s.text}</p>
                    {isDone && <small class="faint">Done by {done.get(`step:${s.key}`)!.split('@')[0]}</small>}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <Card>
            <p class="neg">Set the show date in the Deal Desk to see the timeline.</p>
          </Card>
        );
      case 'street': {
        const team = extra.results.filter((l) => l.kind === 'street');
        return (
          <div class="bento">
            <Card title="Rules" class="span-5">
              <ol class="rules">
                {STREET_RULES.map((r) => (
                  <li>{r}</li>
                ))}
              </ol>
              {draft && <p class="neg small mt">Not announced yet, so the street team can’t start.</p>}
              <h3 class="mt">What to bring</h3>
              <ul class="sweep mt">
                {STREET_KIT.map((k) => (
                  <li class={done.has(`kit:${k.key}`) ? 'done' : ''}>
                    <Tick eventId={e.id} k={`kit:${k.key}`} done={done.has(`kit:${k.key}`)} label={k.label} tab="street" />
                    <span>
                      <b>{k.label}</b>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title={`Who’s out · ${team.length}`} class="span-7">
              {team.length ? (
                <ul class="rows">
                  {team.map((m, i) => (
                    <li class="row street-row">
                      <span>
                        <b>{m.label}</b>
                        <small>{m.detail || 'No spot or time yet'}</small>
                        <CopyRow id={`st${i}`} value={link(m.tag)} label={`Link for ${m.label}`} />
                      </span>
                      <form method="post" action={`/promo/${e.id}/links/${m.id}/remove`}>
                        <input type="hidden" name="tab" value="street" />
                        <button class="x" aria-label={`Remove ${m.label}`}>
                          ×
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <p class="faint">No one yet. Add each person so they get their own link and we can see who sold tickets.</p>
              )}
              <form method="post" action={`/promo/${e.id}/links`} class="form mt">
                <input type="hidden" name="kind" value="street" />
                <label class="f">
                  Name
                  <input class="in" name="label" placeholder="First name" required />
                </label>
                <label class="f">
                  Spot and time
                  <input class="in" name="detail" placeholder="e.g. Mohawk doors, 9–11 PM" />
                </label>
                <div class="form-end">
                  <button class="btn">Add person</button>
                </div>
              </form>
            </Card>
          </div>
        );
      }
      case 'budget': {
        const social = (p.budget * p.social_pct) / 100;
        const print = (p.budget * p.print_pct) / 100;
        const reserve = p.budget - social - print;
        return (
          <div class="bento">
            <Card title="Budget" class="span-5">
              <form method="post" action={`/promo/${e.id}/save`} class="form one">
                <input type="hidden" name="tab" value="budget" />
                <label class="f">
                  Total promo budget
                  <span class="affix has-pre">
                    <span class="pre">$</span>
                    <input class="in num" name="budget" value={String(p.budget)} inputmode="decimal" />
                  </span>
                </label>
                <label class="f">
                  Paid social
                  <span class="affix has-post">
                    <input class="in num" name="social_pct" value={String(p.social_pct)} inputmode="decimal" />
                    <span class="post">%</span>
                  </span>
                </label>
                <label class="f">
                  Print
                  <span class="affix has-post">
                    <input class="in num" name="print_pct" value={String(p.print_pct)} inputmode="decimal" />
                    <span class="post">%</span>
                  </span>
                </label>
                <div class="form-end">
                  <button class="btn pri">Save</button>
                </div>
              </form>
            </Card>
            <Card title="The split" class="span-7">
              <div class="split-bar" aria-hidden="true">
                <b class="s1" style={`width:${Math.max(0, p.social_pct)}%`}></b>
                <b class="s2" style={`width:${Math.max(0, p.print_pct)}%`}></b>
              </div>
              <ul class="rows">
                <li class="row">
                  <span>
                    <span class="key k1"></span>Paid social <small>Boosted posts and stories, mostly the week of</small>
                  </span>
                  <span class="num strong">{money(social)}</span>
                </li>
                <li class="row">
                  <span>
                    <span class="key k2"></span>Print <small>Handbills, posters and QR cards</small>
                  </span>
                  <span class="num strong">{money(print)}</span>
                </li>
                <li class="row">
                  <span>
                    <span class="key k3"></span>Reserve <small>Kept back for a last push or a surprise cost</small>
                  </span>
                  <span class={`num strong${reserve < 0 ? ' neg' : ''}`}>{money(reserve)}</span>
                </li>
              </ul>
              {reserve < 0 && <p class="neg small">Paid social and print add up to more than 100%.</p>}
              <p class="hint">
                New events start with the budget and split in Admin → Settings; change them here for this show. Put the promo total
                in the Deal Desk’s Promo cost line too, so the show’s math includes it.
              </p>
            </Card>
          </div>
        );
      }
    }
  })();

  return render(
    c,
    {
      title: e.name || 'Promo kit',
      nav: 'promo',
      help: { title: `Promo kit · ${TABS.find((t) => t.key === tab)!.label}`, guide: '/help/promo-kit/start', body: <p>{TAB_HELP[tab]}</p> },
    },
    <>
      {await showTrail(c.env.DB, e.id, 'promo')}
      <FlashBanner flash={takeFlash(c)} />
      <div class="deal-meta btns">
        <span class={`pill ${draft ? 'p-hold' : 'p-ok'}`}>{draft ? 'Draft' : 'Announced'}</span>
        <span class="small muted">{[e.date && fmtDate(e.date), e.venue_name].filter(Boolean).join(' · ')}</span>
      </div>
      <nav class="seg tabs-seg promo-tabs" aria-label="Promo kit sections">
        {TABS.map((t) => (
          <a class="seg-item" href={`/promo/${e.id}?tab=${t.key}`} aria-current={t.key === tab ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {body}
    </>,
  );
});

// ---------- Saves ----------

const back = (id: number, tab: string) => `/promo/${id}${tab && tab !== 'show' ? `?tab=${tab}` : ''}`;
const num = (v: string | File | null, d: number) => {
  const n = Number(String(v ?? '').replace(/[$,%\s]/g, ''));
  return Number.isFinite(n) ? n : d;
};

promo.post('/:id{[0-9]+}/save', async (c) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const { e, p } = data;
  const f = await c.req.formData();
  const tab = str(f, 'tab', 20);
  const next = { ...p };
  if (tab === 'budget') {
    next.budget = Math.max(0, num(f.get('budget'), p.budget));
    next.social_pct = Math.min(100, Math.max(0, num(f.get('social_pct'), p.social_pct)));
    next.print_pct = Math.min(100, Math.max(0, num(f.get('print_pct'), p.print_pct)));
  } else {
    const slug = str(f, 'slug', 40).toLowerCase();
    if (slug && !/^[a-z0-9-]{2,40}$/.test(slug)) {
      flash(c, 'err', 'The short name can only use lowercase letters, numbers and dashes.', { field: 'slug' });
      return c.redirect(back(e.id, tab), 303);
    }
    next.slug = slug || (await freeSlug(c.env.DB, defaultSlug(e.date), e.date, e.id));
    const owner = await slugOwner(c.env.DB, next.slug, e.id);
    if (owner) {
      flash(c, 'err', `${next.slug} is already the short name for ${owner.name}. Pick another, like ${next.slug}-${e.date.slice(2, 4) || '2'}.`, { field: 'slug' });
      return c.redirect(back(e.id, tab), 303);
    }
    const t = str(f, 'ticket_url', 500);
    next.ticket_url = /^https?:\/\//i.test(t) ? t : '';
    next.partners = str(f, 'partners', 500)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
    next.announced = f.get('announced') ? 1 : 0;
  }
  const changed = (['slug', 'ticket_url', 'partners', 'announced', 'budget', 'social_pct', 'print_pct'] as (keyof Promo)[]).filter((k) => String(next[k]) !== String(p[k]));
  if (changed.length) {
    await c.env.DB.batch([
      c.env.DB
        .prepare(
          `UPDATE promo SET slug = ?, ticket_url = ?, partners = ?, announced = ?, budget = ?, social_pct = ?, print_pct = ?,
           updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE event_id = ?`,
        )
        .bind(next.slug, next.ticket_url, next.partners, next.announced, next.budget, next.social_pct, next.print_pct, who(c), e.id),
      logStatement(c.env.DB, {
        actor: who(c),
        tool: TOOL,
        entity: 'promo',
        entityId: e.id,
        action: changed.includes('announced') ? (next.announced ? 'announce' : 'unannounce') : 'update',
        summary: `${e.name}: ${changed.join(', ')}`,
        eventId: String(e.id),
      }),
    ]);
    flash(c, 'ok', changed.includes('announced') && next.announced ? 'Saved. The show is Announced.' : 'Saved.');
  } else flash(c, 'ok', 'No changes to save.');
  return c.redirect(back(e.id, tab), 303);
});

promo.post('/:id{[0-9]+}/check', async (c) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const f = await c.req.formData();
  const key = str(f, 'key', 40);
  const tab = str(f, 'tab', 20);
  if (!/^(flyer|step|kit):[a-z0-9-]+$/.test(key)) return c.redirect(back(data.e.id, tab), 303);
  const had = await c.env.DB.prepare('SELECT 1 FROM promo_checks WHERE event_id = ? AND key = ?').bind(data.e.id, key).first();
  if (had) await c.env.DB.prepare('DELETE FROM promo_checks WHERE event_id = ? AND key = ?').bind(data.e.id, key).run();
  else await c.env.DB.prepare('INSERT INTO promo_checks (event_id, key, done_by) VALUES (?, ?, ?)').bind(data.e.id, key, who(c)).run();
  return c.redirect(back(data.e.id, tab), 303);
});

promo.post('/:id{[0-9]+}/links', async (c) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const f = await c.req.formData();
  const kind = str(f, 'kind', 10) === 'street' ? 'street' : 'channel';
  const label = str(f, 'label', 60);
  const tab = kind === 'street' ? 'street' : 'links';
  if (!label) return c.redirect(back(data.e.id, tab), 303);
  const tag = (kind === 'street' ? 'street-' : '') + (tagify(str(f, 'tag', 40)) || tagify(label));
  if (!tag || tag === 'street-') {
    flash(c, 'err', 'Use a name with letters or numbers.', { field: 'label' });
    return c.redirect(back(data.e.id, tab), 303);
  }
  const taken = allLinks(data.p, (await c.env.DB.prepare('SELECT id, tag, label, kind, detail FROM promo_links WHERE event_id = ?').bind(data.e.id).all<PromoLink>()).results).some((l) => l.tag === tag);
  if (taken) {
    flash(c, 'err', `There’s already a link tagged ${tag}.`, { field: 'label' });
    return c.redirect(back(data.e.id, tab), 303);
  }
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO promo_links (event_id, tag, label, kind, detail, created_by) VALUES (?, ?, ?, ?, ?, ?)').bind(data.e.id, tag, label, kind, str(f, 'detail', 120), who(c)),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo_link', action: 'create', summary: `${data.e.name}: added ${label} (${tag})`, eventId: String(data.e.id) }),
  ]);
  flash(c, 'ok', `Added ${label}.`);
  return c.redirect(back(data.e.id, tab), 303);
});

promo.post('/:id{[0-9]+}/links/:lid{[0-9]+}/remove', async (c) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const l = await c.env.DB.prepare('SELECT * FROM promo_links WHERE id = ? AND event_id = ?').bind(Number(c.req.param('lid')), data.e.id).first<PromoLink>();
  if (!l) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM promo_links WHERE id = ?').bind(l.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo_link', entityId: l.id, action: 'delete', summary: `${data.e.name}: removed ${l.label} (${l.tag})`, eventId: String(data.e.id) }),
  ]);
  flash(c, 'ok', `Removed ${l.label}. Anyone already using that link still reaches the event page.`, {
    undo: { action: `/promo/${data.e.id}/links`, fields: { kind: l.kind, label: l.label, tag: l.tag.replace(/^street-/, ''), detail: l.detail ?? '' } },
  });
  return c.redirect(back(data.e.id, l.kind === 'street' ? 'street' : 'links'), 303);
});

// ---------- QR codes ----------

promo.get('/:id{[0-9]+}/qr/:tag', async (c) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const tag = decodeURIComponent(c.req.param('tag')).replace(/\.svg$/, '');
  const slug = data.p.slug || defaultSlug(data.e.date);
  if (!slug || !/^[\w-]{1,48}$/.test(tag)) return c.notFound();
  const url = eventLink(await linkBase(c.env.DB), slug, tag);
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const m = 4; // quiet zone, in modules
  let path = '';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) path += `M${col + m} ${r + m}h1v1h-1z`;
  const size = n + m * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="1024" height="1024" shape-rendering="crispEdges"><title>${url}</title><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  const headers: Record<string, string> = { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'private, max-age=300' };
  if (c.req.query('dl')) headers['content-disposition'] = `attachment; filename="soc-${slug}-${tag}-qr.svg"`;
  return new Response(svg, { headers });
});

export default promo;
