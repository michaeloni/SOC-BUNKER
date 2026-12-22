// Flyer uploads for a show's promo kit: add, make the cover, remove, and send a picture back.
// Files go to R2 (env.FILES), rows to show_files. Only PNG, JPG and WebP, checked by their first bytes, up to 10 MB.
// Owners and crew always; a partner only with promo editing on for that show (act's 'promo-edit').

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { MAX_BYTES, MAX_FLYERS, type ShowFile } from '../data/files';

const TOOL = 'promo';
const who = (c: Ctx) => c.get('user').email;
const back = (id: number) => `/promo/${id}?tab=flyers`;

/** What the file really is, from its first bytes; never from its name or what the browser says. */
function sniff(b: Uint8Array): ShowFile['type'] | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  const t = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
  if (b.length > 12 && t(0, 4) === 'RIFF' && t(8, 4) === 'WEBP') return 'image/webp';
  return null;
}

async function event(c: Ctx) {
  const id = Number(c.req.param('id'));
  return c.env.DB.prepare('SELECT id, name FROM events WHERE id = ?').bind(id).first<{ id: number; name: string }>();
}

export const upload = async (c: Ctx) => {
  const e = await event(c);
  if (!e) return c.notFound();
  if (!c.env.FILES) {
    flash(c, 'err', 'Picture storage isn’t switched on yet.');
    return c.redirect(back(e.id), 303);
  }
  const f = await c.req.formData();
  const files = f.getAll('file').filter((x): x is File => typeof x !== 'string' && x.size > 0);
  if (files.length === 0) {
    flash(c, 'err', 'Pick a picture to upload.');
    return c.redirect(back(e.id), 303);
  }
  const have = await c.env.DB.prepare("SELECT COUNT(*) AS n, MAX(is_cover) AS cover FROM show_files WHERE event_id = ? AND kind = 'flyer'")
    .bind(e.id)
    .first<{ n: number; cover: number | null }>();
  if ((have?.n ?? 0) + files.length > MAX_FLYERS) {
    flash(c, 'err', `A show can have up to ${MAX_FLYERS} flyers. Remove one first.`);
    return c.redirect(back(e.id), 303);
  }
  let cover = !have?.cover;
  for (const file of files) {
    if (file.size > MAX_BYTES) {
      flash(c, 'err', `${file.name} is over 10 MB. Export a smaller copy and try again.`);
      return c.redirect(back(e.id), 303);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniff(bytes);
    if (!type) {
      flash(c, 'err', `${file.name} isn’t a PNG, JPG or WebP picture.`);
      return c.redirect(back(e.id), 303);
    }
    const key = `flyers/${e.id}/${crypto.randomUUID()}`;
    await c.env.FILES.put(key, bytes, { httpMetadata: { contentType: type } });
    const name = file.name.replace(/[^\w .()-]/g, '').slice(0, 120) || 'flyer';
    try {
      await c.env.DB.batch([
        c.env.DB.prepare('INSERT INTO show_files (event_id, kind, r2_key, name, type, size, is_cover, added_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(
          e.id, 'flyer', key, name, type, bytes.length, cover ? 1 : 0, who(c),
        ),
        logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'flyer', action: 'add', summary: `Flyer added to ${e.name}: ${name}`, eventId: String(e.id) }),
      ]);
    } catch (err) {
      await c.env.FILES.delete(key); // no row, no file
      throw err;
    }
    cover = false;
  }
  flash(c, 'ok', files.length === 1 ? 'Flyer added.' : `${files.length} flyers added.`);
  return c.redirect(back(e.id), 303);
};

async function one(c: Ctx) {
  return c.env.DB.prepare("SELECT f.*, e.name AS event_name FROM show_files f JOIN events e ON e.id = f.event_id WHERE f.id = ? AND f.event_id = ? AND f.kind = 'flyer'")
    .bind(Number(c.req.param('fid')), Number(c.req.param('id')))
    .first<ShowFile & { r2_key: string; event_name: string }>();
}

export const makeCover = async (c: Ctx) => {
  const x = await one(c);
  if (!x) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE show_files SET is_cover = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE event_id = ? AND kind = 'flyer'").bind(x.id, x.event_id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'flyer', entityId: x.id, action: 'edit', summary: `Cover flyer for ${x.event_name}: ${x.name}`, eventId: String(x.event_id) }),
  ]);
  flash(c, 'ok', 'That’s the cover now.');
  return c.redirect(back(x.event_id), 303);
};

export const remove = async (c: Ctx) => {
  const x = await one(c);
  if (!x) return c.notFound();
  const stmts = [
    c.env.DB.prepare('DELETE FROM show_files WHERE id = ?').bind(x.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'flyer', entityId: x.id, action: 'delete', summary: `Flyer removed from ${x.event_name}: ${x.name}`, eventId: String(x.event_id) }),
  ];
  // The next flyer becomes the cover, so a show with flyers always has one.
  if (x.is_cover)
    stmts.push(
      c.env.DB.prepare("UPDATE show_files SET is_cover = 1 WHERE id = (SELECT id FROM show_files WHERE event_id = ? AND kind = 'flyer' AND id != ? ORDER BY id LIMIT 1)").bind(x.event_id, x.id),
    );
  await c.env.DB.batch(stmts);
  await c.env.FILES?.delete(x.r2_key);
  flash(c, 'ok', 'Flyer removed.');
  return c.redirect(back(x.event_id), 303);
};

/** Sends one picture. Never cached by shared caches; the browser keeps it for a day. */
export const serve = async (c: Ctx) => {
  const x = await one(c);
  if (!x || !c.env.FILES) return c.notFound();
  const obj = await c.env.FILES.get(x.r2_key);
  if (!obj) return c.notFound();
  return new Response(obj.body, {
    headers: {
      'Content-Type': x.type,
      'Content-Length': String(obj.size),
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `inline; filename="${x.name.replace(/"/g, '')}"`,
    },
  });
};
