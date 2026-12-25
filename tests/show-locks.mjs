// The lock test for partner and backer logins: knocks on every page, save and download in the app as a
// partner, a backer and street team, and expects "not allowed" everywhere except home, Help and, for a
// partner with guest logins on, the promo kit of a show they're on.
//
// Run it on your PC against the test copy (`npm run dev:test`, port 8788), which has its own copy of the local
// data, so the app you look at on 8787 is never touched:
//   node tests/show-locks.mjs           guest logins off (as online today): partners get nothing
//   node tests/show-locks.mjs --guests  the test copy was started with GUEST_LOGINS=on in .dev.vars
//
// It pretends to be other roles by changing the DEV_USER_EMAIL person's role in the TEST COPY's database for a
// moment, and makes two throwaway shows. Everything is put back at the end, even if a check fails.
// Never run it against the online app: it only talks to 127.0.0.1.

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';

// Runs against the test copy (npm run dev:test, port 8788, its own local data), so it never changes what's on 8787.
const BASE = 'http://127.0.0.1:8788';
const GUESTS = process.argv.includes('--guests');
const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const me = /^DEV_USER_EMAIL=(.+)$/m.exec(readFileSync(join(ROOT, '.dev.vars'), 'utf8'))?.[1]?.trim().toLowerCase();
if (!me) throw new Error('No DEV_USER_EMAIL in .dev.vars');

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SQL_FILE = join(tmpdir(), 'bunker-lock-test.sql');
function sql(command) {
  writeFileSync(SQL_FILE, command);
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', '.wrangler-test/state', '--json', '--file', JSON.stringify(SQL_FILE)], {
    cwd: ROOT, encoding: 'utf8', shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
  });
  return JSON.parse(out.slice(out.indexOf('['))).flatMap((r) => r.results);
}

// Every page and route in app/, as URL patterns with the methods they answer.
function routes() {
  const list = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/^(page|route)\.tsx?$/.test(f)) {
        const path = '/' + relative(join(ROOT, 'app'), dir).split(sep).join('/');
        const src = readFileSync(p, 'utf8');
        const methods = f.startsWith('page') ? ['GET'] : ['GET', 'POST'].filter((m) => new RegExp(`export (const|async function|function) ${m}\\b`).test(src));
        for (const m of methods) list.push({ path: path === '/.' ? '/' : path.replace(/\/\.$/, ''), method: m });
      }
    }
  };
  walk(join(ROOT, 'app'));
  return list;
}

const OPEN = new Set(['/', '/help', '/help/[...slug]', '/no-access', '/healthz', '/backed', '/partner']);
const EVENT_ROUTES = /^\/(deals|promo|shows|backed|partner)\/\[id\]/;
// A backer's own page. Their statement opens only once the show is settled (the test shows aren't), so it stays refused here.
const BACKER_VIEW = new Set(['/backed/[id]']);
// A partner's own page (their statement needs a settled show, so it stays refused here) and the promo kit.
const PARTNER_VIEW = new Set(['/partner/[id]', '/promo/[id]', '/promo/[id]/qr/[tag]', '/promo/[id]/flyers/[fid]']);
const PARTNER_EDIT = new Set(['/promo/[id]/check', '/promo/[id]/links', '/promo/[id]/plan', '/promo/[id]/save', '/promo/[id]/links/[lid]/remove', '/promo/[id]/flyers', '/promo/[id]/flyers/[fid]/cover', '/promo/[id]/flyers/[fid]/remove']);
const FILL = { aid: '999999', lid: '999999', pid: '999999', tid: '999999', mid: '999999', sid: '999999', n: '1', key: 'nope', state: 'off', file: 'nope', tag: 'nope', doc: 'letter', '...slug': 'getting-started' };

function url(path, eventId) {
  return path.replace(/\[([^\]]+)\]/g, (_, k) => (k === 'id' ? (EVENT_ROUTES.test(path) ? String(eventId) : '999999') : FILL[k]));
}

async function knock(method, u) {
  const r = await fetch(BASE + u, {
    method,
    redirect: 'manual',
    headers: method === 'POST' ? { 'sec-fetch-site': 'same-origin', 'content-type': 'application/x-www-form-urlencoded' } : {},
    body: method === 'POST' ? '' : undefined,
  });
  const loc = r.headers.get('location') ?? '';
  return { status: r.status, refused: /\/no-access\?why=(role|show)/.test(loc) || r.status === 403, loc };
}

