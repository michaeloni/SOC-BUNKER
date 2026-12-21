// Deal templates: save a deal's shape as a template, rename one, delete one. Starting a new event from a
// template is in newEvent (lib/saves/deals.ts). What a template keeps is decided in lib/deals/templates.ts.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { getDeal } from '../deals/store';
import { toTemplate } from '../deals/templates';

const TOOL = 'deal-desk';
const who = (c: Ctx) => c.get('user').email;
const cleanName = (v: FormDataEntryValue | null) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
const taken = (db: D1Database, name: string, notId = 0) =>
  db.prepare('SELECT id FROM deal_templates WHERE name = ? COLLATE NOCASE AND id != ?').bind(name, notId).first<{ id: number }>();

/** From a deal page: keeps its tickets, costs, fees, venue and kind of artist deal, never names or money owed. */
export const saveTemplate = async (c: Ctx) => {
  const d = await getDeal(c.env.DB, Number(c.req.param('id')));
  if (!d) return c.notFound();
  const name = cleanName((await c.req.formData()).get('template_name'));
  const back = `/deals/${d.id}`;
  if (!name) {
    flash(c, 'err', 'Give the template a name, like “Afterparty, 450 cap”.');
    return c.redirect(back, 303);
  }
  if (await taken(c.env.DB, name)) {
    flash(c, 'err', `There’s already a template called “${name}”. Pick another name, or delete the old one on the Deal Desk page first.`);
    return c.redirect(back, 303);
  }
  const r = await c.env.DB.prepare('INSERT INTO deal_templates (name, body_json, created_by) VALUES (?, ?, ?)').bind(name, JSON.stringify(toTemplate(d)), who(c)).run();
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'template', entityId: r.meta.last_row_id, action: 'create', summary: `Saved “${d.name}” as the template “${name}”`, eventId: String(d.id) }).run();
  flash(c, 'ok', `Saved as the template “${name}”. It’s in the New event list now.`);
  return c.redirect(back, 303);
};

async function loadOne(c: Ctx) {
  const id = Number(c.req.param('tid'));
  return Number.isInteger(id) ? c.env.DB.prepare('SELECT id, name FROM deal_templates WHERE id = ?').bind(id).first<{ id: number; name: string }>() : null;
}

export const renameTemplate = async (c: Ctx) => {
  const t = await loadOne(c);
  if (!t) return c.notFound();
  const name = cleanName((await c.req.formData()).get('name'));
  if (!name || name === t.name) return c.redirect('/deals#templates', 303);
  if (await taken(c.env.DB, name, t.id)) {
    flash(c, 'err', `There’s already a template called “${name}”.`);
    return c.redirect('/deals#templates', 303);
  }
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE deal_templates SET name = ? WHERE id = ?').bind(name, t.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'template', entityId: t.id, action: 'update', summary: `Renamed the template “${t.name}” to “${name}”`, oldValue: t.name, newValue: name }),
  ]);
  flash(c, 'ok', `Renamed to “${name}”.`);
  return c.redirect('/deals#templates', 303);
};

/** Events already started from it keep their numbers: they never point back at the template. */
export const deleteTemplate = async (c: Ctx) => {
  const t = await loadOne(c);
  if (!t) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM deal_templates WHERE id = ?').bind(t.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'template', entityId: t.id, action: 'delete', summary: `Deleted the template “${t.name}”` }),
  ]);
  flash(c, 'ok', `Deleted the template “${t.name}”. Events started from it are unchanged.`);
  return c.redirect('/deals#templates', 303);
};
