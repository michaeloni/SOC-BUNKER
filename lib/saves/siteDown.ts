// Taking a photo, a clip or a whole show down, bringing it back, and deleting it for good: by hand, or 30 days after
// it was taken down. Owners only (the 'site' capability).

import { flash, type Ctx } from '../actions';
import { forgetJob } from '../converter';
import { logStatement } from '../db';
import type { Bindings } from '../types';
import { DOWN_DAYS, type Media } from '../data/site';
import { getSiteShow, REEL, type SiteShow } from '../data/siteShows';
import { commit, remember } from './siteHistory';

const who = (c: Ctx) => c.get('user').email;
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const row = (c: Ctx) => c.env.DB.prepare('SELECT * FROM site_media WHERE id = ?').bind(Number(c.req.param('mid'))).first<Media>();
const show = (c: Ctx) => getSiteShow(c.env.DB, Number(c.req.param('sid')));
/** "the main video", "photos/05.jpg", or the name it was sent with. */
export const nameOf = (m: Pick<Media, 'file' | 'name'>) => (m.file === REEL ? 'the main video' : (m.file ?? m.name));
/** From the list of things taken down, stay on that list. */
const backTo = async (c: Ctx, otherwise: string) => ((await c.req.formData()).get('back') === 'down' ? '/site/down' : otherwise);

/** Removes a photo or clip and every file of it, for good. */
export async function wipe(env: Bindings, m: Media, extra: D1PreparedStatement[] = []) {
  await forgetJob(env, m.id).catch(() => {}); // before the files, so it doesn't save new ones
  if (env.SITE) {
    if (m.upload_id) await env.SITE.resumeMultipartUpload(`${m.folder}original`, m.upload_id).abort().catch(() => {});
    const files = await env.SITE.list({ prefix: m.folder });
    if (files.objects.length) await env.SITE.delete(files.objects.map((o) => o.key));
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM site_parts WHERE media_id = ?').bind(m.id),
    env.DB.prepare('DELETE FROM site_media WHERE id = ?').bind(m.id),
    ...extra,
  ]);
}

/** Removes a show with everything in it, for good. Stopped halfway, the show is still there and it can be done again. */
async function wipeShow(env: Bindings, s: SiteShow, actor: string) {
  const all = (await env.DB.prepare('SELECT * FROM site_media WHERE show_id = ?').bind(s.id).all<Media>()).results;
  while (all.length) await Promise.all(all.splice(0, 6).map((m) => wipe(env, m)));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM site_shows WHERE id = ?').bind(s.id),
    logStatement(env.DB, { actor, tool: 'site', entity: 'show', entityId: s.id, action: 'delete', summary: `Deleted ${s.name} for good, with its photos and clips` }),
  ]);
}

const goneStatements = (env: Bindings, actor: string, m: Media, s: SiteShow | null) =>
  s
    ? remember(env.DB, actor, s, `deleted ${nameOf(m)} for good`, null, 'delete')
    : [logStatement(env.DB, { actor, tool: 'site', entity: m.kind, entityId: m.id, action: 'delete', summary: `Removed from the site’s uploads: ${m.name}` })];

/** Deletes what was taken down more than 30 days ago, a few at a time. Runs when someone opens The site, and nightly. */
export async function clearOld(env: Bindings) {
  const before = new Date(Date.now() - DOWN_DAYS * 86_400_000).toISOString().replace(/\.\d+Z$/, 'Z');
  const [media, shows] = await Promise.all([
    env.DB.prepare('SELECT * FROM site_media WHERE down_at < ? ORDER BY down_at LIMIT 20').bind(before).all<Media>(),
    env.DB.prepare('SELECT * FROM site_shows WHERE down_at < ? ORDER BY down_at LIMIT 1').bind(before).all<SiteShow>(),
  ]);
  for (const m of media.results) await wipe(env, m, goneStatements(env, 'system', m, await getSiteShow(env.DB, m.show_id!)));
  for (const s of shows.results) await wipeShow(env, s, 'system');
}

