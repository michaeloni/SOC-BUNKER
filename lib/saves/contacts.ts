// Contacts: the saves (add, save, log a touch, follow-up done, archive), the CSV export and the
// starter list. The pages are in app/contacts (data in lib/data/contacts.ts); the route files there call these. It only records conversations. It never sends anything to anyone.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { fmtDate } from '../format';
import { addDays, todayCentral } from '../radar/flags';
import { CHANNELS, CHANNEL_LABEL, getContact as findContact, readContact, str, validDate, type Channel, type Contact, type Kind, type Rel } from '../data/contacts';

const TOOL = 'contacts';
const who = (c: Ctx) => c.get('user').email;
const getContact = (c: Ctx) => findContact(c.env.DB, Number(c.req.param('id')));

export async function create(c: Ctx) {
  const x = readContact(await c.req.formData());
  if (!x.name) {
    flash(c, 'err', 'A contact needs a name.');
    return c.redirect('/contacts/new', 303);
  }
  const r = await c.env.DB
    .prepare(
      `INSERT INTO contacts (name, kind, org, role, email, phone, instagram, city, covers, address, capacity, usual_terms, relationship, owner, notes, unconfirmed, follow_up, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(x.name, x.kind, x.org, x.role, x.email, x.phone, x.instagram, x.city, x.covers, x.address, x.capacity, x.usual_terms, x.relationship, x.owner, x.notes, x.unconfirmed, x.follow_up, who(c))
    .run();
  const id = r.meta.last_row_id;
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: id, action: 'create', summary: `Added ${x.name}${x.org ? `, ${x.org}` : ''}` }).run();
  flash(c, 'ok', `Added ${x.name}.`);
  return c.redirect(`/contacts/${id}`, 303);
}
/** "Add to Contacts" from inside a deal: saves a venue or an agent without leaving the page.
 *  Answers with JSON. If someone with that name is already in Contacts, it says so and adds nothing. */
export async function quickAdd(c: Ctx) {
  const f = await c.req.formData();
  const x = readContact(f);
  const json = (o: unknown, status = 200) => c.body(JSON.stringify(o), status, { 'content-type': 'application/json; charset=utf-8' });
  if (!x.name) return json({ ok: false, error: 'It needs a name.' }, 400);
  if (!['venue', 'agent', 'manager'].includes(x.kind)) return json({ ok: false, error: 'Only venues and agents can be added from a deal.' }, 400);
  const dupe = await c.env.DB.prepare('SELECT id, name FROM contacts WHERE archived = 0 AND LOWER(name) = LOWER(?) LIMIT 1').bind(x.name).first<{ id: number; name: string }>();
  if (dupe) return json({ ok: true, id: dupe.id, name: dupe.name, existed: true });
  const r = await c.env.DB
    .prepare(
      `INSERT INTO contacts (name, kind, org, role, email, phone, instagram, city, covers, address, capacity, usual_terms, relationship, owner, notes, unconfirmed, follow_up, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(x.name, x.kind, x.org, x.role, x.email, x.phone, x.instagram, x.city, x.covers, x.address, x.capacity, x.usual_terms, x.relationship, x.owner, x.notes, x.unconfirmed, x.follow_up, who(c))
    .run();
  const id = r.meta.last_row_id;
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: id, action: 'create', summary: `Added ${x.name} from a deal` }).run();
  return json({ ok: true, id, name: x.name, existed: false });
}

export const save = async (c: Ctx) => {
  const prev = await getContact(c);
  if (!prev) return c.notFound();
  const x = readContact(await c.req.formData());
  if (!x.name) {
    flash(c, 'err', 'A contact needs a name.');
    return c.redirect(`/contacts/${prev.id}`, 303);
  }
  const changed = (Object.keys(x) as (keyof typeof x)[]).filter((k) => String(x[k] ?? '') !== String(prev[k] ?? ''));
  if (!changed.length) {
    flash(c, 'ok', 'No changes to save.');
    return c.redirect(`/contacts/${prev.id}`, 303);
  }
  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `UPDATE contacts SET name = ?, kind = ?, org = ?, role = ?, email = ?, phone = ?, instagram = ?, city = ?, covers = ?,
         address = ?, capacity = ?, usual_terms = ?, relationship = ?, owner = ?, notes = ?, unconfirmed = ?, follow_up = ? WHERE id = ?`,
      )
      .bind(x.name, x.kind, x.org, x.role, x.email, x.phone, x.instagram, x.city, x.covers, x.address, x.capacity, x.usual_terms, x.relationship, x.owner, x.notes, x.unconfirmed, x.follow_up, prev.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: prev.id, action: 'update', summary: `${x.name}: ${changed.join(', ')}` }),
  ]);
  flash(c, 'ok', 'Saved.');
  return c.redirect(`/contacts/${prev.id}`, 303);
};

