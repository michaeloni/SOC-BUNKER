// The site: receiving photos and clips, trying a conversion again, removing, and sending files back.
// Owners only (the 'site' capability).
//
// An upload: start → parts (any order, any of them again) → finish. public/js/site-upload.js does it from the phone.
// The pieces that arrived are remembered in site_parts, so picking the same file again carries on where it stopped.
// R2 throws away an unfinished upload after 7 days.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { forgetJob, sendToConverter } from '../converter';
import { getSiteShow, numberStatements } from '../data/siteShows';
import { placeStatements } from './siteShows';
import { COPIES, MAX_CLIP, MAX_PHOTO, PART, type Media } from '../data/site';

const TOOL = 'site';
const who = (c: Ctx) => c.get('user').email;
const row = (c: Ctx) => c.env.DB.prepare('SELECT * FROM site_media WHERE id = ?').bind(Number(c.req.param('mid'))).first<Media>();
const partsOf = (size: number) => Math.ceil(size / PART);

/** An answer for site-upload.js. `error` is shown to people as is; `gone` means start over. */
const say = (status: number, body: { error?: string; gone?: boolean; [k: string]: unknown }) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const NAMES: [RegExp, Media['kind']][] = [
  [/\.(jpe?g|heic|heif|png|webp|avif)$/i, 'photo'],
  [/\.(mov|mp4|m4v|webm)$/i, 'clip'],
];

export const start = async (c: Ctx) => {
  if (!c.env.SITE) return say(503, { error: 'Storage for the site isn’t switched on yet.' });
  const b = (await c.req.raw.json().catch(() => ({}))) as { name?: unknown; size?: unknown; print?: unknown; show?: unknown };
  const name = String(b.name ?? '').replace(/[^\p{L}\p{N}_ .()-]/gu, '').trim().slice(-120) || 'upload';
  const size = Number(b.size);
  const print = String(b.print ?? '');
  // Only a first look, to save sending something for nothing: the converter checks what the file really is.
  const kind = NAMES.find(([re]) => re.test(name))?.[1];
  if (!kind) {
    const raw = /\.(dng|cr[23]|nef|arw|raf)$/i.test(name);
    return say(415, { error: raw ? 'Camera RAW files don’t work here. Export it as a JPG first.' : 'Only photos (JPG, HEIC, PNG, WebP) and clips (MOV, MP4).' });
  }
  if (!Number.isSafeInteger(size) || size < 1 || !/^[0-9a-f]{64}$/.test(print)) return say(400, { error: 'This file couldn’t be read.' });
  if (size > (kind === 'photo' ? MAX_PHOTO : MAX_CLIP)) return say(413, { error: kind === 'photo' ? 'Photos can be up to 100 MB.' : 'Clips can be up to 4 GB. Trim it or export a smaller copy.' });

  const show = Number(b.show) ? await getSiteShow(c.env.DB, Number(b.show)) : null;
  if (b.show && !show) return say(404, { error: 'This show isn’t here anymore. Reload the page.' });

  const have = await c.env.DB.prepare("SELECT * FROM site_media WHERE print = ? AND size = ? AND state != 'failed' ORDER BY id DESC LIMIT 1").bind(print, size).first<Media>();
  // Sent before without a show: now it goes in this one.
  if (have && show && !have.show_id) {
    await c.env.DB.batch([...placeStatements(c.env.DB, have.id, show.id), ...(have.state === 'ready' ? numberStatements(c.env.DB, have.id) : [])]);
  }
  if (have && have.state !== 'uploading') return say(200, { id: have.id, already: true });
  if (have?.upload_id && Date.now() - Date.parse(have.added_at) < 6 * 86_400_000) {
    const parts = await c.env.DB.prepare('SELECT n FROM site_parts WHERE media_id = ?').bind(have.id).all<{ n: number }>();
    return say(200, { id: have.id, part: PART, have: parts.results.map((p) => p.n) });
  }
  if (have) await wipe(c, have); // too old to carry on

  const folder = `media/${crypto.randomUUID()}/`;
  const up = await c.env.SITE.createMultipartUpload(`${folder}original`);
  const made = await c.env.DB.prepare('INSERT INTO site_media (kind, name, size, print, folder, upload_id, added_by) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .bind(kind, name, size, print, folder, up.uploadId, who(c))
    .first<{ id: number }>();
  if (show) await c.env.DB.batch(placeStatements(c.env.DB, made!.id, show.id));
  return say(200, { id: made!.id, part: PART, have: [] });
};

export const part = async (c: Ctx) => {
  const m = await row(c);
  if (!m || !c.env.SITE) return say(404, { gone: true, error: 'This upload was removed.' });
  if (m.state !== 'uploading' || !m.upload_id) return say(200, {}); // already finished
  const n = Number(c.req.param('n'));
  const last = partsOf(m.size);
  const bytes = await c.req.raw.arrayBuffer();
  if (n < 1 || n > last || bytes.byteLength !== (n < last ? PART : m.size - PART * (last - 1))) return say(400, { error: 'A piece of this file didn’t arrive whole.' });
  let etag: string;
  try {
    ({ etag } = await c.env.SITE.resumeMultipartUpload(`${m.folder}original`, m.upload_id).uploadPart(n, bytes));
  } catch (e) {
    console.error(e);
    if (!/10024|NoSuchUpload|does not exist/i.test(String(e))) return say(502, { error: 'Storage didn’t answer.' });
    await wipe(c, m);
    return say(410, { gone: true, error: 'This upload got too old.' });
  }
  await c.env.DB.prepare('INSERT INTO site_parts (media_id, n, etag) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET etag = excluded.etag').bind(m.id, n, etag).run();
  return say(200, {});
};

export const finish = async (c: Ctx) => {
  const m = await row(c);
  if (!m || !c.env.SITE) return say(404, { gone: true, error: 'This upload was removed.' });
  if (m.state !== 'uploading' || !m.upload_id) return say(200, {}); // finished before; the answer got lost on the way
  const parts = await c.env.DB.prepare('SELECT n AS partNumber, etag FROM site_parts WHERE media_id = ? ORDER BY n').bind(m.id).all<R2UploadedPart>();
  if (parts.results.length !== partsOf(m.size)) return say(409, { error: 'Some pieces are missing.' });
  try {
    await c.env.SITE.resumeMultipartUpload(`${m.folder}original`, m.upload_id).complete(parts.results);
  } catch (e) {
    // Fine if an earlier try got this far and only the answer was lost.
    if ((await c.env.SITE.head(`${m.folder}original`))?.size !== m.size) {
      console.error(e);
      return say(502, { error: 'Storage didn’t answer.' });
    }
  }
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE site_media SET state = 'queued', upload_id = NULL WHERE id = ? AND state = 'uploading'").bind(m.id),
    c.env.DB.prepare('DELETE FROM site_parts WHERE media_id = ?').bind(m.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: m.kind, entityId: m.id, action: 'add', summary: `Sent for the site: ${m.name}` }),
  ]);
  // If the converter doesn't answer now, opening The site asks it again.
  await sendToConverter(c.env, m).catch((e) => console.error(e));
  return say(200, {});
};

