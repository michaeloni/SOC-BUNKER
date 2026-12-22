// Partners and backers on a show: add, turn editing on or off, remove. Owners only (routes use act('admin')).
// Step 1 of partner and backer logins: this only records who is on which show. Nobody here can sign in yet.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { backerLines } from '../data/showAccess';
import { splitWords } from '../partnerSplit';

const TOOL = 'shows';
const who = (c: Ctx) => c.get('user').email;
const back = (id: number) => `/shows/${id}#access`;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Row = { id: number; event_id: number; email: string; name: string; part: 'partner' | 'backer'; can_edit: number; backer_line: string; split_kind: '' | 'pct' | 'flat'; split_value: number };
const event = (db: D1Database, id: number) =>
  db.prepare('SELECT id, name, backers_json FROM events WHERE id = ?').bind(id).first<{ id: number; name: string; backers_json: string }>();
const row = (db: D1Database, id: number, eventId: number) =>
  db.prepare('SELECT * FROM show_access WHERE id = ? AND event_id = ?').bind(id, eventId).first<Row>();
const label = (r: { name: string; email: string }) => r.name || r.email;

export const addAccess = async (c: Ctx) => {
  const db = c.env.DB;
  const ev = await event(db, Number(c.req.param('id')));
  if (!ev) return c.notFound();
  const f = await c.req.formData();
  const email = String(f.get('email') ?? '').trim().toLowerCase();
  const name = String(f.get('name') ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const part = String(f.get('part') ?? '');
  const line = String(f.get('backer_line') ?? '').trim();

  if (!EMAIL.test(email)) {
    flash(c, 'err', 'That doesn’t look like an email address.');
    return c.redirect(back(ev.id), 303);
  }
  if (part !== 'partner' && part !== 'backer') {
    flash(c, 'err', 'Pick partner or backer.');
    return c.redirect(back(ev.id), 303);
  }
  if (part === 'backer' && !backerLines(ev.backers_json).includes(line)) {
    flash(c, 'err', 'Pick which backer line on the deal is theirs. Add them on the deal’s SOC Fund and backers tab first.');
    return c.redirect(back(ev.id), 303);
  }
  const staff = await db.prepare("SELECT role FROM people WHERE email = ? AND role IN ('owner', 'crew')").bind(email).first<{ role: string }>();
  if (staff) {
    flash(c, 'err', `${email} is already ${staff.role === 'owner' ? 'an owner' : 'crew'}, so they see every show.`);
    return c.redirect(back(ev.id), 303);
  }
  const dup = await db.prepare('SELECT id FROM show_access WHERE event_id = ? AND email = ?').bind(ev.id, email).first();
  if (dup) {
    flash(c, 'err', `${email} is already on this show.`);
    return c.redirect(back(ev.id), 303);
  }
  const r = await db
    .prepare('INSERT INTO show_access (event_id, email, name, part, backer_line, added_by) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(ev.id, email, name, part, part === 'backer' ? line : '', who(c))
    .run();
  await logStatement(db, {
    actor: who(c),
    tool: TOOL,
    entity: 'show-access',
    entityId: r.meta.last_row_id,
    action: 'create',
    summary: `Added ${name || email} to “${ev.name}” as ${part === 'backer' ? `a backer (${line})` : 'a partner'}`,
    newValue: email,
    eventId: String(ev.id),
  }).run();
  flash(c, 'ok', `${name || email} is on this show. They can’t sign in yet; partner and backer logins come later.`);
  return c.redirect(back(ev.id), 303);
};

export const setEdit = async (c: Ctx) => {
  const db = c.env.DB;
  const ev = await event(db, Number(c.req.param('id')));
  if (!ev) return c.notFound();
  const r = await row(db, Number(c.req.param('aid')), ev.id);
  if (!r) return c.notFound();
  if (r.part !== 'partner') {
    flash(c, 'err', 'Only partners can be given editing.');
    return c.redirect(back(ev.id), 303);
  }
  const on = (await c.req.formData()).get('can_edit') === '1' ? 1 : 0;
  if (on !== r.can_edit) {
    await db.batch([
      db.prepare('UPDATE show_access SET can_edit = ? WHERE id = ?').bind(on, r.id),
      logStatement(db, {
        actor: who(c),
        tool: TOOL,
        entity: 'show-access',
        entityId: r.id,
        action: 'update',
        summary: `${on ? 'Turned on' : 'Turned off'} promo kit editing for ${label(r)} on “${ev.name}”`,
        oldValue: String(r.can_edit),
        newValue: String(on),
        eventId: String(ev.id),
      }),
    ]);
  }
  flash(c, 'ok', on ? `${label(r)} can edit this show’s promo kit once partner logins are on.` : `${label(r)} can view only.`);
  return c.redirect(back(ev.id), 303);
};

/** A partner's split: a % of the profit after backers, or a set payout (Michael, 2026-12-22). */
export const setSplit = async (c: Ctx) => {
  const db = c.env.DB;
  const ev = await event(db, Number(c.req.param('id')));
  if (!ev) return c.notFound();
  const r = await row(db, Number(c.req.param('aid')), ev.id);
  if (!r) return c.notFound();
  if (r.part !== 'partner') {
    flash(c, 'err', 'Only partners have a split. A backer’s terms are on the deal.');
    return c.redirect(back(ev.id), 303);
  }
  const f = await c.req.formData();
  const kind = String(f.get('split_kind') ?? '');
  const value = Number(String(f.get('split_value') ?? '').replace(/[$,%\s]/g, '') || 0);
  if (!['', 'pct', 'flat'].includes(kind) || !Number.isFinite(value) || value < 0 || (kind === 'pct' && value > 100) || (kind && value === 0)) {
    flash(c, 'err', kind === 'pct' ? 'Give a % between 1 and 100.' : kind === 'flat' ? 'Give the payout in dollars, like 800.' : 'Pick a kind of split.');
    return c.redirect(back(ev.id), 303);
  }
  const next = { split_kind: kind as Row['split_kind'], split_value: kind ? Math.round(value * 100) / 100 : 0 };
  if (next.split_kind !== r.split_kind || next.split_value !== r.split_value) {
    await db.batch([
      db.prepare('UPDATE show_access SET split_kind = ?, split_value = ? WHERE id = ?').bind(next.split_kind, next.split_value, r.id),
      logStatement(db, {
        actor: who(c),
        tool: TOOL,
        entity: 'show-access',
        entityId: r.id,
        action: 'update',
        summary: `Set ${label(r)}’s split on “${ev.name}”: ${splitWords(next)}`,
        oldValue: splitWords(r),
        newValue: splitWords(next),
        eventId: String(ev.id),
      }),
    ]);
  }
  flash(c, 'ok', `${label(r)}’s split: ${splitWords(next)}.`);
  return c.redirect(back(ev.id), 303);
};

export const removeAccess = async (c: Ctx) => {
  const db = c.env.DB;
  const ev = await event(db, Number(c.req.param('id')));
  if (!ev) return c.notFound();
  const r = await row(db, Number(c.req.param('aid')), ev.id);
  if (!r) return c.notFound();
  await db.batch([
    db.prepare('DELETE FROM show_access WHERE id = ?').bind(r.id),
    logStatement(db, {
      actor: who(c),
      tool: TOOL,
      entity: 'show-access',
      entityId: r.id,
      action: 'delete',
      summary: `Took ${label(r)} off “${ev.name}”`,
      oldValue: JSON.stringify(r),
      eventId: String(ev.id),
    }),
  ]);
  flash(c, 'ok', `${label(r)} is off this show.`);
  return c.redirect(back(ev.id), 303);
};
