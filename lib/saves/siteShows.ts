// The site's shows: copying in the ones already on the site, adding and editing a show, credits, and which show a
// photo or clip is in. Owners only (the 'site' capability). Nothing here changes the public site.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { str, validDate } from '../data/contacts';
import type { Media } from '../data/site';
import { FACTS, type Patch } from '../data/siteHistory';
import {
  addressFor, exportShow, filesOf, FIRST_SHOWS, getSiteShow, loadSiteShow, numberStatements, REEL, slug, type ShowFile, type SiteShow,
} from '../data/siteShows';
import { prepareAll } from '../data/sitePosts';
import { kitFile, publicFile } from '../site/posted';
import { nameOf } from './siteDown';
import { commit, remember } from './siteHistory';

const TOOL = 'site';
const who = (c: Ctx) => c.get('user').email;
const show = (c: Ctx) => getSiteShow(c.env.DB, Number(c.req.param('sid')));
/** The same, if it isn't taken down: nothing in a show that's down can be changed. */
const upShow = async (c: Ctx) => {
  const s = await show(c);
  return s?.down_at ? null : s;
};

/** The contact with this name (any case), or a new one. */
async function person(c: Ctx, name: string, fill: { instagram: string; role: string }): Promise<{ id: number; added: boolean }> {
  const db = c.env.DB;
  const have = await db.prepare('SELECT id, instagram FROM contacts WHERE LOWER(name) = LOWER(?) ORDER BY archived, id LIMIT 1').bind(name).first<{ id: number; instagram: string }>();
  if (have) {
    if (!have.instagram && fill.instagram) await db.prepare('UPDATE contacts SET instagram = ? WHERE id = ?').bind(fill.instagram, have.id).run();
    return { id: have.id, added: false };
  }
  const made = await db
    .prepare("INSERT INTO contacts (name, kind, role, instagram, city, relationship, created_by) VALUES (?, 'crew', ?, ?, '', 'worked', ?) RETURNING id")
    .bind(name, fill.role, fill.instagram, who(c))
    .first<{ id: number }>();
  await logStatement(db, { actor: who(c), tool: 'contacts', entity: 'contact', entityId: made!.id, action: 'create', summary: `Added ${name} from The site` }).run();
  return { id: made!.id, added: true };
}
const handle = (v: string) => v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/[/?].*$/, '');

// ---------- Copying in the shows that were already on the site ----------

/** Adds the shows with their facts. Their photos and clips follow in copyFiles, a few at a time. */
export const copyStart = async (c: Ctx) => {
  const db = c.env.DB;
  let last = 0;
  for (const { folder, show: f, media } of FIRST_SHOWS) {
    const top = (kind: string) => Math.max(0, ...Object.keys(media).filter((x) => x.startsWith(`${kind}/`)).map((x) => parseInt(x.split('/')[1], 10)));
    const own = f.ownShow ?? (!f.host || f.host.name === c.env.ORG_NAME);
    const host = !own && f.host ? await person(c, f.host.name, { instagram: handle(f.host.link), role: 'Host' }) : null;
    const made = await db
      .prepare(
        `INSERT INTO site_shows (folder, name, date, address, type, venue, city, own_show, host_id, lineup, lineup_more, note, tickets_url, attendance, attendance_est,
           capacity, tickets_sold, hidden, press_kit, cover_focus, last_photo, last_clip, on_site, copying, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?) ON CONFLICT (folder) DO NOTHING RETURNING id`,
      )
      .bind(
        folder, f.name, f.date, f.address, f.type, f.venue, f.city, own ? 1 : 0, host?.id ?? null, JSON.stringify(f.lineup), f.lineupMore ? 1 : 0, f.note, f.ticketsUrl,
        f.attendance, f.attendanceIsEstimate ? 1 : 0, f.capacity, f.ticketsSold, f.hidden ? 1 : 0, f.pressKit == null ? null : f.pressKit ? 1 : 0, f.coverFocus ?? '',
        top('photos'), top('clips'), who(c),
      )
      .first<{ id: number }>();
    if (!made) continue;
    last = made.id;
    await db.batch(remember(db, who(c), { id: made.id, name: f.name }, 'copied in from the site', null, 'create'));
  }
  if (!last) flash(c, 'ok', 'They’re already here.');
  return c.redirect('/site', 303);
};

