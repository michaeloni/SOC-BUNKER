// What the site gets when a show is posted: two files, both made here from the show in the site's own shape (exportShow).
//   public.json      for everyone. Turnout, capacity, tickets sold and file names from people's phones are never in it.
//   press-kit.json   the same shows with those numbers. The site only reads it behind the press kit's PIN.
// The fields match PublicShow and Show in the site's lib/shows.ts, except that files are names in the show's folder
// (photos/05.jpg), not addresses. This file imports nothing that runs, so tests/site-posted.mjs can load it by itself.

import type { MediaFile, ShowFile } from '../data/siteShows';

export type PostedCredit = { name: string; link: string };
export type PostedMedia = {
  kind: 'photo' | 'clip' | 'reel';
  file: string;
  w: number;
  h: number;
  seconds: number | null;
  /** The main video only: the lighter copy with sound. */
  phone: string | null;
  /** Videos: the first frame, and the picture shown until someone presses play. */
  poster: string | null;
  still: string | null;
  credit: PostedCredit | null;
};
export type PostedShow = {
  slug: string;
  path: string;
  name: string;
  date: string;
  type: string;
  venue: string;
  city: string;
  host: PostedCredit;
  ownShow: boolean;
  lineup: string[];
  lineupMore: boolean;
  note: string;
  ticketsUrl: string;
  cover: string | null;
  coverFocus: string;
  background: string | null;
  loop: string | null;
  loopPhone: string | null;
  poster: string | null;
  media: PostedMedia[];
  shotBy: PostedCredit[];
};
export type KitShow = PostedShow & {
  attendance: number | null;
  attendanceIsEstimate: boolean;
  capacity: number | null;
  ticketsSold: number | null;
  photoCredit: string;
  videoCredit: string;
  reel: string | null;
  photos: string[];
};
/** One show, ready to post. `kit` is null when the night isn't in the press kit. */
export type Prepared = { show: PostedShow; kit: KitShow | null };

const REEL = 'reel.mp4';
const OUR_NAME = 'SONSOFCRISIS';

/** The show as everyone gets it. Named field by field, so a private one can't slip in. */
function publicShow(slug: string, f: ShowFile, sizes: MediaFile): PostedShow {
  const files = [...f.order, ...Object.keys(sizes).filter((n) => !f.order.includes(n)).sort()].filter((n) => sizes[n]);
  const creditOf = (file: string): PostedCredit | null => {
    const p = f.shotBy.find((x) => x.files.includes(file)) ?? f.shotBy.find((x) => x.files.includes(`${file.split('/')[0]}/*`));
    return p ? { name: p.name, link: p.link } : null;
  };
  const media = files.map((file): PostedMedia => {
    const kind = file === REEL ? 'reel' : file.startsWith('photos/') ? 'photo' : 'clip';
    const jpg = file.replace(/mp4$/, 'jpg');
    return {
      kind,
      file,
      w: sizes[file].w,
      h: sizes[file].h,
      seconds: sizes[file].seconds ?? null,
      phone: kind === 'reel' ? 'reel-phone.mp4' : null,
      poster: kind === 'reel' ? 'poster.jpg' : kind === 'clip' ? jpg : null,
      still: kind === 'reel' ? 'reel-still.jpg' : kind === 'clip' ? jpg : null,
      credit: creditOf(file),
    };
  });
  const there = (n?: string) => (n && sizes[n] ? n : null);
  const cover = there(f.cover) ?? [...files].sort().find((n) => n.startsWith('photos/')) ?? null;
  const reel = !!sizes[REEL];
  const host = { name: f.host?.name || (f.ownShow === false ? '' : OUR_NAME), link: f.host?.link ?? '' };
  return {
    slug,
    path: `/events/${f.date.slice(0, 4)}/${f.address}`,
    name: f.name,
    date: f.date,
    type: f.type,
    venue: f.venue,
    city: f.city,
    host,
    ownShow: host.name === OUR_NAME,
    lineup: f.lineup,
    lineupMore: !!f.lineupMore,
    note: f.note,
    ticketsUrl: f.ticketsUrl,
    cover,
    coverFocus: f.coverFocus ?? '',
    background: there(f.background) ?? cover,
    loop: reel ? 'loop.mp4' : null,
    loopPhone: reel ? 'loop-phone.mp4' : null,
    poster: reel ? 'poster.jpg' : null,
    media,
    // A person whose every photo came down isn't named anymore.
    shotBy: f.shotBy.filter((p) => media.some((m) => m.credit?.name === p.name && m.credit.link === p.link)).map(({ name, link }) => ({ name, link })),
  };
}

export function prepare(slug: string, f: ShowFile, sizes: MediaFile): Prepared {
  const show = publicShow(slug, f, sizes);
  const names = (test: (m: PostedMedia) => boolean) => [...new Set(show.media.filter(test).flatMap((m) => m.credit?.name ?? []))].join(', ');
  const kit: KitShow | null =
    (f.pressKit ?? show.ownShow)
      ? {
          ...show,
          attendance: f.attendance,
          attendanceIsEstimate: f.attendanceIsEstimate,
          capacity: f.capacity,
          ticketsSold: f.ticketsSold,
          photoCredit: names((m) => m.kind === 'photo'),
          videoCredit: names((m) => m.kind !== 'photo'),
          reel: show.loop && REEL,
          photos: show.media.filter((m) => m.kind === 'photo').map((m) => m.file).sort(),
        }
      : null;
  return { show, kit };
}

// ---------- The lock on the public file ----------

