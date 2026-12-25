// Checks the files the site gets when shows are posted (lib/site/posted.ts). Above all: turnout, capacity, tickets sold
// and file names from people's phones never reach the public one. Runs with every `npm run check`; needs nothing online.
//   node tests/site-posted.mjs                                  the files, with made-up numbers
//   node tests/site-posted.mjs --site ../experiment001          also: the same as the site's own code makes, field by field
//   node tests/site-posted.mjs --bunker http://127.0.0.1:8788   also: what a running test copy hands out (only reads)

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

process.removeAllListeners('warning'); // Node says loading TypeScript directly is new
const { changes, kitFile, onlyPublic, prepare, publicFile } = await import('../lib/site/posted.ts');
const FIRST = JSON.parse(readFileSync(new URL('../lib/site/first-shows.json', import.meta.url), 'utf8'));
const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null);

const fails = [];
let checks = 0;
const ok = (what, yes, more = '') => {
  checks++;
  if (!yes) fails.push(`${what} ${more}`);
};
const same = (what, a, b) => ok(what, JSON.stringify(a) === JSON.stringify(b), `\n    ${JSON.stringify(a)?.slice(0, 300)}\n    ${JSON.stringify(b)?.slice(0, 300)}`);
const throws = (what, f) => {
  let threw = false;
  try {
    f();
  } catch {
    threw = true;
  }
  ok(what, threw);
};

const PRIVATE = /attendance|estimate|turnout|capacity|tickets?_?sold|"from"|contact|"id"|email|phone_?number/i;

// ---------- Numbers nobody could mistake, in a show that has everything ----------
const secret = { attendance: 918273, attendanceIsEstimate: true, capacity: 827364, ticketsSold: 736455 };
const loaded = FIRST.map(({ folder, show, media }) => ({
  folder,
  show: { ...show, ...secret, pressKit: true, somethingNew: 'NOT-FOR-EVERYONE' },
  media: Object.fromEntries(Object.entries(media).map(([k, m]) => [k, { ...m, from: 'SECRET-FILE-NAME.HEIC' }])),
}));
const all = loaded.map((x) => prepare(x.folder, x.show, x.media));
const [pub, kit] = [publicFile(all), kitFile(all)];
for (const n of ['918273', '827364', '736455', 'SECRET-FILE-NAME', 'NOT-FOR-EVERYONE']) ok(`public file has no ${n}`, !pub.includes(n));
ok('public file has no private field', !PRIVATE.test(pub.replaceAll('reel-phone.mp4', '')), PRIVATE.exec(pub)?.[0]);
for (const n of ['918273', '827364', '736455']) ok(`press kit file has ${n}`, kit.includes(n));
for (const n of ['SECRET-FILE-NAME', 'NOT-FOR-EVERYONE']) ok(`press kit file has no ${n}`, !kit.includes(n));

// The lock itself: whatever made the show, a field that isn't on the list stops the file.
throws('a press kit show in the public file is refused', () => onlyPublic([all[0].kit]));
throws('turnout in the public file is refused', () => onlyPublic([{ ...all[0].show, attendance: 1 }]));
throws('a new field is refused', () => onlyPublic([{ ...all[0].show, rate: 1 }]));
throws('a new field on a photo is refused', () => onlyPublic([{ ...all[0].show, media: [{ ...all[0].show.media[0], from: 'x' }] }]));
throws('a new field on a credit is refused', () => onlyPublic([{ ...all[0].show, shotBy: [{ name: 'x', link: '', email: 'x' }] }]));
throws('a new field on the host is refused', () => onlyPublic([{ ...all[0].show, host: { name: 'x', link: '', rate: 1 } }]));

