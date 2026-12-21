// Admin › Messages: add, change and delete the message templates used on contact pages. Owners only.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { FOR_KINDS } from '../data/messages';

const who = (c: Ctx) => c.get('user').email;
const back = (c: Ctx, id?: number | bigint) => c.redirect(`/admin/messages${id ? `#m-${id}` : ''}`, 303);

function read(f: FormData) {
  const name = String(f.get('name') ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const kind = String(f.get('for_kind') ?? 'any');
  return {
    name,
    for_kind: FOR_KINDS.some(([k]) => k === kind) ? kind : 'any',
    subject: String(f.get('subject') ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
    body: String(f.get('body') ?? '').replace(/\r\n/g, '\n').trim().slice(0, 6000),
  };
}

export const addMessage = async (c: Ctx) => {
  const m = read(await c.req.formData());
  if (!m.name) {
    flash(c, 'err', 'Give the message a name, like “Agent: first offer”.');
    return back(c);
  }
  const r = await c.env.DB.prepare(
    'INSERT INTO message_templates (name, for_kind, subject, body, sort, updated_by) VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM message_templates), ?)',
  )
    .bind(m.name, m.for_kind, m.subject, m.body, who(c))
    .run();
  await logStatement(c.env.DB, { actor: who(c), tool: 'admin', entity: 'message', entityId: r.meta.last_row_id, action: 'create', summary: `Added the message “${m.name}”` }).run();
  flash(c, 'ok', `Added “${m.name}”.`);
  return back(c, r.meta.last_row_id);
};

async function loadOne(c: Ctx) {
  const id = Number(c.req.param('mid'));
  return Number.isInteger(id)
    ? c.env.DB.prepare('SELECT id, name, for_kind, subject, body FROM message_templates WHERE id = ?').bind(id).first<{ id: number; name: string; for_kind: string; subject: string; body: string }>()
    : null;
}

export const saveMessage = async (c: Ctx) => {
  const old = await loadOne(c);
  if (!old) return c.notFound();
  const m = read(await c.req.formData());
  if (!m.name) {
    flash(c, 'err', 'The message needs a name.');
    return back(c, old.id);
  }
  const changed = (['name', 'for_kind', 'subject', 'body'] as const).filter((k) => old[k] !== m[k]);
  if (!changed.length) return back(c, old.id);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE message_templates SET name = ?, for_kind = ?, subject = ?, body = ?, updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?").bind(
      m.name,
      m.for_kind,
      m.subject,
      m.body,
      who(c),
      old.id,
    ),
    logStatement(c.env.DB, {
      actor: who(c),
      tool: 'admin',
      entity: 'message',
      entityId: old.id,
      action: 'update',
      summary: `Changed the message “${m.name}” (${changed.join(', ').replace('for_kind', 'who it’s for')})`,
      oldValue: JSON.stringify(old),
      newValue: JSON.stringify(m),
    }),
  ]);
  flash(c, 'ok', `Saved “${m.name}”.`);
  return back(c, old.id);
};

export const deleteMessage = async (c: Ctx) => {
  const old = await loadOne(c);
  if (!old) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM message_templates WHERE id = ?').bind(old.id),
    logStatement(c.env.DB, { actor: who(c), tool: 'admin', entity: 'message', entityId: old.id, action: 'delete', summary: `Deleted the message “${old.name}”`, oldValue: JSON.stringify(old) }),
  ]);
  flash(c, 'ok', `Deleted “${old.name}”. Its words are in the Change log if you need them back.`);
  return back(c);
};
