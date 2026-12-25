// Copies the facts of the shows already on sonsofcrisis.com out of the site's code, so BUNKER can take them over
// (The site → Copy them in). Only needed again if a show was added to the site the old way before posting moves here.
//   node scripts/site-shows.mjs ../experiment001
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repo = process.argv[2];
if (!repo) {
  console.error('Use: node scripts/site-shows.mjs <folder of the site’s code>');
  process.exit(1);
}
const dir = join(repo, 'content', 'shows');
const read = (folder, file) => JSON.parse(readFileSync(join(dir, folder, file), 'utf8'));
const shows = readdirSync(dir)
  .filter((f) => /^\d{4}-\d{2}-\d{2}-/.test(f))
  .sort()
  .map((folder) => ({ folder, show: read(folder, 'show.json'), media: read(folder, 'media.json') }));
writeFileSync(new URL('../lib/site/first-shows.json', import.meta.url), JSON.stringify(shows, null, 1) + '\n');
for (const s of shows) console.log(`${s.folder}: ${s.show.name}, ${Object.keys(s.media).length} photos and clips`);