const AT_ONCE = 6;

/** Copies the next few photos and clips. The page keeps asking until nothing is left (public/js/site-shows.js). */
export const copyFiles = async (c: Ctx) => {
  const s = await show(c);
  const source = FIRST_SHOWS.find((f) => f.folder === s?.folder);
  if (!s || !source) return c.notFound();
  const names = Object.keys(source.media);
  let left = 0;
  let error = '';
  if (!c.env.SITE) error = 'Storage for the site isn’t switched on yet.';
  else if (s.copying) {
    const have = new Set((await c.env.DB.prepare('SELECT file FROM site_media WHERE show_id = ?').bind(s.id).all<{ file: string }>()).results.map((r) => r.file));
    const todo = names.filter((n) => !have.has(n));
    // Videos are big, so each goes by itself.
    const next = todo[0]?.endsWith('.mp4') ? todo.slice(0, 1) : todo.filter((n) => !n.endsWith('.mp4')).slice(0, AT_ONCE);
    const people = new Map<string, number>();
    for (const p of source.show.shotBy) people.set(p.name, (await person(c, p.name, { instagram: handle(p.link), role: 'Photographer' })).id);
    const done = await Promise.allSettled(next.map((n) => copyOne(c, s, source.show, n, source.media[n], people)));
    const bad = done.find((d) => d.status === 'rejected');
    if (bad) {
      console.error(bad.reason);
      error = 'The site didn’t send one of the files. Nothing is lost; try again in a moment.';
    }
    left = todo.length - done.filter((d) => d.status === 'fulfilled').length;
    if (!left) await c.env.DB.prepare('UPDATE site_shows SET copying = 0 WHERE id = ?').bind(s.id).run();
  }
  if (c.req.header('x-requested-with')) return Response.json({ left, total: names.length, error }, { headers: { 'Cache-Control': 'no-store' } });
  flash(c, error ? 'err' : 'ok', error || (left ? `${left} left to copy. Press it again.` : 'All copied.'));
  return c.redirect(`/site/shows/${s.id}`, 303);
};

