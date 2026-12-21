// Promo kit saves and QR codes (the pages are in app/promo). One kit per Deal Desk event: tracked links and QR codes, flyer specs and checks,
// caption drafts, a dated timeline, the street team and the budget split. Owners and crew can use it.

import qrcode from 'qrcode-generator';
import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { freeSlug, linkBase, loadPromo, slugOwner } from '../data/promo';
import { allLinks, defaultSlug, eventLink, tagify, type Promo, type PromoLink } from '../promo/content';

const TOOL = 'promo';
const who = (c: Ctx) => c.get('user').email;
const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);

const load = (c: Ctx) => loadPromo(c.env.DB, Number(c.req.param('id')));

// ---------- Saves ----------

const back = (id: number, tab: string) => `/promo/${id}${tab && tab !== 'show' ? `?tab=${tab}` : ''}`;
const num = (v: string | File | null, d: number) => {
  const n = Number(String(v ?? '').replace(/[$,%\s]/g, ''));
  return Number.isFinite(n) ? n : d;
};

export const save = async (c: Ctx) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const { e, p } = data;
  const f = await c.req.formData();
  const tab = str(f, 'tab', 20);
  const next = { ...p };
  if (tab === 'budget') {
    next.budget = Math.max(0, num(f.get('budget'), p.budget));
    next.social_pct = Math.min(100, Math.max(0, num(f.get('social_pct'), p.social_pct)));
    next.print_pct = Math.min(100, Math.max(0, num(f.get('print_pct'), p.print_pct)));
  } else {
    const slug = str(f, 'slug', 40).toLowerCase();
    if (slug && !/^[a-z0-9-]{2,40}$/.test(slug)) {
      flash(c, 'err', 'The link name can only use lowercase letters, numbers and dashes.', { field: 'slug' });
      return c.redirect(back(e.id, tab), 303);
    }
    next.slug = slug || (await freeSlug(c.env.DB, defaultSlug(e.date), e.date, e.id));
    const owner = await slugOwner(c.env.DB, next.slug, e.id);
    if (owner) {
      flash(c, 'err', `${next.slug} is already the link name for ${owner.name}. Pick another, like ${next.slug}-${e.date.slice(2, 4) || '2'}.`, { field: 'slug' });
      return c.redirect(back(e.id, tab), 303);
    }
    const t = str(f, 'ticket_url', 500);
    next.ticket_url = /^https?:\/\//i.test(t) ? t : '';
    next.partners = `${str(f, 'partners', 500)},${str(f, 'partners_new', 200)}`
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s, i, all) => all.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
      .join(', ');
    next.announced = f.get('announced') ? 1 : 0;
  }
  const changed = (['slug', 'ticket_url', 'partners', 'announced', 'budget', 'social_pct', 'print_pct'] as (keyof Promo)[]).filter((k) => String(next[k]) !== String(p[k]));
  if (changed.length) {
    await c.env.DB.batch([
      c.env.DB
        .prepare(
          `UPDATE promo SET slug = ?, ticket_url = ?, partners = ?, announced = ?, budget = ?, social_pct = ?, print_pct = ?,
           updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE event_id = ?`,
        )
        .bind(next.slug, next.ticket_url, next.partners, next.announced, next.budget, next.social_pct, next.print_pct, who(c), e.id),
      logStatement(c.env.DB, {
        actor: who(c),
        tool: TOOL,
        entity: 'promo',
        entityId: e.id,
        action: changed.includes('announced') ? (next.announced ? 'announce' : 'unannounce') : 'update',
        summary: `${e.name}: ${changed.join(', ')}`,
        eventId: String(e.id),
      }),
    ]);
    flash(c, 'ok', changed.includes('announced') && next.announced ? 'Saved. The show is Announced.' : 'Saved.');
  } else flash(c, 'ok', 'No changes to save.');
  return c.redirect(back(e.id, tab), 303);
};

export const check = async (c: Ctx) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const f = await c.req.formData();
  const key = str(f, 'key', 40);
  const tab = str(f, 'tab', 20);
  if (!/^(flyer|step|kit):[a-z0-9-]+$/.test(key)) return c.redirect(back(data.e.id, tab), 303);
  const had = await c.env.DB.prepare('SELECT 1 FROM promo_checks WHERE event_id = ? AND key = ?').bind(data.e.id, key).first();
  if (had) await c.env.DB.prepare('DELETE FROM promo_checks WHERE event_id = ? AND key = ?').bind(data.e.id, key).run();
  else await c.env.DB.prepare('INSERT INTO promo_checks (event_id, key, done_by) VALUES (?, ?, ?)').bind(data.e.id, key, who(c)).run();
  return c.redirect(back(data.e.id, tab), 303);
};

