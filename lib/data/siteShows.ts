// The site's shows: the data behind The site, a show's page and its facts form, and the show in the shape the site
// itself uses (show.json and media.json). Saves: lib/saves/siteShows.ts.

import type { Bindings } from '../types';
import { checkConverter } from '../converter';
import first from '../site/first-shows.json';
import type { Media } from './site';

/** How many photos and clips a show opens with on the site; the rest wait behind "Show all". */
export const FIRST = 12;
/** The show's main video ("Watch" on the site). */
export const REEL = 'reel.mp4';

export type SiteShow = {
  id: number;
  folder: string;
  name: string;
  date: string;
  address: string;
  type: string;
  venue: string;
  city: string;
  own_show: number;
  host_id: number | null;
  lineup: string;
  lineup_more: number;
  note: string;
  tickets_url: string;
  attendance: number | null;
  attendance_est: number;
  capacity: number | null;
  tickets_sold: number | null;
  hidden: number;
  press_kit: number | null;
  cover_id: number | null;
  cover_focus: string;
  background_id: number | null;
  event_id: number | null;
  last_photo: number;
  last_clip: number;
  on_site: number;
  copying: number;
  down_at: string | null;
  down_by: string | null;
};
export type Credit = { media_id: number; id: number; name: string; instagram: string };

/** What the site's code holds for a show: content/shows/<folder>/show.json. */
export type ShowFile = {
  name: string;
  date: string;
  address: string;
  type: string;
  venue: string;
  city: string;
  host?: { name: string; link: string };
  ownShow?: boolean;
  lineup: string[];
  lineupMore?: boolean;
  attendance: number | null;
  attendanceIsEstimate: boolean;
  capacity: number | null;
  ticketsSold: number | null;
  note: string;
  ticketsUrl: string;
  shotBy: { name: string; link: string; files: string[] }[];
  cover?: string;
  coverFocus?: string;
  background?: string;
  order: string[];
  hidden?: boolean;
  pressKit?: boolean;
};
export type MediaFile = Record<string, { w: number; h: number; seconds?: number; from: string }>;

/** The shows that were on the site before BUNKER could post (made by scripts/site-shows.mjs). */
export const FIRST_SHOWS = first as unknown as { folder: string; show: ShowFile; media: MediaFile }[];

export const lineupOf = (s: Pick<SiteShow, 'lineup'>): string[] => JSON.parse(s.lineup);
export const inPressKit = (s: Pick<SiteShow, 'press_kit' | 'own_show'>) => !!(s.press_kit ?? s.own_show);
export const siteLink = (env: Bindings, s: Pick<SiteShow, 'date' | 'address'>) => `${env.SITE_URL}/events/${s.date.slice(0, 4)}/${s.address}`;