async function copyOne(c: Ctx, s: SiteShow, f: ShowFile, file: string, info: { w: number; h: number; seconds?: number; from: string }, people: Map<string, number>) {
  const bucket = c.env.SITE!;
  const folder = `media/${crypto.randomUUID()}/`;
  const photo = file.startsWith('photos/');
  const put: string[] = [];
  let size = 0;
  try {
    for (const [from, to] of filesOf(file)) {
      const r = await fetch(`${c.env.SITE_URL}/shows/${s.folder}/${from}`);
      const type = r.headers.get('content-type') ?? '';
      const bytes = await r.arrayBuffer();
      const said = Number(r.headers.get('content-length') ?? bytes.byteLength);
      if (!r.ok || !type.startsWith(to.endsWith('.mp4') ? 'video/' : 'image/') || !bytes.byteLength || (!r.headers.get('content-encoding') && said !== bytes.byteLength)) {
        throw new Error(`${s.folder}/${from}: ${r.status} ${type} ${bytes.byteLength} of ${said}`);
      }
      await bucket.put(folder + to, bytes, { httpMetadata: { contentType: type } });
      put.push(folder + to);
      size += bytes.byteLength;
    }
    const credited = f.shotBy.filter((p) => p.files.includes(file) || p.files.includes(`${file.split('/')[0]}/*`)).map((p) => people.get(p.name)!);
    const at = f.order.indexOf(file);
    const db = c.env.DB;
    const id = '(SELECT id FROM site_media WHERE folder = ?)';
    // size 0: the original isn't in BUNKER, only the site's copies.
    await db.batch([
      db
        .prepare("INSERT INTO site_media (kind, name, size, print, folder, state, w, h, seconds, web_size, added_by, show_id, file, pos, main_state) VALUES (?, ?, 0, '', ?, 'ready', ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(photo ? 'photo' : 'clip', info.from, folder, info.w, info.h, info.seconds ?? null, size, who(c), s.id, file, at < 0 ? f.order.length + 1 : at + 1, file === REEL ? 'ready' : null),
      ...credited.map((p) => db.prepare(`INSERT INTO site_credits (media_id, contact_id) VALUES (${id}, ?)`).bind(folder, p)),
      ...(f.cover === file ? [db.prepare(`UPDATE site_shows SET cover_id = ${id} WHERE id = ?`).bind(folder, s.id)] : []),
      ...(f.background === file ? [db.prepare(`UPDATE site_shows SET background_id = ${id} WHERE id = ?`).bind(folder, s.id)] : []),
    ]);
  } catch (e) {
    if (put.length) await bucket.delete(put);
    // Two pages copying at once: the other one was first, so this file is here.
    if (/UNIQUE/i.test(String(e))) return;
    throw e;
  }
}

// ---------- Adding and editing ----------

const number = (f: FormData, k: string) => {
  const s = str(f, k, 12).replace(/[^0-9]/g, '');
  return s ? Math.min(1_000_000, Number(s)) : null;
};

/** The facts form, cleaned. Answers with a message when something has to be fixed. */
function readShow(f: FormData) {
  const own = str(f, 'own', 3) !== 'no';
  const url = str(f, 'tickets_url', 500);
  const kit = str(f, 'press_kit', 3);
  const x = {
    name: str(f, 'name', 120),
    date: str(f, 'date', 10),
    type: str(f, 'type', 60),
    venue: str(f, 'venue', 120),
    city: str(f, 'city', 60),
    own_show: own ? 1 : 0,
    lineup: JSON.stringify(str(f, 'lineup', 4000).split('\n').map((l) => l.trim().slice(0, 80)).filter(Boolean).slice(0, 60)),
    lineup_more: f.get('lineup_more') ? 1 : 0,
    note: str(f, 'note', 600),
    tickets_url: url,
    attendance: number(f, 'attendance'),
    attendance_est: f.get('attendance_est') ? 1 : 0,
    capacity: number(f, 'capacity'),
    tickets_sold: number(f, 'tickets_sold'),
    press_kit: kit === 'yes' ? 1 : kit === 'no' ? 0 : null,
  };
  const bad = !x.name ? 'The show needs a name.' : !validDate(x.date) ? 'The show needs a date.' : url && !/^https:\/\/[^\s]+$/i.test(url) ? 'The ticket link has to start with https://' : '';
  return { x, bad, host: own ? '' : str(f, 'host', 120), hostInstagram: handle(str(f, 'host_instagram', 80)), event: Number(f.get('event_id')) || null };
}

/** An address (or folder) nobody else has: adds -2, -3… when it's taken. */
async function free(db: D1Database, sql: string, args: (string | number)[], base: string) {
  for (let i = 1; ; i++) {
    const v = i === 1 ? base : `${base}-${i}`;
    if (!(await db.prepare(sql).bind(v, ...args).first())) return v;
  }
}
const FREE_ADDRESS = 'SELECT 1 FROM site_shows WHERE address = ? AND substr(date, 1, 4) = ? AND id != ?';

export const create = async (c: Ctx) => {
  const db = c.env.DB;
  const r = readShow(await c.req.formData());
  if (r.bad) {
    flash(c, 'err', r.bad);
    return c.redirect(`/site/shows/new${r.event ? `?event=${r.event}` : ''}`, 303);
  }
  const host = r.host ? await person(c, r.host, { instagram: r.hostInstagram, role: 'Host' }) : null;
  const folder = await free(db, 'SELECT 1 FROM site_shows WHERE folder = ?', [], `${r.x.date}-${slug(r.x.name) || 'show'}`);
  const row = { ...r.x, host_id: host?.id ?? null, event_id: r.event, folder, address: await free(db, FREE_ADDRESS, [r.x.date.slice(0, 4), 0], addressFor(r.x.name, r.x.date)), created_by: who(c) };
  const keys = Object.keys(row);
  const made = await db.prepare(`INSERT INTO site_shows (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')}) RETURNING id`).bind(...Object.values(row)).first<{ id: number }>();
  await db.batch(remember(db, who(c), { id: made!.id, name: r.x.name }, 'added the show', null, 'create'));
  flash(c, 'ok', 'Saved as a draft. Now send its photos and clips.');
  return c.redirect(`/site/shows/${made!.id}`, 303);
};

export const save = async (c: Ctx) => {
  const db = c.env.DB;
  const s = await upShow(c);
  if (!s) return c.notFound();
  const r = readShow(await c.req.formData());
  if (r.bad) {
    flash(c, 'err', r.bad);
    return c.redirect(`/site/shows/${s.id}/edit`, 303);
  }
  const host = r.host ? await person(c, r.host, { instagram: r.hostInstagram, role: 'Host' }) : null;
  // The link stays the same once a show is on the site: people may have shared it.
  const address = s.on_site ? s.address : await free(db, FREE_ADDRESS, [r.x.date.slice(0, 4), s.id], addressFor(r.x.name, r.x.date));
  const row = { ...r.x, host_id: host?.id ?? null, event_id: r.event, address };
  const keys = Object.keys(row) as (keyof typeof row)[];
  const changed = keys.filter((k) => row[k] !== s[k]);
  if (changed.length) {
    const what = `changed the ${[...new Set(changed.map((k) => FACTS[k]))].join(', ')}`;
    flash(c, 'ok', 'Saved.', await commit(c, { id: s.id, name: r.x.name }, what, { show: Object.fromEntries(changed.map((k) => [k, [s[k], row[k]]])) }));
  } else flash(c, 'ok', 'No changes to save.');
  return c.redirect(`/site/shows/${s.id}`, 303);
};

/** Only an empty show can be deleted, so photos never go with it by accident. */
export const remove = async (c: Ctx) => {
  const s = await show(c);
  if (!s) return c.notFound();
  const gone = await c.env.DB.prepare('DELETE FROM site_shows WHERE id = ? AND on_site = 0 AND NOT EXISTS (SELECT 1 FROM site_media WHERE show_id = site_shows.id)').bind(s.id).run();
  if (!gone.meta.changes) {
    flash(c, 'err', 'Only a show with no photos or clips can be deleted.');
    return c.redirect(`/site/shows/${s.id}`, 303);
  }
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'show', entityId: s.id, action: 'delete', summary: `Deleted ${s.name} from The site` }).run();
  flash(c, 'ok', `${s.name} is deleted.`);
  return c.redirect('/site', 303);
};

