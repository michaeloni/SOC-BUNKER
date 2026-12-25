// Checks that the shows in BUNKER match the site's own code exactly: every fact, credit, photo, clip and the order,
// and that every file came over byte for byte.
//
// Run it against the test copy (`npm run dev:test`, port 8788), after The site → Copy them in has finished there:
//   node tests/site-shows.mjs ../experiment001
// The files are compared with the ones on SITE_URL (https://sonsofcrisis.com unless you set it).
// It only reads; nothing is changed.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://127.0.0.1:8788';
const SITE = process.env.SITE_URL ?? 'https://sonsofcrisis.com';
const repo = process.argv[2];
if (!repo) throw new Error('Use: node tests/site-shows.mjs <folder of the site’s code>');
const dir = join(repo, 'content', 'shows');
const fails = [];
let checks = 0;
const same = (what, a, b) => {
  checks++;
  if (JSON.stringify(a) !== JSON.stringify(b)) fails.push(`${what}\n    site:   ${JSON.stringify(a)?.slice(0, 300)}\n    BUNKER: ${JSON.stringify(b)?.slice(0, 300)}`);
};

/** One way of writing the same thing: "photos/*" spelled out, people A to Z, our own shows without a host. */
function plain(show, media) {
  const files = Object.keys(media).sort();
  const s = { hidden: false, lineupMore: false, coverFocus: '', background: '', note: '', ticketsUrl: '', ...show };
  s.host = show.host && show.host.name !== 'SONSOFCRISIS' ? show.host : null;
  s.ownShow = show.ownShow ?? !s.host;
  s.pressKit = show.pressKit ?? s.ownShow;
  s.order = [...show.order, ...files.filter((f) => !show.order.includes(f))];
  s.shotBy = show.shotBy
    .map((p) => ({ name: p.name, link: p.link, files: files.filter((f) => p.files.includes(f) || p.files.includes(`${f.split('/')[0]}/*`)) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return s;
}

const page = await (await fetch(`${BASE}/site`)).text();
const mine = [];
for (const id of new Set([...page.matchAll(/\/site\/shows\/(\d+)"/g)].map((m) => m[1]))) {
  const r = await fetch(`${BASE}/site/shows/${id}/show.json`);
  mine.push({ id, ...(await r.json()) });
}

const sha = async (url) => {
  const r = await fetch(url);
  if (!r.ok) return `${r.status} ${url}`;
  return createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex');
};

for (const folder of readdirSync(dir).filter((f) => /^\d{4}-/.test(f))) {
  const read = (f) => JSON.parse(readFileSync(join(dir, folder, f), 'utf8'));
  const [show, media] = [read('show.json'), read('media.json')];
  const b = mine.find((x) => x.folder === folder);
  if (!b) {
    fails.push(`${folder}: not in BUNKER`);
    continue;
  }
  const [x, y] = [plain(show, media), plain(b.show, b.media)];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) same(`${folder} ${k}`, x[k], y[k]);
  for (const f of new Set([...Object.keys(media), ...Object.keys(b.media)])) {
    const pick = (m) => m && [m.w, m.h, m.seconds, m.from];
    same(`${folder} ${f}`, pick(media[f]), pick(b.media[f]));
  }

  // The files. A tile's address has the number BUNKER gave it; its page says which file it is.
  const html = await (await fetch(`${BASE}/site/shows/${b.id}?credit=all`)).text();
  const ids = [...html.matchAll(/<input type="checkbox"[^>]*name="m"[^>]*>/g)].map(([t]) => [/aria-label="([^"]+)"/.exec(t)[1], /value="(\d+)"/.exec(t)[1]]);
  same(`${folder} files on the page`, Object.keys(media).length, ids.length);
  const pairs = ids.flatMap(([f, id]) => {
    const n = /\/(\d+)\./.exec(f)?.[1];
    const list = f.startsWith('photos/')
      ? [[f, '2048.jpg'], [`sizes/1280/${n}.jpg`, '1280.jpg'], [`sizes/640/${n}.jpg`, '640.jpg']]
      : f === 'reel.mp4'
        ? [[f, 'clip.mp4'], ['reel-still.jpg', 'poster.jpg'], ['poster.jpg', 'first.jpg'], ['reel-phone.mp4', 'phone.mp4'], ['loop.mp4', 'loop.mp4'], ['loop-phone.mp4', 'loop-phone.mp4']]
        : [[f, 'clip.mp4'], [f.replace('.mp4', '.jpg'), 'poster.jpg']];
    return list.map(([from, to]) => [`${SITE}/shows/${folder}/${from}`, `${BASE}/site/media/${id}/${to}`]);
  });
  while (pairs.length) await Promise.all(pairs.splice(0, 8).map(async ([a, z]) => same(a, await sha(a), await sha(z))));
}

console.log(fails.length ? `${fails.length} of ${checks} checks failed:\n- ${fails.join('\n- ')}` : `All ${checks} checks passed: BUNKER matches the site.`);
process.exit(fails.length ? 1 : 0);