export const touch = async (c: Ctx) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  const f = await c.req.formData();
  const today = todayCentral();
  let day = str(f, 'day', 10);
  if (!validDate(day) || day > today) day = today;
  const ch = str(f, 'channel', 20);
  const channel = ((CHANNELS as readonly string[]).includes(ch) ? ch : 'other') as Channel;
  const note = str(f, 'note', 500);
  const ev = Number(f.get('event_id')) || null;
  const next = str(f, 'next', 10);
  const fu = next === 'none' ? null : ['3', '7', '14'].includes(next) ? addDays(today, Number(next)) : x.follow_up;
  const last = !x.last_touch || day > x.last_touch ? day : x.last_touch;
  const rel = x.relationship === 'new' ? 'talking' : x.relationship;
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO contact_touches (contact_id, day, channel, note, event_id, by_email) VALUES (?, ?, ?, ?, ?, ?)').bind(x.id, day, channel, note, ev, who(c)),
    c.env.DB.prepare('UPDATE contacts SET last_touch = ?, follow_up = ?, relationship = ? WHERE id = ?').bind(last, fu, rel, x.id),
    logStatement(c.env.DB, {
      actor: who(c),
      tool: TOOL,
      entity: 'contact',
      entityId: x.id,
      action: 'touch',
      summary: `${x.name}: ${CHANNEL_LABEL[channel]}${note ? `, ${note.slice(0, 120)}` : ''}`,
      eventId: ev ? String(ev) : null,
    }),
  ]);
  flash(c, 'ok', fu && fu !== x.follow_up ? `Logged. Follow up ${fmtDate(fu)}.` : 'Logged.');
  return c.redirect(`/contacts/${x.id}`, 303);
};

export const followupDone = async (c: Ctx) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  await c.env.DB.prepare('UPDATE contacts SET follow_up = NULL WHERE id = ?').bind(x.id).run();
  flash(c, 'ok', 'Follow-up cleared. Log a touch if you talked.');
  return c.redirect(`/contacts/${x.id}`, 303);
};

export const archive = async (c: Ctx) => {
  const x = await getContact(c);
  if (!x) return c.notFound();
  const to = x.archived ? 0 : 1;
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE contacts SET archived = ? WHERE id = ?').bind(to, x.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', entityId: x.id, action: to ? 'disable' : 'enable', summary: `${to ? 'Archived' : 'Brought back'} ${x.name}` }),
  ]);
  flash(c, 'ok', to ? `${x.name} is archived.` : `${x.name} is back.`, to ? { undo: { action: `/contacts/${x.id}/archive` } } : {});
  return c.redirect(to ? '/contacts/people' : `/contacts/${x.id}`, 303);
};

// ---------- Export ----------