// ---------- Credits ----------

/** Says who shot the ticked photos and clips. Replaces whoever was credited; an empty name takes the credit off. */
export const credit = async (c: Ctx) => {
  const db = c.env.DB;
  const s = await upShow(c);
  if (!s) return c.notFound();
  const f = await c.req.formData();
  const picked = [...new Set(f.getAll('m').map(Number))].filter((n) => Number.isSafeInteger(n) && n > 0);
  const name = str(f, 'name', 120);
  const clear = f.get('clear') === '1';
  const back = f.get('back') === 'media' && picked.length === 1 ? `/site/${picked[0]}` : `/site/shows/${s.id}`;
  const say = !picked.length ? 'Tick the photos and clips first.' : !name && !clear ? 'Type who shot them.' : '';
  if (say) {
    flash(c, 'err', say);
    return c.redirect(back.startsWith('/site/shows') ? `${back}?credit=all` : back, 303);
  }
  const p = clear ? null : await person(c, name, { instagram: handle(str(f, 'instagram', 80)), role: 'Photographer' });
  // Who's credited now, for Undo. Only what's in this show counts.
  const had = new Map<number, number[]>();
  for (const r of (
    await db.prepare('SELECT m.id, c.contact_id FROM site_media m LEFT JOIN site_credits c ON c.media_id = m.id WHERE m.show_id = ? AND m.down_at IS NULL ORDER BY c.rowid').bind(s.id).all<{ id: number; contact_id: number | null }>()
  ).results) had.set(r.id, [...(had.get(r.id) ?? []), ...(r.contact_id == null ? [] : [r.contact_id])]);
  const ids = picked.filter((n) => had.has(n));
  const n = `${ids.length} ${ids.length === 1 ? 'photo or clip' : 'photos and clips'}`;
  const credits: Patch['credits'] = {};
  for (const id of ids) if (had.get(id)!.join() !== (p ? String(p.id) : '')) credits[id] = [had.get(id)!, p ? [p.id] : []];
  if (!Object.keys(credits).length) {
    flash(c, 'ok', 'No changes to save.');
    return c.redirect(back, 303);
  }
  const done = await commit(c, s, p ? `credited ${n} to ${name}` : `took the credit off ${n}`, { credits });
  flash(c, 'ok', p ? `Credited ${n} to ${name}.${p.added ? ' They’re in Contacts now too.' : ''}` : `Credit taken off ${n}.`, done);
  return c.redirect(back, 303);
};

