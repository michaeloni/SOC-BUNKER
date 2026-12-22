// Promo kit: the data behind the event list and each event's kit. No markup here: app/promo draws it.
// Saves and QR codes are route files under app/promo (lib/saves/promo.ts). Copy, timeline and flyer specs live in
// lib/promo/content.ts (plain data and functions) and are imported as they are.

import { loadFlyers } from './files';
import { allSettings } from '../db';
import { todayCentral } from '../radar/flags';
import { loadPlans, planFor } from '../promo/plans';
import {

  allLinks,
  defaultSlug,
  type Promo,
  type PromoEvent,
  type PromoLink,
} from '../promo/content';

export const TABS = [
  { key: 'show', label: 'Show' },
  { key: 'links', label: 'Links + QR' },
  { key: 'flyers', label: 'Flyers' },
  { key: 'captions', label: 'Captions' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'street', label: 'Street team' },
  { key: 'budget', label: 'Budget' },
] as const;
export type Tab = (typeof TABS)[number]['key'];

export const TAB_HELP: Record<Tab, string> = {
  show: 'The show details come from the Deal Desk. Here you set the link name, the ticket link and the partner crews, and switch it to Announced once it’s public.',
  links: 'One event link, with a different ?from= tag for each place you post it, so we can see where ticket buyers came from. Copy a link, or download its QR code for flyers.',
  flyers: 'Sizes and safe zones for every flyer, and the things that must be on each one. Tick them off before anything goes out.',
  captions: 'Drafts for each step of the promo, filled in from the show details. Edit in the box, then Copy.',
  timeline: 'Promo steps with real dates, counted back from the show. Tick each one when it’s done; late ones turn red.',
  street: 'The street team rules, who’s out and where, each person’s own link, and what to bring.',
  budget: 'Type the budget and how much goes to paid social and print. Whatever is left is the reserve.',
};

export async function linkBase(db: D1Database) {
  const s = (await allSettings(db)).find((x) => x.key === 'promo.link_base');
  return s?.value || 'https://sonsofcrisis.com/';
}

/** Another live event already using this short name, if any. */
export async function slugOwner(db: D1Database, slug: string, eventId: number) {
  if (!slug) return null;
  return db
    .prepare(`SELECT e.id, e.name FROM promo p JOIN events e ON e.id = p.event_id WHERE p.slug = ? AND p.event_id != ? AND e.status != 'cancelled' LIMIT 1`)
    .bind(slug, eventId)
    .first<{ id: number; name: string }>();
}
/** The short name to start with: mmmdd, or mmmdd-yy when another event already has it (a show on the same date next year). */
export async function freeSlug(db: D1Database, slug: string, date: string, eventId: number) {
  if (!slug || !(await slugOwner(db, slug, eventId))) return slug;
  const alt = `${slug}-${date.slice(2, 4)}`;
  return (await slugOwner(db, alt, eventId)) ? '' : alt;
}

/** The event and its promo row. The row is created the first time a kit opens, from the Admin → Settings defaults. */
export async function loadPromo(db: D1Database, id: number) {
  const e = await db
    .prepare('SELECT id, name, artist, follows, date, doors, set_time, lineup, age_policy, venue_name, venue_address, city, status, tiers_json, artists_json FROM events WHERE id = ?')
    .bind(id)
    .first<PromoEvent & { artists_json?: string }>();
  if (!e) return null;
  // The lineup is everyone else on the bill, in billing order, then anything in "Also on the bill".
  try {
    const bill: { name: string; role: string }[] = JSON.parse(e.artists_json || '[]');
    const others = bill.map((a) => a.name.trim()).filter((n) => n && n.toLowerCase() !== e.artist.trim().toLowerCase());
    if (others.length) e.lineup = [...others, e.lineup.trim()].filter(Boolean).join('\n');
  } catch {}
  delete e.artists_json;
  let p = await db.prepare('SELECT * FROM promo WHERE event_id = ?').bind(id).first<Promo>();
  if (!p) {
    const set = Object.fromEntries((await allSettings(db)).map((x) => [x.key, Number(x.value)]));
    const pick = (k: string, d: number) => (Number.isFinite(set[k]) ? set[k]! : d);
    await db
      .prepare('INSERT OR IGNORE INTO promo (event_id, slug, budget, social_pct, print_pct) VALUES (?, ?, ?, ?, ?)')
      .bind(id, await freeSlug(db, defaultSlug(e.date), e.date, id), pick('promo.default_budget', 300), pick('promo.social_pct', 50), pick('promo.print_pct', 30))
      .run();
    p = (await db.prepare('SELECT * FROM promo WHERE event_id = ?').bind(id).first<Promo>())!;
  }
  return { e, p };
}

export type ListRow = { id: number; name: string; artist: string; date: string; venue_name: string; status: string; is_sample: number; slug: string | null; announced: number | null; plan_id: number | null };

export async function loadPromoList(db: D1Database) {
  const today = todayCentral();
  const rows = (
    await db
      .prepare(
        `SELECT e.id, e.name, e.artist, e.date, e.venue_name, e.status, e.is_sample, p.slug, p.announced, p.plan_id
         FROM events e LEFT JOIN promo p ON p.event_id = e.id
         WHERE e.status != 'cancelled' ORDER BY CASE WHEN e.date >= ? THEN 0 ELSE 1 END, e.date`,
      )
      .bind(today)
      .all<ListRow>()
  ).results;
  const plans = await loadPlans(db);
  return { rows: rows.map((r) => ({ ...r, steps: planFor(plans, r.plan_id).steps })), today };
}

export async function loadPromoPage(db: D1Database, id: number) {
  const data = await loadPromo(db, id);
  if (!data) return null;
  const { e, p } = data;
  const [base, extra, checks, crews, plans, flyers] = await Promise.all([
    linkBase(db),
    db.prepare('SELECT id, tag, label, kind, detail FROM promo_links WHERE event_id = ? ORDER BY kind, id').bind(e.id).all<PromoLink>(),
    db.prepare('SELECT key, done_by FROM promo_checks WHERE event_id = ?').bind(e.id).all<{ key: string; done_by: string }>(),
    // Crews, collectives and promoters in Contacts: suggested in Partner crews, and a partner with the same name links to them.
    db.prepare('SELECT id, name, kind FROM contacts WHERE archived = 0 ORDER BY name COLLATE NOCASE').all<{ id: number; name: string; kind: string }>(),
    loadPlans(db),
    loadFlyers(db, id),
  ]);
  const { plan, steps } = planFor(plans, p.plan_id);
  const done = new Map(checks.results.map((x) => [x.key, x.done_by]));
  const links = allLinks(p, extra.results);
  const slug = p.slug || defaultSlug(e.date);
  const tiers: { price: number }[] = JSON.parse(e.tiers_json || '[]');
  return { e, p, base, extra: extra.results, done, links, slug, tiers, plans, plan, steps, today: todayCentral(), draft: !p.announced, flyers, crews: crews.results.filter((c) => c.kind === 'collective' || c.kind === 'crew' || c.kind === 'promoter'), people: crews.results };
}
export type PromoPage = NonNullable<Awaited<ReturnType<typeof loadPromoPage>>>;