const csvCell = (v: unknown) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheets running it as a formula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const exportCsv = async (c: Ctx) => {
  const rows = (await c.env.DB.prepare('SELECT * FROM contacts ORDER BY archived, name COLLATE NOCASE').all<Contact>()).results;
  const cols: (keyof Contact)[] = ['name', 'kind', 'org', 'role', 'email', 'phone', 'instagram', 'city', 'covers', 'relationship', 'owner', 'last_touch', 'follow_up', 'unconfirmed', 'archived', 'notes'];
  const body = [cols.join(','), ...rows.map((r) => cols.map((k) => csvCell(r[k])).join(','))].join('\r\n');
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'contact', action: 'export', summary: `Exported ${rows.length} contacts as CSV` }).run();
  return new Response('\uFEFF' + body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="soc-contacts-${todayCentral()}.csv"`,
      'cache-control': 'no-store',
    },
  });
};

// ---------- Starter list (from the project notes, Dec 2026) ----------

export const starter = async (c: Ctx) => {
  const db = c.env.DB;
  const have = await db.prepare('SELECT COUNT(*) AS n FROM contacts').first<{ n: number }>();
  if ((have?.n ?? 0) > 0) {
    flash(c, 'err', 'The starter list only loads into an empty contacts list.');
    return c.redirect('/contacts', 303);
  }
  const today = todayCentral();
  type S = [string, Kind, string, string, string, Rel, string, string, number, string | null];
  // name, kind, org, role, covers, relationship, owner, notes, unconfirmed, follow-up
  const starter: S[] = [
    ['Greg Horbal', 'agent', 'THE.TEAM', 'VP Agent', 'Lucy Bedroque', 'talking', 'Joshua', 'Lucy Dec 19 fell through. Next: thank-you, ask why, ask who covers 2hollis and Conceal.', 0, today],
    ['Rebecca Besada', 'agent', 'THE.TEAM', 'Agent team', '', 'talking', '', 'Sent the offer sheet template; we returned it by Dec 15.', 0, null],
    ['Hayden', 'agent', 'THE.TEAM', '', '', 'talking', '', 'On the Lucy thread; role unknown.', 1, null],
    ['Mike Malak', 'agent', 'THE.TEAM', 'Agent', '2hollis', 'new', '', 'Past 2hollis agent; current coverage unconfirmed.', 1, null],
    ['Geoff Meall', 'agent', 'THE.TEAM', 'Agent', '2hollis', 'new', '', 'Past 2hollis agent; current coverage unconfirmed.', 1, null],
    ['Sam Hunt', 'agent', 'THE.TEAM', 'Agent', '2hollis', 'new', '', 'Past 2hollis agent; current coverage unconfirmed.', 1, null],
    ['Neil Jacobson', 'manager', '', 'Manager', '2hollis', 'new', '', 'Reference only. Money goes through the agent, per the playbook.', 1, null],
    ['Cheer Up Charlies', 'venue', 'Cheer Up Charlies', 'Venue', '', 'worked', '', '$0 fee, venue keeps bar, 500 cap (we cap 450). 18+ in writing still open.', 0, null],
    ['Hotel Vegas', 'venue', 'Hotel Vegas', 'Venue', '', 'new', '', 'Feb 27 afterparty idea; not contacted.', 0, null],
    ['Moonline', 'venue', 'Moonline', 'Venue', '', 'new', '', 'Feb 27 afterparty idea; not contacted.', 0, null],
    ['United Heritage Hall', 'venue', 'United Heritage Hall', 'Main-show venue', '', 'new', '', 'Reference for tour dates (AEG, sells on AXS).', 0, null],
    ['Mohawk', 'venue', 'Mohawk', 'Main-show venue', '', 'new', '', 'Reference for tour dates.', 0, null],
    ['Resound Presents', 'promoter', 'Resound Presents', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['AEG Presents', 'promoter', 'AEG Presents', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['Live Nation Texas', 'promoter', 'Live Nation', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['C3 Presents', 'promoter', 'C3 Presents', 'Promoter', '', 'new', '', 'Reference; radius clauses come from them.', 0, null],
    ['Onebeepresents', 'collective', 'Onebeepresents', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['MoonBaby', 'collective', 'MoonBaby', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['EthernetVomit', 'collective', 'EthernetVomit', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['SuperHellaRad', 'collective', 'SuperHellaRad', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['TrueStatus', 'collective', 'TrueStatus', 'Collective', '', 'new', '', 'Promo partner.', 0, null],
    ['Yowen', 'artist', '', 'DJ', '', 'worked', '', 'On the Dec 19 lineup.', 0, null],
    ['Yomme', 'artist', '', 'DJ', '', 'new', '', '', 0, null],
    ['Will', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
    ['Justus', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
    ['Mason', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
    ['Austin', 'crew', 'SONSOFCRISIS street team', 'Street team', '', 'worked', '', 'Street team friend.', 0, null],
  ];
  const stmts = starter.map(([name, kind, org, role, covers, rel, owner, notes, unc, fu]) =>
    db
      .prepare('INSERT INTO contacts (name, kind, org, role, covers, relationship, owner, notes, unconfirmed, follow_up, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(name, kind, org, role, covers, rel, owner, notes, unc, fu, who(c)),
  );
  stmts.push(logStatement(db, { actor: who(c), tool: TOOL, entity: 'contact', action: 'create', summary: `Loaded the starter list (${starter.length} contacts)` }));
  await db.batch(stmts);
  flash(c, 'ok', `Loaded ${starter.length} contacts. Check the ones marked Unconfirmed.`);
  return c.redirect('/contacts', 303);
};