// ---------- Which show a photo or clip is in ----------

/** Puts one upload into a show, at the end of its order. */
export function placeStatements(db: D1Database, mediaId: number, showId: number): D1PreparedStatement[] {
  return [
    db
      .prepare('UPDATE site_media SET show_id = ?1, file = NULL, pos = (SELECT COALESCE(MAX(m.pos), 0) + 1 FROM site_media m WHERE m.show_id = ?1) WHERE id = ?2 AND show_id IS NOT ?1')
      .bind(showId, mediaId),
  ];
}

export const move = async (c: Ctx) => {
  const db = c.env.DB;
  const m = await db.prepare('SELECT * FROM site_media WHERE id = ?').bind(Number(c.req.param('mid'))).first<Media>();
  if (!m) return c.notFound();
  const to = Number((await c.req.formData()).get('show')) || null;
  const s = to ? await getSiteShow(db, to) : null;
  const from = m.show_id ? await getSiteShow(db, m.show_id) : null;
  if ((to && !s) || to === m.show_id || m.down_at || from?.down_at || s?.down_at) return c.redirect(`/site/${m.id}`, 303);
  if (from?.copying) {
    flash(c, 'err', 'Its show is still being copied in. Try again once that’s done.');
    return c.redirect(`/site/${m.id}`, 303);
  }
  if (m.file === REEL) {
    flash(c, 'err', 'This is the show’s main video, so it stays with it.');
    return c.redirect(`/site/${m.id}`, 303);
  }
  await db.batch([
    // It can't stay another show's cover or background.
    db.prepare('UPDATE site_shows SET cover_id = NULLIF(cover_id, ?1), background_id = NULLIF(background_id, ?1) WHERE id = ?2').bind(m.id, m.show_id),
    ...(s ? placeStatements(db, m.id, s.id) : [db.prepare('UPDATE site_media SET show_id = NULL, file = NULL, pos = NULL WHERE id = ?').bind(m.id)]),
    ...(s && m.state === 'ready' ? numberStatements(db, m.id) : []),
    ...(from ? remember(db, who(c), from, `moved ${nameOf(m)} ${s ? `to ${s.name}` : 'out of the show'}`, null) : []),
    ...(s ? remember(db, who(c), s, `put ${m.name} in${from ? `, from ${from.name}` : ''}`, null) : []),
  ]);
  flash(c, 'ok', s ? `It’s in ${s.name} now.` : 'It’s not in a show anymore.');
  return c.redirect(`/site/${m.id}`, 303);
};

// ---------- Downloads ----------

/** The show as the site's own show.json and media.json, in one file. Has the press kit numbers in it: owners only. */
export const download = async (c: Ctx) => {
  const p = await loadSiteShow(c.env, Number(c.req.param('sid')));
  if (!p) return c.notFound();
  return new Response(JSON.stringify({ folder: p.s.folder, ...exportShow(p, c.env.ORG_NAME) }, null, 2), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${p.s.folder}.json"`, 'cache-control': 'no-store' },
  });
};

/** The two files the site would get if every show was posted as it is now: public.json and press-kit.json. */
export const postedFile = async (c: Ctx) => {
  const file = c.req.param('file');
  if (file !== 'public.json' && file !== 'press-kit.json') return c.notFound();
  const all = [...(await prepareAll(c.env)).values()].map((x) => x.now);
  return new Response(file === 'public.json' ? publicFile(all) : kitFile(all), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${file}"`, 'cache-control': 'no-store' },
  });
};