/** "@handle", "handle" or a full address, as a link. Empty when there is none. */
export function instagramLink(v: string): string {
  const s = v.trim();
  if (!s) return '';
  if (/^https:\/\//i.test(s)) return s;
  const handle = s.replace(/^@/, '');
  return /^[\w.]+$/.test(handle) ? `https://www.instagram.com/${handle}` : '';
}

/** "brainrot-show-sep11" from a name and a date. */
export function addressFor(name: string, date: string): string {
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
  return `${slug(name) || 'show'}-${day.replace(' ', '').toLowerCase()}`;
}
export const slug = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');

export type ShowCard = Pick<SiteShow, 'id' | 'name' | 'date' | 'venue' | 'city' | 'on_site' | 'copying' | 'cover_focus'> & {
  n: number;
  uncredited: number;
  cover: number | null;
};

/** Every show, newest first, and whether the site's first shows still have to be copied in. */
export async function loadSiteShows(db: D1Database) {
  const rows = (
    await db
      .prepare(
        `SELECT s.id, s.name, s.date, s.venue, s.city, s.on_site, s.copying, s.cover_focus, s.folder, s.down_at,
           (SELECT COUNT(*) FROM site_media m WHERE m.show_id = s.id AND m.down_at IS NULL) AS n,
           (SELECT COUNT(*) FROM site_media m WHERE m.show_id = s.id AND m.down_at IS NULL AND NOT EXISTS (SELECT 1 FROM site_credits c WHERE c.media_id = m.id)) AS uncredited,
           COALESCE((SELECT m.id FROM site_media m WHERE m.id = s.cover_id AND m.show_id = s.id AND m.state = 'ready' AND m.down_at IS NULL),
             (SELECT m.id FROM site_media m WHERE m.show_id = s.id AND m.kind = 'photo' AND m.state = 'ready' AND m.down_at IS NULL ORDER BY m.pos, m.id LIMIT 1)) AS cover
         FROM site_shows s ORDER BY s.date DESC, s.id DESC`,
      )
      .all<ShowCard & { folder: string; down_at: string | null }>()
  ).results;
  return { shows: rows.filter((r) => !r.down_at) as ShowCard[], toCopy: FIRST_SHOWS.filter((f) => !rows.some((r) => r.folder === f.folder)).map((f) => f.show.name) };
}

export const getSiteShow = (db: D1Database, id: number) => db.prepare('SELECT * FROM site_shows WHERE id = ?').bind(id).first<SiteShow>();

/** A show with its photos and clips in order (without the ones taken down), who shot each one, and its host. */
export async function loadSiteShow(env: Bindings, id: number) {
  const db = env.DB;
  const s = await getSiteShow(db, id);
  if (!s) return null;
  const converter = await checkConverter(env);
  const [media, credits, host] = await Promise.all([
    db.prepare('SELECT * FROM site_media WHERE show_id = ? AND down_at IS NULL ORDER BY pos, id').bind(id).all<Media>(),
    db
      .prepare('SELECT c.media_id, p.id, p.name, p.instagram FROM site_credits c JOIN site_media m ON m.id = c.media_id JOIN contacts p ON p.id = c.contact_id WHERE m.show_id = ? AND m.down_at IS NULL ORDER BY c.rowid')
      .bind(id)
      .all<Credit>(),
    s.host_id ? db.prepare('SELECT id, name, instagram FROM contacts WHERE id = ?').bind(s.host_id).first<{ id: number; name: string; instagram: string }>() : null,
  ]);
  return { s, media: media.results, credits: credits.results, host, ...converter };
}
export type SiteShowPage = NonNullable<Awaited<ReturnType<typeof loadSiteShow>>>;

/** The photo at the top of the show's page: the picked one, or the first one there is. */
export const coverOf = ({ s, media }: Pick<SiteShowPage, 's' | 'media'>) =>
  media.find((m) => m.id === s.cover_id && m.state === 'ready') ?? media.find((m) => m.kind === 'photo' && m.state === 'ready');

/** The show's main video. */
export const reelOf = (media: Media[]) => media.find((m) => m.file === REEL);

/** What the site shows in the grid: everything but the cover and the main video, which sit above it. */
export function gridOf(p: Pick<SiteShowPage, 's' | 'media'>) {
  const [cover, reel] = [coverOf(p), reelOf(p.media)];
  return p.media.filter((m) => m !== cover && m !== reel);
}

/** Who shot what, one entry per person, in the order they first appear by file name. */
export function shotBy({ media, credits }: Pick<SiteShowPage, 'media' | 'credits'>) {
  const people = new Map<number, Credit & { files: Media[] }>();
  const files = [...media].sort((a, b) => (a.file ?? '~').localeCompare(b.file ?? '~'));
  for (const m of files) for (const c of credits) if (c.media_id === m.id) people.set(c.id, { ...c, files: [...(people.get(c.id)?.files ?? []), m] });
  return [...people.values()].sort((a, b) => b.files.length - a.files.length || a.name.localeCompare(b.name));
}

/** The show as the site's own two files. Only what's ready: nothing still converting can be posted. */
export function exportShow(p: Pick<SiteShowPage, 's' | 'media' | 'credits' | 'host'>, orgName: string): { show: ShowFile; media: MediaFile } {
  const { s, host } = p;
  const ready = p.media.filter((m) => m.state === 'ready' && m.file && (m.file !== REEL || m.main_state === 'ready'));
  const file = (id: number | null) => ready.find((m) => m.id === id)?.file ?? undefined;
  const show: ShowFile = {
    name: s.name,
    date: s.date,
    address: s.address,
    type: s.type,
    venue: s.venue,
    city: s.city,
    ...(s.own_show ? { host: { name: orgName, link: '' } } : host ? { host: { name: host.name, link: instagramLink(host.instagram) } } : { ownShow: false }),
    lineup: lineupOf(s),
    ...(s.lineup_more ? { lineupMore: true } : {}),
    attendance: s.attendance,
    attendanceIsEstimate: !!s.attendance_est,
    capacity: s.capacity,
    ticketsSold: s.tickets_sold,
    note: s.note,
    ticketsUrl: s.tickets_url,
    shotBy: shotBy({ media: ready, credits: p.credits }).map((c) => ({ name: c.name, link: instagramLink(c.instagram), files: c.files.map((m) => m.file!) })),
    cover: file(s.cover_id) ?? coverOf({ s, media: ready })?.file ?? undefined,
    ...(s.cover_focus ? { coverFocus: s.cover_focus } : {}),
    background: file(s.background_id),
    order: ready.map((m) => m.file!),
    ...(s.hidden ? { hidden: true } : {}),
    ...(s.press_kit == null ? {} : { pressKit: !!s.press_kit }),
  };
  const media: MediaFile = {};
  for (const m of ready) media[m.file!] = { w: m.w!, h: m.h!, ...(m.seconds != null ? { seconds: m.seconds } : {}), from: m.name };
  return { show, media };
}

/** Deal Desk shows that aren't on this list yet, to start from. */
export async function loadDealShows(db: D1Database, keep: number | null = null) {
  return (
    await db
      .prepare(
        `SELECT id, name, date FROM events WHERE status != 'cancelled' AND is_sample = 0
           AND (id = ? OR id NOT IN (SELECT event_id FROM site_shows WHERE event_id IS NOT NULL)) ORDER BY date DESC LIMIT 60`,
      )
      .bind(keep ?? 0)
      .all<{ id: number; name: string; date: string }>()
  ).results;
}

/** Gives a photo or clip its permanent number in its show, once we know which of the two it is. Safe to run twice. */
export function numberStatements(db: D1Database, mediaId: number): D1PreparedStatement[] {
  const one = (kind: string, col: string, pattern: string) => [
    db.prepare(`UPDATE site_shows SET ${col} = ${col} + 1 WHERE id = (SELECT show_id FROM site_media WHERE id = ? AND file IS NULL AND kind = '${kind}')`).bind(mediaId),
    db
      .prepare(`UPDATE site_media SET file = (SELECT printf('${pattern}', s.${col}) FROM site_shows s WHERE s.id = show_id) WHERE id = ? AND file IS NULL AND show_id IS NOT NULL AND kind = '${kind}'`)
      .bind(mediaId),
  ];
  return [...one('photo', 'last_photo', 'photos/%02d.jpg'), ...one('clip', 'last_clip', 'clips/%02d.mp4')];
}

const NUMBERED = { photo: ['last_photo', 'photos', 'jpg'], clip: ['last_clip', 'clips', 'mp4'] } as const;

/** The next permanent name for a photo or clip in this show, and the column that counts them. */
export function nextFile(s: SiteShow, kind: Media['kind']) {
  const [col, dir, ext] = NUMBERED[kind];
  return { col, file: `${dir}/${String(s[col] + 1).padStart(2, '0')}.${ext}` };
}

/** Everything taken down and still kept, newest first: shows, then photos and clips from shows that are still up. */
export async function loadDown(db: D1Database) {
  const by = `COALESCE((SELECT NULLIF(p.name, '') FROM people p WHERE p.email = %.down_by), %.down_by) AS by`;
  const [shows, media] = await Promise.all([
    db
      .prepare(`SELECT s.*, ${by.replaceAll('%', 's')}, (SELECT COUNT(*) FROM site_media m WHERE m.show_id = s.id) AS n FROM site_shows s WHERE s.down_at IS NOT NULL ORDER BY s.down_at DESC`)
      .all<SiteShow & { by: string; n: number }>(),
    db
      .prepare(`SELECT m.*, ${by.replaceAll('%', 'm')}, s.name AS show FROM site_media m JOIN site_shows s ON s.id = m.show_id WHERE m.down_at IS NOT NULL AND s.down_at IS NULL ORDER BY m.down_at DESC, m.id DESC`)
      .all<Media & { by: string; show: string }>(),
  ]);
  return { shows: shows.results, media: media.results };
}

export const countDown = async (db: D1Database, showId?: number) =>
  (
    await db
      .prepare(
        showId
          ? 'SELECT COUNT(*) AS n FROM site_media WHERE show_id = ?1 AND down_at IS NOT NULL'
          : `SELECT (SELECT COUNT(*) FROM site_shows WHERE down_at IS NOT NULL) +
             (SELECT COUNT(*) FROM site_media m JOIN site_shows s ON s.id = m.show_id WHERE m.down_at IS NOT NULL AND s.down_at IS NULL) AS n`,
      )
      .bind(...(showId ? [showId] : []))
      .first<{ n: number }>()
  )?.n ?? 0;

/** Which files on the site make up one photo or clip, and what BUNKER calls them. */
export function filesOf(file: string): [from: string, to: string][] {
  const n = /\/(\d+)\./.exec(file)?.[1];
  if (file.startsWith('photos/')) return [[file, '2048.jpg'], [`sizes/1280/${n}.jpg`, '1280.jpg'], [`sizes/640/${n}.jpg`, '640.jpg']];
  if (file === REEL) return [[file, 'clip.mp4'], ['reel-still.jpg', 'poster.jpg'], ['poster.jpg', 'first.jpg'], ['reel-phone.mp4', 'phone.mp4'], ['loop.mp4', 'loop.mp4'], ['loop-phone.mp4', 'loop-phone.mp4']];
  return [[file, 'clip.mp4'], [file.replace(/mp4$/, 'jpg'), 'poster.jpg']];
}