export const links = async (c: Ctx) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const f = await c.req.formData();
  const kind = str(f, 'kind', 10) === 'street' ? 'street' : 'channel';
  const label = str(f, 'label', 60);
  const tab = kind === 'street' ? 'street' : 'links';
  if (!label) return c.redirect(back(data.e.id, tab), 303);
  const tag = (kind === 'street' ? 'street-' : '') + (tagify(str(f, 'tag', 40)) || tagify(label));
  if (!tag || tag === 'street-') {
    flash(c, 'err', 'Use a name with letters or numbers.', { field: 'label' });
    return c.redirect(back(data.e.id, tab), 303);
  }
  const taken = allLinks(data.p, (await c.env.DB.prepare('SELECT id, tag, label, kind, detail FROM promo_links WHERE event_id = ?').bind(data.e.id).all<PromoLink>()).results).some((l) => l.tag === tag);
  if (taken) {
    flash(c, 'err', `There’s already a link tagged ${tag}.`, { field: 'label' });
    return c.redirect(back(data.e.id, tab), 303);
  }
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO promo_links (event_id, tag, label, kind, detail, created_by) VALUES (?, ?, ?, ?, ?, ?)').bind(data.e.id, tag, label, kind, str(f, 'detail', 120), who(c)),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo_link', action: 'create', summary: `${data.e.name}: added ${label} (${tag})`, eventId: String(data.e.id) }),
  ]);
  flash(c, 'ok', `Added ${label}.`);
  return c.redirect(back(data.e.id, tab), 303);
};

export const linksRemove = async (c: Ctx) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const l = await c.env.DB.prepare('SELECT * FROM promo_links WHERE id = ? AND event_id = ?').bind(Number(c.req.param('lid')), data.e.id).first<PromoLink>();
  if (!l) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM promo_links WHERE id = ?').bind(l.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo_link', entityId: l.id, action: 'delete', summary: `${data.e.name}: removed ${l.label} (${l.tag})`, eventId: String(data.e.id) }),
  ]);
  flash(c, 'ok', `Removed ${l.label}. Anyone already using that link still reaches the event page.`, {
    undo: { action: `/promo/${data.e.id}/links`, fields: { kind: l.kind, label: l.label, tag: l.tag.replace(/^street-/, ''), detail: l.detail ?? '' } },
  });
  return c.redirect(back(data.e.id, l.kind === 'street' ? 'street' : 'links'), 303);
};

// ---------- QR codes ----------

export const qr = async (c: Ctx) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const tag = decodeURIComponent(c.req.param('tag')).replace(/\.svg$/, '');
  const slug = data.p.slug || defaultSlug(data.e.date);
  if (!slug || !/^[\w-]{1,48}$/.test(tag)) return c.notFound();
  const url = eventLink(await linkBase(c.env.DB), slug, tag);
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const m = 4; // quiet zone, in modules
  let path = '';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) path += `M${col + m} ${r + m}h1v1h-1z`;
  const size = n + m * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="1024" height="1024" shape-rendering="crispEdges"><title>${url}</title><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  const headers: Record<string, string> = { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'private, max-age=300' };
  if (c.req.query('dl')) headers['content-disposition'] = `attachment; filename="soc-${slug}-${tag}-qr.svg"`;
  return new Response(svg, { headers });
};


/** Which promo plan this show's timeline follows. Ticks stay: a step in both plans keeps its tick. */
export const setPlan = async (c: Ctx) => {
  const data = await load(c);
  if (!data) return c.notFound();
  const id = Number((await c.req.formData()).get('plan_id'));
  const plan = Number.isInteger(id) ? await c.env.DB.prepare('SELECT id, name FROM promo_plans WHERE id = ?').bind(id).first<{ id: number; name: string }>() : null;
  if (!plan) return c.redirect(back(data.e.id, 'timeline'), 303);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE promo SET plan_id = ? WHERE event_id = ?').bind(plan.id, data.e.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo', entityId: data.e.id, action: 'update', summary: `Promo plan set to “${plan.name}”`, eventId: String(data.e.id) }),
  ]);
  flash(c, 'ok', `The timeline now follows “${plan.name}”.`);
  return c.redirect(back(data.e.id, 'timeline'), 303);
};
