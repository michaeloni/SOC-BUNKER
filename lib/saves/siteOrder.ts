// The order of a show's photos and clips, its cover, the photo behind the Shows list, and its main video.
// Owners only (the 'site' capability). Every change here can be undone.

import { flash, type Ctx } from '../actions';
import { makeMain } from '../converter';
import type { Media } from '../data/site';
import { sameOrder, type Patch } from '../data/siteHistory';
import { coverOf, getSiteShow, gridOf, nextFile, REEL, type SiteShow } from '../data/siteShows';
import { commit } from './siteHistory';
import { nameOf } from './siteDown';

/** The show, if it can be changed: not taken down, and not still being copied in. */
async function open(c: Ctx, id: number): Promise<{ s: SiteShow } | { no: Response }> {
  const s = await getSiteShow(c.env.DB, id);
  if (!s) return { no: c.notFound() };
  const why = s.down_at ? 'The show is taken down. Bring it back first.' : s.copying ? 'This show is still being copied in. Try again once that’s done.' : '';
  if (!why) return { s };
  flash(c, 'err', why);
  return { no: c.redirect(`/site/shows/${id}`, 303) };
}
const live = async (c: Ctx, s: SiteShow) => (await c.env.DB.prepare('SELECT * FROM site_media WHERE show_id = ? AND down_at IS NULL ORDER BY pos, id').bind(s.id).all<Media>()).results;
const list = (v: unknown) => [...new Set(String(v ?? '').split(',').map(Number))].filter((n) => Number.isSafeInteger(n) && n > 0);

/** The grid's new order. The cover and the main video keep their places in the full list. */
export const reorder = async (c: Ctx) => {
  const o = await open(c, Number(c.req.param('sid')));
  if ('no' in o) return o.no;
  const { s } = o;
  const f = await c.req.formData();
  const media = await live(c, s);
  const grid = gridOf({ s, media }).map((m) => m.id);
  const [was, wanted] = [list(f.get('was')), list(f.get('order'))];
  if (!sameOrder(was, grid)) {
    flash(c, 'err', 'Someone changed the order while you had it open, so yours wasn’t saved. This is their order.');
    return c.redirect(`/site/shows/${s.id}`, 303);
  }
  // Anything sent since the page was opened goes to the end; anything taken down since is left out.
  const next = [...wanted.filter((x) => grid.includes(x)), ...grid.filter((x) => !wanted.includes(x))];
  if (next.join() === grid.join()) {
    flash(c, 'ok', 'The order is the same.');
    return c.redirect(`/site/shows/${s.id}`, 303);
  }
  const before = media.map((m) => m.id);
  const after = before.map((id) => (grid.includes(id) ? next.shift()! : id));
  const cover = coverOf({ s, media });
  // No cover picked: it's the first photo. Keep that one first, so dragging others doesn't change the cover.
  if (cover && cover.id !== s.cover_id) after.unshift(...after.splice(after.indexOf(cover.id), 1));
  flash(c, 'ok', 'Order saved.', await commit(c, s, 'changed the order', { order: [before, after] }));
  return c.redirect(`/site/shows/${s.id}`, 303);
};

const percent = (v: unknown) => Math.min(100, Math.max(0, Math.round(Number(v ?? 50)) || 0));

export const setCover = async (c: Ctx) => {
  const o = await open(c, Number(c.req.param('sid')));
  if ('no' in o) return o.no;
  const { s } = o;
  const f = await c.req.formData();
  const media = await live(c, s);
  const m = media.find((x) => x.id === Number(f.get('photo')));
  if (!m || m.kind !== 'photo' || m.state !== 'ready') {
    flash(c, 'err', 'Pick a photo that’s in this show.');
    return c.redirect(`/site/shows/${s.id}/cover`, 303);
  }
  // Only one way matters: a wide photo is cut left and right, a tall one top and bottom.
  const at = percent(f.get('at'));
  const focus = at === 50 ? '' : f.get('way') === 'y' ? `50% ${at}%` : `${at}% 50%`;
  const show: Patch['show'] = {};
  if (m.id !== s.cover_id) show.cover_id = [s.cover_id, m.id];
  if (focus !== s.cover_focus) show.cover_focus = [s.cover_focus, focus];
  if (!Object.keys(show).length) flash(c, 'ok', 'No changes to save.');
  else flash(c, 'ok', 'Cover saved.', await commit(c, s, show.cover_id ? `made ${nameOf(m)} the cover` : 'moved what phones show of the cover', { show }));
  return c.redirect(`/site/shows/${s.id}`, 303);
};

const one = (c: Ctx) => c.env.DB.prepare('SELECT * FROM site_media WHERE id = ? AND down_at IS NULL').bind(Number(c.req.param('mid'))).first<Media>();

/** The photo behind the site's Shows list. Pressing it again takes it off; the site then uses the cover. */
export const background = async (c: Ctx) => {
  const m = await one(c);
  if (!m?.show_id || m.kind !== 'photo' || m.state !== 'ready') return c.notFound();
  const o = await open(c, m.show_id);
  if ('no' in o) return o.no;
  const { s } = o;
  const off = s.background_id === m.id;
  const back = await commit(c, s, off ? `took ${nameOf(m)} off the Shows list` : `put ${nameOf(m)} behind the Shows list`, { show: { background_id: [s.background_id, off ? null : m.id] } });
  flash(c, 'ok', off ? 'The Shows list uses the cover again.' : 'It’s behind the Shows list now.', back);
  return c.redirect(`/site/${m.id}`, 303);
};

/** Makes a clip the show's main video, or a main video a normal clip again. */
export const mainVideo = async (c: Ctx) => {
  const db = c.env.DB;
  const m = await one(c);
  if (!m?.show_id || m.kind !== 'clip' || m.state !== 'ready' || !m.file) return c.notFound();
  const o = await open(c, m.show_id);
  if ('no' in o) return o.no;
  const { s } = o;
  const clip = nextFile(s, 'clip');
  const count = db.prepare(`UPDATE site_shows SET ${clip.col} = ${clip.col} + 1 WHERE id = ?`).bind(s.id);
  const to = `/site/shows/${s.id}`;
  if (m.file === REEL) {
    flash(c, 'ok', `It’s a normal clip now. ${s.name} has no main video.`, await commit(c, s, 'made the main video a normal clip', { media: { [m.id]: { file: [REEL, clip.file] } } }, [count]));
    return c.redirect(to, 303);
  }
  // The one before it, even if it's taken down: only one clip can have the name.
  const old = await db.prepare('SELECT * FROM site_media WHERE show_id = ? AND file = ?').bind(s.id, REEL).first<Media>();
  const back = await commit(
    c,
    s,
    `made ${m.file} the main video`,
    { media: { ...(old ? { [old.id]: { file: [REEL, clip.file] } } : {}), [m.id]: { file: [m.file, REEL] } } },
    old ? [count] : [],
  );
  if (m.main_state !== 'ready') await makeMain(c.env, m);
  flash(c, 'ok', `It’s the main video now.${m.main_state === 'ready' ? '' : ' Its copies for the top of the page are being made.'}`, back);
  return c.redirect(to, 303);
};