// ---------- One photo or clip ----------

export const down = async (c: Ctx) => {
  const m = await row(c);
  const s = m?.show_id ? await getSiteShow(c.env.DB, m.show_id) : null;
  if (!m || !s) return c.notFound();
  const to = `/site/shows/${s.id}`;
  if (m.down_at || s.down_at) return c.redirect(to, 303);
  if (m.state !== 'ready') {
    flash(c, 'err', 'It isn’t ready yet, so there’s nothing to take down. You can remove it.');
    return c.redirect(`/site/${m.id}`, 303);
  }
  const back = await commit(c, s, `took down ${nameOf(m)}`, { media: { [m.id]: { down_at: [null, now()], down_by: [null, who(c)] } } });
  flash(c, 'ok', `${m.kind === 'photo' ? 'Photo' : 'Clip'} taken down. It’s kept for ${DOWN_DAYS} days.`, back);
  return c.redirect(to, 303);
};

export const up = async (c: Ctx) => {
  const m = await row(c);
  const s = m?.show_id ? await getSiteShow(c.env.DB, m.show_id) : null;
  if (!m || !s) return c.notFound();
  const to = await backTo(c, `/site/${m.id}`);
  if (m.down_at) {
    await commit(c, s, `brought back ${nameOf(m)}`, { media: { [m.id]: { down_at: [m.down_at, null], down_by: [m.down_by, null] } } });
    flash(c, 'ok', `It’s back in ${s.name}.`);
  }
  return c.redirect(to, 303);
};

/** For good. Something that's in a show has to be taken down first, so a slip never costs a photo. */
export const remove = async (c: Ctx) => {
  const m = await row(c);
  if (!m) return c.notFound();
  const s = m.show_id ? await getSiteShow(c.env.DB, m.show_id) : null;
  if (s && m.state === 'ready' && !m.down_at) {
    flash(c, 'err', 'Take it down first. Then you can delete it for good.');
    return c.redirect(`/site/${m.id}`, 303);
  }
  if (s?.copying) {
    flash(c, 'err', 'This show is still being copied in. Try again once that’s done.');
    return c.redirect(`/site/${m.id}`, 303);
  }
  const to = await backTo(c, s ? `/site/shows/${s.id}` : '/site');
  await wipe(c.env, m, goneStatements(c.env, who(c), m, s));
  flash(c, 'ok', `${m.kind === 'photo' ? 'Photo' : 'Clip'} deleted.`);
  return c.redirect(to, 303);
};

// ---------- A whole show ----------

export const showDown = async (c: Ctx) => {
  const s = await show(c);
  if (!s) return c.notFound();
  if (s.copying) {
    flash(c, 'err', 'This show is still being copied in. Try again once that’s done.');
    return c.redirect(`/site/shows/${s.id}`, 303);
  }
  if (!s.down_at) {
    const back = await commit(c, s, 'took the show down', { show: { down_at: [null, now()], down_by: [null, who(c)] } });
    flash(c, 'ok', `${s.name} is taken down. It’s kept for ${DOWN_DAYS} days.`, back);
  }
  return c.redirect('/site', 303);
};

export const showUp = async (c: Ctx) => {
  const s = await show(c);
  if (!s) return c.notFound();
  if (s.down_at) {
    await commit(c, s, 'brought the show back', { show: { down_at: [s.down_at, null], down_by: [s.down_by, null] } });
    flash(c, 'ok', `${s.name} is back.`);
  }
  return c.redirect(`/site/shows/${s.id}`, 303);
};

export const showErase = async (c: Ctx) => {
  const s = await show(c);
  if (!s) return c.notFound();
  if (!s.down_at) {
    flash(c, 'err', 'Take the show down first. Then you can delete it for good.');
    return c.redirect(`/site/shows/${s.id}`, 303);
  }
  await wipeShow(c.env, s, who(c));
  flash(c, 'ok', `${s.name} is deleted for good.`);
  return c.redirect('/site/down', 303);
};
