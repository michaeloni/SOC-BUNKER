// A show's history: who changed what and when, and putting a change back. Each change keeps every value it touched,
// before and after, so Undo can check that nothing else changed since. Saves: lib/saves/siteHistory.ts.

import type { Media } from './site';
import { getSiteShow, type SiteShow } from './siteShows';

type Was = [before: unknown, after: unknown];
export type Patch = {
  /** Columns of site_shows. */
  show?: Record<string, Was>;
  /** Columns of site_media, by photo or clip. */
  media?: Record<string, Record<string, Was>>;
  /** Who shot it (contacts), by photo or clip. */
  credits?: Record<string, [before: number[], after: number[]]>;
  /** Every photo and clip in the show, in order. */
  order?: [before: number[], after: number[]];
};
export type Change = { id: number; what: string; patch: Patch | null; undone_at: string | null; actor: string; by: string | null; at: string };

/** The names people know the facts by. */
export const FACTS: Record<string, string> = {
  name: 'name', date: 'date', type: 'kind of night', venue: 'venue', city: 'city', own_show: 'who hosted', host_id: 'who hosted', lineup: 'lineup', lineup_more: '“and more”', note: 'note',
  tickets_url: 'ticket link', attendance: 'turnout', attendance_est: 'turnout', capacity: 'capacity', tickets_sold: 'tickets sold', press_kit: 'press kit', event_id: 'Deal Desk show', address: 'link',
};

/** What the show looks like now, as far as Undo has to know. */
export type Now = { s: SiteShow; media: Map<number, Media>; credits: Map<number, number[]>; order: number[] };

export async function loadNow(db: D1Database, showId: number): Promise<Now | null> {
  const [s, media, credits] = await Promise.all([
    getSiteShow(db, showId),
    db.prepare('SELECT * FROM site_media WHERE show_id = ? ORDER BY pos, id').bind(showId).all<Media>(),
    db.prepare('SELECT c.media_id, c.contact_id FROM site_credits c JOIN site_media m ON m.id = c.media_id WHERE m.show_id = ? ORDER BY c.rowid').bind(showId).all<{ media_id: number; contact_id: number }>(),
  ]);
  if (!s) return null;
  const by = new Map<number, number[]>();
  for (const c of credits.results) by.set(c.media_id, [...(by.get(c.media_id) ?? []), c.contact_id]);
  return { s, media: new Map(media.results.map((m) => [m.id, m])), credits: by, order: media.results.filter((m) => !m.down_at).map((m) => m.id) };
}

/** Whether two orders agree about everything that's in both. */
export function sameOrder(a: number[], b: number[]) {
  const [inA, inB] = [new Set(a), new Set(b)];
  return a.filter((x) => inB.has(x)).join() === b.filter((x) => inA.has(x)).join();
}

/** The change that puts this one back, or why it can't be put back. */
export function reverse(p: Patch, now: Now): { patch: Patch } | { why: 'changed' | 'gone' | 'down' } {
  const { s, media, credits, order } = now;
  if (s.down_at && !p.show?.down_at) return { why: 'down' };
  const out: Patch = {};
  if (p.show) {
    out.show = {};
    for (const [k, [before, after]] of Object.entries(p.show)) {
      if (k === 'address' && s.on_site) continue; // a link that's on the site stays
      if (s[k as keyof SiteShow] !== after) return { why: 'changed' };
      if ((k === 'cover_id' || k === 'background_id') && before && !media.has(before as number)) return { why: 'gone' };
      out.show[k] = [after, before];
    }
  }
  if (p.media) {
    out.media = {};
    for (const [id, cols] of Object.entries(p.media)) {
      const m = media.get(Number(id));
      if (!m) return { why: 'gone' };
      out.media[id] = {};
      for (const [k, [before, after]] of Object.entries(cols)) {
        if (m[k as keyof Media] !== after) return { why: 'changed' };
        out.media[id][k] = [after, before];
      }
    }
  }
  if (p.credits) {
    const left = Object.entries(p.credits).filter(([id]) => media.has(Number(id)));
    if (!left.length) return { why: 'gone' };
    if (left.some(([id, [, after]]) => [...(credits.get(Number(id)) ?? [])].sort().join() !== [...after].sort().join())) return { why: 'changed' };
    out.credits = Object.fromEntries(left.map(([id, [before, after]]) => [id, [after, before]]));
  }
  if (p.order) {
    const [before, after] = p.order;
    if (!sameOrder(order, after)) return { why: 'changed' };
    // Photos added since then go to the end.
    out.order = [order, [...before.filter((x) => order.includes(x)), ...order.filter((x) => !before.includes(x))]];
  }
  return { patch: out };
}

/** The newest changes to a show, each with whether it can be undone right now. */
export async function loadHistory(db: D1Database, showId: number, limit: number) {
  const now = await loadNow(db, showId);
  if (!now) return null;
  const rows = (
    await db
      .prepare(
        `SELECT h.id, h.what, h.patch, h.undone_at, l.actor, l.at, p.name AS by FROM site_history h JOIN change_log l ON l.id = h.id
         LEFT JOIN people p ON p.email = l.actor WHERE h.show_id = ? ORDER BY h.id DESC LIMIT ?`,
      )
      .bind(showId, limit + 1)
      .all<Omit<Change, 'patch'> & { patch: string | null }>()
  ).results.map((r): Change => ({ ...r, patch: r.patch ? JSON.parse(r.patch) : null }));
  const more = rows.length > limit;
  return {
    s: now.s,
    media: now.media,
    changes: rows.slice(0, limit).map((r) => {
      const back = r.patch && !r.undone_at ? reverse(r.patch, now) : null;
      return { ...r, can: !!back && 'patch' in back, why: back && 'why' in back ? back.why : null };
    }),
    more,
  };
}
