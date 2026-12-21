// Promo plans (/promo/plans): add, change, delete and pick the default. Crew and owners can use it.
// What a step may hold is in lib/promo/plans.ts (cleanSteps).

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { cleanSteps, loadPlans } from '../promo/plans';
import { TIMELINE } from '../promo/content';

const TOOL = 'promo';
const who = (c: Ctx) => c.get('user').email;
const back = (c: Ctx, id?: number | bigint) => c.redirect(`/promo/plans${id ? `#plan-${id}` : ''}`, 303);
const cleanName = (v: FormDataEntryValue | null) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
const taken = (db: D1Database, name: string, notId = 0) =>
  db.prepare('SELECT id FROM promo_plans WHERE name = ? COLLATE NOCASE AND id != ?').bind(name, notId).first();

/** The step rows of the plan form, in the order they're shown. */
function readSteps(f: FormData) {
  const all = (k: string) => f.getAll(`steps.${k}`).map(String);
  const titles = all('title');
  const keys = all('key');
  const days = all('days');
  const when = all('when');
  const text = all('text');
  return cleanSteps(
    titles.map((title, i) => {
      const n = Math.abs(Math.round(Number(days[i]) || 0));
      const offset = when[i] === 'day' ? 0 : when[i] === 'after' ? n : -n;
      return { key: keys[i], title, offset, text: text[i] };
    }),
  );
}

async function loadOne(c: Ctx) {
  const id = Number(c.req.param('pid'));
  return Number.isInteger(id)
    ? c.env.DB.prepare('SELECT id, name, steps_json, is_default FROM promo_plans WHERE id = ?').bind(id).first<{ id: number; name: string; steps_json: string; is_default: number }>()
    : null;
}

/** A new plan, starting as a copy of another one (or of the standard timeline). */
export const addPlan = async (c: Ctx) => {
  const f = await c.req.formData();
  const name = cleanName(f.get('name'));
  if (!name) {
    flash(c, 'err', 'Give the plan a name, like “Club night, 3 weeks”.');
    return back(c);
  }
  if (await taken(c.env.DB, name)) {
    flash(c, 'err', `There’s already a plan called “${name}”.`);
    return back(c);
  }
  const from = (await loadPlans(c.env.DB)).find((p) => p.id === Number(f.get('copy_from')));
  const steps = from ? from.steps : TIMELINE;
  const r = await c.env.DB.prepare('INSERT INTO promo_plans (name, steps_json, is_default, updated_by) VALUES (?, ?, 0, ?)').bind(name, JSON.stringify(steps), who(c)).run();
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo-plan', entityId: r.meta.last_row_id, action: 'create', summary: `Added the promo plan “${name}”${from ? ` (a copy of “${from.name}”)` : ''}` }).run();
  flash(c, 'ok', `Added “${name}”. Change its steps below and press Save plan.`);
  return back(c, r.meta.last_row_id);
};

export const savePlan = async (c: Ctx) => {
  const old = await loadOne(c);
  if (!old) return c.notFound();
  const f = await c.req.formData();
  const name = cleanName(f.get('name')) || old.name;
  if (await taken(c.env.DB, name, old.id)) {
    flash(c, 'err', `There’s already a plan called “${name}”.`);
    return back(c, old.id);
  }
  const steps = readSteps(f);
  if (!steps.length) {
    flash(c, 'err', 'A plan needs at least one step with a name.');
    return back(c, old.id);
  }
  const json = JSON.stringify(steps);
  if (name === old.name && json === old.steps_json) return back(c, old.id);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE promo_plans SET name = ?, steps_json = ?, updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?").bind(name, json, who(c), old.id),
    logStatement(c.env.DB, {
      actor: who(c),
      tool: TOOL,
      entity: 'promo-plan',
      entityId: old.id,
      action: 'update',
      summary: `Changed the promo plan “${name}” (${steps.length} steps)`,
      oldValue: old.steps_json,
      newValue: json,
    }),
  ]);
  flash(c, 'ok', `Saved “${name}”. Every show on this plan shows the new steps; ticks on steps you kept stay.`);
  return back(c, old.id);
};

export const makeDefault = async (c: Ctx) => {
  const p = await loadOne(c);
  if (!p) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE promo_plans SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END').bind(p.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo-plan', entityId: p.id, action: 'update', summary: `“${p.name}” is now the default promo plan` }),
  ]);
  flash(c, 'ok', `“${p.name}” is the default now. Shows that never picked a plan follow it.`);
  return back(c, p.id);
};

/** Shows on a deleted plan go back to the default. The default itself can't be deleted. */
export const deletePlan = async (c: Ctx) => {
  const p = await loadOne(c);
  if (!p) return c.notFound();
  if (p.is_default) {
    flash(c, 'err', 'Make another plan the default before deleting this one.');
    return back(c, p.id);
  }
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE promo SET plan_id = NULL WHERE plan_id = ?').bind(p.id),
    c.env.DB.prepare('DELETE FROM promo_plans WHERE id = ?').bind(p.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'promo-plan', entityId: p.id, action: 'delete', summary: `Deleted the promo plan “${p.name}”`, oldValue: p.steps_json }),
  ]);
  flash(c, 'ok', `Deleted “${p.name}”. Shows that used it follow the default plan now.`);
  return back(c);
};