const fails = [];
let checks = 0;
const original = sql(`SELECT role FROM people WHERE email = ${q(me)}`)[0]?.role;
if (!original) throw new Error('The DEV_USER_EMAIL person is not in the local people table');
const before = sql('SELECT MAX(id) AS m FROM change_log')[0].m;
let A, B;
try {
  // Two throwaway shows: A has this person on its list, B doesn't.
  sql("INSERT INTO events (name, created_by) VALUES ('Lock test A', 'lock-test'), ('Lock test B', 'lock-test')");
  [A, B] = sql("SELECT id FROM events WHERE name IN ('Lock test A', 'Lock test B') ORDER BY id").map((r) => r.id);
  const all = routes();

  const cases = [
    { role: 'partner', part: 'partner', edit: 0 },
    { role: 'partner', part: 'partner', edit: 1 },
    { role: 'partner', part: 'backer', edit: 0 }, // a backer row never opens partner pages
    { role: 'backer', part: 'backer', edit: 0 },
    { role: 'backer', part: 'partner', edit: 1 }, // nor does a partner row for a backer
    { role: 'street_team', part: 'partner', edit: 1 },
  ];
  for (const c of cases) {
    sql(`UPDATE people SET role = ${q(c.role)} WHERE email = ${q(me)};
         DELETE FROM show_access WHERE event_id IN (${A}, ${B});
         INSERT INTO show_access (event_id, email, part, can_edit, backer_line) VALUES (${A}, ${q(me)}, ${q(c.part)}, ${c.edit}, '')`);
    const label = `${c.role} (listed on A as ${c.part}${c.edit ? ', can edit' : ''})`;
    for (const { path, method } of all) {
      if (OPEN.has(path)) continue;
      for (const ev of EVENT_ROUTES.test(path) ? [A, B] : [A]) {
        const partnerOk = GUESTS && c.role === 'partner' && c.part === 'partner' && ev === A;
        const backerOk = GUESTS && c.role === 'backer' && c.part === 'backer' && ev === A && BACKER_VIEW.has(path) && method === 'GET';
        const allowed = backerOk || (partnerOk && ((PARTNER_VIEW.has(path) && method === 'GET') || (PARTNER_EDIT.has(path) && method === 'POST' && c.edit === 1)));
        const r = await knock(method, url(path, ev));
        checks++;
        if (allowed === r.refused) fails.push(`${label}: ${method} ${url(path, ev)} should be ${allowed ? 'allowed' : 'refused'}, got ${r.status} ${r.loc}`);
      }
    }
  }

  // Owners' and crew's pages still open (reading only; no saves).
  for (const role of ['crew', 'owner']) {
    sql(`UPDATE people SET role = ${q(role)} WHERE email = ${q(me)}`);
    for (const path of ['/shows/[id]', '/deals/[id]', '/promo/[id]']) {
      const r = await knock('GET', url(path, A));
      checks++;
      if (r.refused || r.status >= 400) fails.push(`${role}: GET ${url(path, A)} should open, got ${r.status} ${r.loc}`);
    }
    // The site is for owners only, crew included in "no" (lib/roles.ts).
    for (const { path, method } of all.filter((x) => x.path.startsWith('/site'))) {
      const r = await knock(method, url(path, A));
      checks++;
      if (r.refused !== (role !== 'owner')) fails.push(`${role}: ${method} ${path} should be ${role === 'owner' ? 'allowed' : 'refused'}, got ${r.status} ${r.loc}`);
    }
  }
} finally {
  sql(`UPDATE people SET role = ${q(original)} WHERE email = ${q(me)}`);
  if (A) {
    const ids = `${A}, ${B}`;
    sql(`DELETE FROM show_access WHERE event_id IN (${ids}); DELETE FROM show_files WHERE event_id IN (${ids}); DELETE FROM promo_checks WHERE event_id IN (${ids});
         DELETE FROM promo_links WHERE event_id IN (${ids}); DELETE FROM promo WHERE event_id IN (${ids});
         DELETE FROM events WHERE id IN (${ids})`);
  }
  const after = sql('SELECT MAX(id) AS m FROM change_log')[0].m;
  if (after > before)
    sql(`INSERT INTO change_log (actor, tool, entity, action, summary) VALUES ('lock-test', 'tests', 'test', 'note',
         ${q(`Lines ${before + 1} to ${after} came from the lock test (tests/show-locks.mjs); its shows were deleted.`)})`);
}

console.log(`${checks} checks, guest logins ${GUESTS ? 'on' : 'off'}: ${fails.length ? `${fails.length} FAILED` : 'all passed'}`);
for (const f of fails) console.log('  ' + f);
process.exit(fails.length ? 1 : 0);
