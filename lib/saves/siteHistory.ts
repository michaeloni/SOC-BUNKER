// Saving a change to a show on The site so that it can be undone, and undoing it. Owners only (the 'site' capability).

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { loadNow, reverse, type Patch } from '../data/siteHistory';
import type { SiteShow } from '../data/siteShows';

/** The only columns a patch may touch: their names go into the SQL. */
const SHOW = new Set([
  'name', 'date', 'address', 'type', 'venue', 'city', 'own_show', 'host_id', 'lineup', 'lineup_more', 'note', 'tickets_url', 'attendance', 'attendance_est', 'capacity', 'tickets_sold',
  'press_kit', 'event_id', 'cover_id', 'cover_focus', 'background_id', 'down_at', 'down_by',
]);
const MEDIA = new Set(['file', 'down_at', 'down_by']);
const columns = (cols: object, allowed: Set<string>) => {
  const keys = Object.keys(cols);
  const odd = keys.find((k) => !allowed.has(k));
  if (odd) throw new Error(`not a column a change may touch: ${odd}`);
  return { sql: keys.map((k) => `${k} = ?`).join(', '), values: Object.values(cols).map((v) => v[1]) };
};

/** Writes the "after" side of a change. */
function apply(db: D1Database, showId: number, p: Patch): D1PreparedStatement[] {
  const out: D1PreparedStatement[] = [];
  const media = Object.entries(p.media ?? {});
  // Two clips can trade names, and a name can only be used once: let go of the old ones first.
  for (const [id, cols] of media) if (cols.file) out.push(db.prepare('UPDATE site_media SET file = NULL WHERE id = ? AND show_id = ?').bind(Number(id), showId));
  for (const [id, cols] of media) {
    const c = columns(cols, MEDIA);
    out.push(db.prepare(`UPDATE site_media SET ${c.sql} WHERE id = ? AND show_id = ?`).bind(...c.values, Number(id), showId));
  }
  if (p.show && Object.keys(p.show).length) {
    const c = columns(p.show, SHOW);
    out.push(db.prepare(`UPDATE site_shows SET ${c.sql} WHERE id = ?`).bind(...c.values, showId));
  }
  if (p.credits) {
    const pairs = Object.entries(p.credits).flatMap(([id, [, after]]) => after.map((c) => [Number(id), c]));
    out.push(db.prepare('DELETE FROM site_credits WHERE media_id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(Object.keys(p.credits).map(Number))));
    if (pairs.length) {
      out.push(db.prepare("INSERT INTO site_credits (media_id, contact_id) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?)").bind(JSON.stringify(pairs)));
    }
  }
  if (p.order) {
    out.push(
      db
        .prepare('UPDATE site_media SET pos = (SELECT j.key + 1 FROM json_each(?1) j WHERE j.value = site_media.id) WHERE show_id = ?2 AND id IN (SELECT value FROM json_each(?1))')
        .bind(JSON.stringify(p.order[1]), showId),
    );
  }
  return out;
}

type Show = Pick<SiteShow, 'id' | 'name'>;

/** The two lines that remember a change: one in BUNKER's change log, one in the show's history under the same id. */
export function remember(db: D1Database, actor: string, s: Show, what: string, patch: Patch | null, action = 'update'): D1PreparedStatement[] {
  return [
    logStatement(db, { actor, tool: 'site', entity: 'show', entityId: s.id, action, summary: `${s.name}: ${what}` }),
    db.prepare('INSERT INTO site_history (id, show_id, what, patch) VALUES (last_insert_rowid(), ?, ?, ?) RETURNING id').bind(s.id, what, patch && JSON.stringify(patch)),
  ];
}

/** Makes a change and remembers it. `more` runs in the same go. Answers with what flash() needs for its Undo button. */
export async function commit(c: Ctx, s: Show, what: string, patch: Patch, more: D1PreparedStatement[] = [], action = 'update') {
  const db = c.env.DB;
  const done = await db.batch<{ id: number }>([...apply(db, s.id, patch), ...more, ...remember(db, c.get('user').email, s, what, patch, action)]);
  return { undo: { action: `/site/shows/${s.id}/undo`, fields: { change: String(done.at(-1)!.results[0].id) } } };
}

const WHY = {
  changed: 'It was changed again after this. Undo the newer change first.',
  gone: 'That photo or clip was deleted for good or moved, so this can’t be undone.',
  down: 'The show is taken down. Bring it back first.',
};

export const undo = async (c: Ctx) => {
  const db = c.env.DB;
  const sid = Number(c.req.param('sid'));
  const f = await c.req.formData();
  const row = await db.prepare('SELECT id, what, patch, undone_at FROM site_history WHERE id = ? AND show_id = ?').bind(Number(f.get('change')) || 0, sid).first<{ id: number; what: string; patch: string | null; undone_at: string | null }>();
  const now = row && (await loadNow(db, sid));
  if (!row || !now) return c.notFound();
  const to = f.get('back') === 'history' ? `/site/shows/${sid}/history` : `/site/shows/${sid}`;
  const say = (kind: 'ok' | 'err', text: string, extra = {}) => {
    flash(c, kind, text, extra);
    return c.redirect(to, 303);
  };
  if (!row.patch) return say('err', 'This can’t be undone.');
  if (row.undone_at) return say('ok', 'It’s already undone.');
  const back = reverse(JSON.parse(row.patch), now);
  if ('why' in back) return say('err', WHY[back.why]);
  // Undoing an undo does the first thing again.
  const again = /^Undid: /.test(row.what);
  const what = `${again ? 'Did again' : 'Undid'}: ${row.what.replace(/^(Undid|Did again): /, '')}`;
  try {
    const done = await commit(c, now.s, what, back.patch, [db.prepare("UPDATE site_history SET undone_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?").bind(row.id)]);
    return say('ok', again ? 'Done again.' : 'Undone.', done);
  } catch (e) {
    // A link or name something else has taken since, or a contact that's gone.
    if (!/UNIQUE|FOREIGN KEY/i.test(String(e))) throw e;
    return say('err', 'Something it needs has changed since, so it can’t be undone.');
  }
};
