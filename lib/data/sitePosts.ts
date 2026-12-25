// Drafts: what's ready to post for each show, how it differs from what's on the site, and what to look at first.
// Nothing here writes. BUNKER can't post yet, so what's on the site is what was there when the shows were copied in
// (FIRST_SHOWS). The files themselves are made in lib/site/posted.ts.

import type { Bindings } from '../types';
import { changes, prepare, type Prepared } from '../site/posted';
import type { Media } from './site';
import { exportShow, FIRST_SHOWS, lineupOf, REEL, type Credit, type SiteShow, type SiteShowPage } from './siteShows';

type Parts = Pick<SiteShowPage, 's' | 'media' | 'credits' | 'host'>;
export type Draft = {
  now: Prepared;
  /** What's on the site, or null for a show that isn't. */
  before: Prepared | null;
  /** What posting would change. Empty when the site has all of it. */
  changes: string[];
};

const onSite = (s: SiteShow): Prepared | null => {
  const f = s.on_site ? FIRST_SHOWS.find((x) => x.folder === s.folder) : null;
  return f ? prepare(f.folder, f.show, f.media) : null;
};

export function draftOf(p: Parts, orgName: string): Draft {
  const { show, media } = exportShow(p, orgName);
  const now = prepare(p.s.folder, show, media);
  const before = onSite(p.s);
  return { now, before, changes: before ? changes(before, now) : [] };
}

/** Every show that would be on the site, by id: not the ones taken down, hidden, or still being copied in. */
export async function prepareAll(env: Bindings): Promise<Map<number, Draft>> {
  const up = '(SELECT id FROM site_shows WHERE down_at IS NULL AND hidden = 0 AND copying = 0)';
  const [shows, media, credits, hosts] = await env.DB.batch([
    env.DB.prepare(`SELECT * FROM site_shows WHERE id IN ${up}`),
    env.DB.prepare(`SELECT * FROM site_media WHERE down_at IS NULL AND show_id IN ${up} ORDER BY pos, id`),
    env.DB.prepare(
      `SELECT m.show_id, c.media_id, p.id, p.name, p.instagram FROM site_credits c JOIN site_media m ON m.id = c.media_id JOIN contacts p ON p.id = c.contact_id
       WHERE m.down_at IS NULL AND m.show_id IN ${up} ORDER BY c.rowid`,
    ),
    env.DB.prepare('SELECT id, name, instagram FROM contacts WHERE id IN (SELECT host_id FROM site_shows)'),
  ]);
  const of = <T extends { show_id: number | null }>(rows: unknown[], id: number) => (rows as T[]).filter((r) => r.show_id === id);
  return new Map(
    (shows.results as SiteShow[]).map((s) => {
      const host = (hosts.results as { id: number; name: string; instagram: string }[]).find((h) => h.id === s.host_id) ?? null;
      return [s.id, draftOf({ s, media: of<Media>(media.results, s.id), credits: of<Credit & { show_id: number }>(credits.results, s.id), host }, env.ORG_NAME)];
    }),
  );
}

export type Check = { text: string; href?: string };

/** Things to look at before posting. None of them stop a post: the site leaves out what's missing. */
export function toCheck({ s, media, credits, host }: Parts): Check[] {
  const out: Check[] = [];
  const edit = `/site/shows/${s.id}/edit`;
  const some = (n: number, rest: [one: string, many: string]) => `${n} ${n === 1 ? rest[0] : rest[1]}`;
  const ready = media.filter((m) => m.state === 'ready');
  const failed = media.filter((m) => m.state === 'failed');
  const waiting = media.length - ready.length - failed.length;
  const reel = media.find((m) => m.file === REEL);

  if (!ready.length) out.push({ text: 'No photos or clips yet' });
  else if (!ready.some((m) => m.kind === 'photo')) out.push({ text: 'No photo to use as the cover' });
  if (waiting) out.push({ text: some(waiting, ['photo or clip isn’t ready yet, so it’s left out for now', 'photos and clips aren’t ready yet, so they’re left out for now']) });
  if (failed.length) out.push({ text: some(failed.length, ['photo or clip didn’t convert, so it’s left out', 'photos and clips didn’t convert, so they’re left out']), href: `/site/${failed[0].id}` });
  if (reel?.state === 'ready' && reel.main_state !== 'ready') out.push({ text: 'The main video’s copies aren’t made yet, so it’s left out for now', href: `/site/${reel.id}` });
  const has = new Set(credits.map((c) => c.media_id));
  const uncredited = media.filter((m) => !has.has(m.id)).length;
  if (uncredited) out.push({ text: some(uncredited, ['photo or clip has no credit', 'photos and clips have no credit']), href: `/site/shows/${s.id}?credit=missing` });
  if (!s.own_show && !host) out.push({ text: 'Who hosted it is missing', href: edit });
  if (!s.venue) out.push({ text: 'The venue is missing', href: edit });
  if (!lineupOf(s).length) out.push({ text: 'The lineup is empty', href: edit });
  // The only way a number could still get out: someone typing it in the note, the one free text on the page.
  const digits = (s.note.match(/\d[\d,.]*/g) ?? []).map((d) => Number(d.replace(/[,.]/g, '')));
  if ([s.attendance, s.capacity, s.tickets_sold].some((n) => n != null && n > 0 && digits.includes(n))) {
    out.push({ text: 'The note has a press kit number in it, and everyone can read the note', href: edit });
  }
  return out;
}