export const retry = async (c: Ctx) => {
  const m = await row(c);
  if (!m) return c.notFound();
  if (m.state === 'failed') {
    await c.env.DB.prepare("UPDATE site_media SET state = 'queued', error = NULL WHERE id = ?").bind(m.id).run();
    await sendToConverter(c.env, m).catch((e) => console.error(e));
    flash(c, 'ok', 'Trying again.');
  }
  return c.redirect(`/site/${m.id}`, 303);
};

/** Removes the row and every file of it. */
async function wipe(c: Ctx, m: Media, extra: D1PreparedStatement[] = []) {
  await forgetJob(c.env, m.id).catch(() => {}); // before the files, so it doesn't save new ones
  if (c.env.SITE) {
    if (m.upload_id) await c.env.SITE.resumeMultipartUpload(`${m.folder}original`, m.upload_id).abort().catch(() => {});
    const files = await c.env.SITE.list({ prefix: m.folder });
    if (files.objects.length) await c.env.SITE.delete(files.objects.map((o) => o.key));
  }
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM site_parts WHERE media_id = ?').bind(m.id),
    c.env.DB.prepare('DELETE FROM site_media WHERE id = ?').bind(m.id),
    ...extra,
  ]);
}

export const remove = async (c: Ctx) => {
  const m = await row(c);
  if (!m) return c.notFound();
  await wipe(c, m, [logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: m.kind, entityId: m.id, action: 'delete', summary: `Removed from the site’s uploads: ${m.name}` })]);
  flash(c, 'ok', `${m.kind === 'photo' ? 'Photo' : 'Clip'} removed.`);
  return c.redirect(m.show_id ? `/site/shows/${m.show_id}` : '/site', 303);
};

/** Sends one file. iPhones only play a video that can be asked for in pieces ("Range"). */
export const serve = async (c: Ctx) => {
  const file = c.req.param('file');
  const type = file === 'original' ? 'application/octet-stream' : Object.hasOwn(COPIES, file) ? COPIES[file] : null;
  const m = type ? await row(c) : null;
  const info = m && c.env.SITE ? await c.env.SITE.head(m.folder + file) : null;
  if (!type || !m || !info) return c.notFound();
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  };
  if (file === 'original') headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(m.name)}`;

  const asked = /^bytes=(\d*)-(\d*)$/.exec(c.req.header('range') ?? '');
  let from = 0;
  let to = info.size - 1;
  if (asked && (asked[1] || asked[2])) {
    if (asked[1]) {
      from = Number(asked[1]);
      if (asked[2]) to = Math.min(to, Number(asked[2]));
    } else from = Math.max(0, info.size - Number(asked[2]));
    if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    headers['Content-Range'] = `bytes ${from}-${to}/${info.size}`;
  }
  const obj = await c.env.SITE!.get(m.folder + file, { range: { offset: from, length: to - from + 1 } });
  if (!obj) return c.notFound();
  headers['Content-Length'] = String(to - from + 1);
  return new Response(obj.body, { status: headers['Content-Range'] ? 206 : 200, headers });
};