const CREDIT = ['name', 'link'];
const MEDIA = ['kind', 'file', 'w', 'h', 'seconds', 'phone', 'poster', 'still', 'credit'];
const SHOW = [
  'slug', 'path', 'name', 'date', 'type', 'venue', 'city', 'host', 'ownShow', 'lineup', 'lineupMore', 'note', 'ticketsUrl', 'cover', 'coverFocus', 'background', 'loop', 'loopPhone', 'poster', 'media', 'shotBy',
];

/**
 * Stops anything that isn't on the lists above from going public, whatever made it. Every public file goes through
 * here last. Adding a field to PostedShow doesn't make it public until it's added to a list too, on purpose.
 */
export function onlyPublic(shows: PostedShow[]): PostedShow[] {
  const check = (what: string, v: object | null, allowed: string[]) => {
    const odd = Object.keys(v ?? {}).find((k) => !allowed.includes(k));
    if (odd) throw new Error(`"${odd}" can't go in the public file (${what})`);
  };
  for (const s of shows) {
    check(s.slug, s, SHOW);
    check(`${s.slug} host`, s.host, CREDIT);
    for (const p of s.shotBy) check(`${s.slug} shotBy`, p, CREDIT);
    for (const m of s.media) {
      check(`${s.slug} ${m.file}`, m, MEDIA);
      check(`${s.slug} ${m.file} credit`, m.credit, CREDIT);
    }
    if (s.lineup.some((n) => typeof n !== 'string')) throw new Error(`the lineup of ${s.slug} isn't a list of names`);
  }
  return shows;
}

const newestFirst = (a: PostedShow, b: PostedShow) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug);

export const publicFile = (all: Prepared[]) => JSON.stringify({ version: 1, shows: onlyPublic(all.map((p) => p.show)).sort(newestFirst) });
export const kitFile = (all: Prepared[]) => JSON.stringify({ version: 1, shows: all.flatMap((p) => p.kit ?? []).sort(newestFirst) });

// ---------- What's different from what's on the site ----------

const FACTS: [keyof PostedShow, string][] = [
  ['name', 'name'], ['date', 'date'], ['path', 'link'], ['type', 'kind of night'], ['venue', 'venue'], ['city', 'city'], ['host', 'who hosted'], ['lineup', 'lineup'], ['lineupMore', '“and more”'], ['note', 'note'],
  ['ticketsUrl', 'ticket link'],
];
const NUMBERS: [keyof KitShow, string][] = [['attendance', 'turnout'], ['attendanceIsEstimate', 'turnout'], ['capacity', 'capacity'], ['ticketsSold', 'tickets sold']];
const differ = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const list = (words: string[]) => [...new Set(words)].join(', ');

/** The order people are named in isn't a change. */
const sorted = (p: Prepared) => ({ ...p.show, shotBy: [...p.show.shotBy].sort((a, b) => a.name.localeCompare(b.name)) });

/** What posting would change, a line each, for people. Empty when the site already has all of it. */
export function changes(before: Prepared, now: Prepared): string[] {
  const [a, b] = [before.show, now.show];
  const out: string[] = [];
  const facts = FACTS.filter(([k]) => differ(a[k], b[k])).map(([, word]) => word);
  if (facts.length) out.push(`New ${list(facts)}`);

  const [was, is] = [new Map(a.media.map((m) => [m.file, m])), new Map(b.media.map((m) => [m.file, m]))];
  const [added, gone] = [b.media.filter((m) => !was.has(m.file)), a.media.filter((m) => !is.has(m.file))];
  // The main video always has the same name, so a different one shows by its length and shape.
  const reels = [was.get(REEL), is.get(REEL)];
  const video = differ(...(reels.map((r) => r && [r.w, r.h, r.seconds]) as [unknown, unknown]));
  const plain = (l: PostedMedia[]) => l.filter((m) => m.kind !== 'reel').length;
  if (video) out.push(!reels[1] ? 'No main video anymore' : reels[0] ? 'Another main video' : 'A main video');
  if (plain(added)) out.push(`${count(plain(added), 'photo or clip', 'photos and clips')} added`);
  if (plain(gone)) out.push(`${count(plain(gone), 'photo or clip', 'photos and clips')} taken off`);
  if (a.cover !== b.cover) out.push('Another cover');
  else if (a.coverFocus !== b.coverFocus) out.push('What phones show of the cover');
  if (a.background !== b.background) out.push('Another photo behind the Shows list');
  const both = (l: PostedMedia[], other: Map<string, unknown>) => l.filter((m) => m.kind !== 'reel' && other.has(m.file)).map((m) => m.file);
  if (differ(both(a.media, is), both(b.media, was))) out.push('Another order');
  const credits = b.media.filter((m) => was.has(m.file) && !(video && m.kind === 'reel') && differ(was.get(m.file)!.credit, m.credit)).length;
  if (credits) out.push(`Another credit, or its link, on ${count(credits, 'photo or clip', 'photos and clips')}`);

  if (!before.kit !== !now.kit) out.push(now.kit ? 'In the press kit' : 'Out of the press kit');
  else if (before.kit && now.kit) {
    const numbers = NUMBERS.filter(([k]) => before.kit![k] !== now.kit![k]).map(([, word]) => word);
    if (numbers.length) out.push(`Press kit: ${list(numbers)}`);
  }
  // Anything this list has no words for still counts as a change.
  if (!out.length && differ(sorted(before), sorted(now))) out.push('Small details');
  return out;
}