// ---------- What changed, in words ----------
const { folder, show, media } = FIRST[0];
const was = prepare(folder, show, media);
const after = (s = {}, m = media) => changes(was, prepare(folder, { ...show, ...s }, m));
const photos = show.order.filter((f) => f.startsWith('photos/'));
const without = (f) => [{ order: show.order.filter((x) => x !== f) }, Object.fromEntries(Object.entries(media).filter(([k]) => k !== f))];
const swap = [...show.order];
[swap[2], swap[3]] = [swap[3], swap[2]];
const noCover = photos.find((f) => f !== show.cover && f !== show.background);
same('nothing changed', after(), []);
same('people in another order is no change', after({ shotBy: [...show.shotBy].reverse() }), []);
same('venue', after({ venue: 'x' }), ['New venue']);
same('two facts', after({ name: 'x', note: 'y' }), ['New name, note']);
same('order', after({ order: swap }), ['Another order']);
same('cover', after({ cover: noCover, background: show.background ?? show.cover }), ['Another cover']);
same('focus', after({ coverFocus: '1% 50%' }), ['What phones show of the cover']);
same('photo off', after(...without(noCover)), ['1 photo or clip taken off']);
same('photo on', after({ order: [...show.order, 'photos/99.jpg'] }, { ...media, 'photos/99.jpg': { w: 3, h: 2, from: 'x' } }), ['1 photo or clip added']);
same('turnout', after({ attendance: 5 }), ['Press kit: turnout']);
same('press kit', after({ pressKit: false }), ['Out of the press kit']);
if (media['reel.mp4']) {
  same('other main video', after({}, { ...media, 'reel.mp4': { ...media['reel.mp4'], seconds: 99 } }), ['Another main video']);
  same('no main video', after(...without('reel.mp4')), ['No main video anymore']);
}

// ---------- The same as the site's own code ----------
if (arg('--site')) {
  const repo = resolve(arg('--site'));
  const here = process.cwd();
  process.chdir(repo); // the site's code reads its folders from where it runs
  const site = await import(pathToFileURL(join(repo, 'lib/shows.ts')).href);
  const theirs = { public: site.getPublicShows(), kit: site.getPressKitShows() };
  process.chdir(here);
  const mine = FIRST.map((x) => prepare(x.folder, x.show, x.media));
  const short = (v) => JSON.parse(JSON.stringify(v).replaceAll(/\/shows\/\d{4}[^/"]*\//g, ''));
  const ours = (s) => ({ ...s, media: s.media.map(({ file, ...m }) => ({ src: file, ...m })) });
  const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v);
  for (const [what, list, his] of [['public', mine.map((p) => p.show), theirs.public], ['press kit', mine.flatMap((p) => p.kit ?? []), theirs.kit]]) {
    same(`${what}: which shows`, list.map((s) => s.slug).sort(), his.map((s) => s.slug).sort());
    for (const s of his) {
      const [a, b] = [sort(short(s)), sort(ours(list.find((x) => x.slug === s.slug) ?? { media: [] }))];
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'inPressKit') same(`${what}: ${s.slug} ${k}`, a[k], b[k]);
    }
  }
}

// ---------- A running test copy ----------
if (arg('--bunker')) {
  const get = async (f) => {
    const r = await fetch(`${arg('--bunker')}/site/files/${f}`, { redirect: 'manual' });
    ok(`${f} answers`, r.status === 200, String(r.status));
    return r.text();
  };
  const [p, k] = [await get('public.json'), await get('press-kit.json')];
  ok('test copy: no private field in the public file', !PRIVATE.test(p.replaceAll('reel-phone.mp4', '')));
  const slugs = new Set(JSON.parse(p).shows.map((s) => s.slug));
  ok('test copy: every press kit show is public too', JSON.parse(k).shows.every((s) => slugs.has(s.slug)));
  JSON.parse(p).shows.forEach((s) => onlyPublic([s]));
}

console.log(`${checks} checks: ${fails.length ? `${fails.length} FAILED` : 'all passed'}`);
for (const f of fails) console.log('  ' + f);
process.exit(fails.length ? 1 : 0);
