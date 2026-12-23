// Admin · People saves. The page itself is React: app/admin/people (data in lib/data/admin.ts).
import { flash, type Ctx } from '../actions';
import { SEATS } from '../data/admin';
import { INVITABLE_ROLES, MIN_OWNERS, ROLE_INFO, isRole } from '../roles';
import { activeOwnerCount, logStatement, personById } from '../db';
import { syncAccess, type SyncResult } from '../accessSync';

/** Active owners' emails: never taken off the Cloudflare list, whatever happens. */
const ownerEmails = async (db: D1Database) =>
  (await db.prepare("SELECT email FROM people WHERE role = 'owner' AND active = 1").all<{ email: string }>()).results.map((r) => r.email);

/** The sentence added to the flash about the Cloudflare sign-in list. */
const signInNote = (r: SyncResult, on: boolean) =>
  r.ok
    ? on
      ? ' They’re on the sign-in list: send them the app’s address.'
      : ' Their email is off the sign-in list.'
    : ` The sign-in list wasn’t changed (${r.why}): ${on ? 'add' : 'remove'} their email in Cloudflare by hand.`;


export const add = async (c: Ctx) => {
  const me = c.get('user');
  const f = await c.req.formData();
  const email = String(f.get('email') ?? '').trim().toLowerCase();
  const name = String(f.get('name') ?? '').trim().slice(0, 120);
  const role = String(f.get('role') ?? '');

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    flash(c, 'err', 'That doesn’t look like an email address.');
    return c.redirect('/admin/people');
  }
  if (!isRole(role) || !INVITABLE_ROLES.includes(role)) {
    flash(c, 'err', 'Pick a role.');
    return c.redirect('/admin/people');
  }
  const db = c.env.DB;
  const exists = await db.prepare('SELECT id FROM people WHERE email = ?').bind(email).first();
  if (exists) {
    flash(c, 'err', `${email} is already on the list.`);
    return c.redirect('/admin/people');
  }
  const active = await db.prepare('SELECT COUNT(*) AS n FROM people WHERE active = 1').first<{ n: number }>();
  if ((active?.n ?? 0) >= SEATS) {
    flash(c, 'err', `All ${SEATS} logins are in use. Turn someone off first.`);
    return c.redirect('/admin/people');
  }

  await db.batch([
    db.prepare('INSERT INTO people (email, name, role, invited_by) VALUES (?, ?, ?, ?)').bind(email, name, role, me.email),
    logStatement(db, {
      actor: me.email,
      tool: 'admin',
      entity: 'person',
      entityId: email,
      action: 'create',
      summary: `Added ${name || email} as ${ROLE_INFO[role].label}`,
      newValue: role,
    }),
  ]);
  const r = await syncAccess(c.env, { add: email });
  if (r.ok && r.changed) await logStatement(db, { actor: me.email, tool: 'admin', entity: 'person', entityId: email, action: 'signin-list', summary: `Added ${email} to the Cloudflare sign-in list` }).run();
  flash(c, 'ok', `${name || email} added as ${ROLE_INFO[role].label}.${signInNote(r, true)}`);
  return c.redirect('/admin/people');
};

export const update = async (c: Ctx) => {
  const me = c.get('user');
  const db = c.env.DB;
  const person = await personById(db, Number(c.req.param('id')));
  if (!person) return c.notFound();

  const f = await c.req.formData();
  const name = String(f.get('name') ?? '').trim().slice(0, 120);
  const role = String(f.get('role') ?? person.role);
  if (!isRole(role) || (role !== person.role && !INVITABLE_ROLES.includes(role))) {
    flash(c, 'err', 'Pick a role.');
    return c.redirect('/admin/people');
  }

  if (person.role === 'owner' && role !== 'owner' && person.active) {
    const owners = await activeOwnerCount(db);
    if (owners - 1 < Math.min(MIN_OWNERS, owners)) {
      flash(c, 'err', `There must always be at least ${MIN_OWNERS} owners. Make someone else an owner first.`);
      return c.redirect('/admin/people');
    }
  }

  const stmts = [db.prepare('UPDATE people SET name = ?, role = ? WHERE id = ?').bind(name, role, person.id)];
  if (role !== person.role) {
    stmts.push(
      logStatement(db, {
        actor: me.email,
        tool: 'admin',
        entity: 'person',
        entityId: person.email,
        action: 'update',
        summary: `Changed ${person.name || person.email} from ${ROLE_INFO[person.role].label} to ${ROLE_INFO[role].label}`,
        oldValue: person.role,
        newValue: role,
      }),
    );
  }
  if (name !== person.name) {
    stmts.push(
      logStatement(db, {
        actor: me.email,
        tool: 'admin',
        entity: 'person',
        entityId: person.email,
        action: 'update',
        summary: `Renamed ${person.email}`,
        oldValue: person.name,
        newValue: name,
      }),
    );
  }
  await db.batch(stmts);
  flash(c, 'ok', 'Saved.');
  return c.redirect('/admin/people');
};

export const state = async (c: Ctx) => {
  if (!['on', 'off'].includes(c.req.param('state'))) return c.notFound();
  const me = c.get('user');
  const db = c.env.DB;
  const person = await personById(db, Number(c.req.param('id')));
  if (!person) return c.notFound();
  const turnOn = c.req.param('state') === 'on';

  if (person.id === me.id) {
    flash(c, 'err', 'You can’t turn yourself off.');
    return c.redirect('/admin/people');
  }
  if (!turnOn && person.role === 'owner' && person.active) {
    const owners = await activeOwnerCount(db);
    if (owners - 1 < Math.min(MIN_OWNERS, owners)) {
      flash(c, 'err', `There must always be at least ${MIN_OWNERS} owners. Make someone else an owner first.`);
      return c.redirect('/admin/people');
    }
  }
  if (turnOn) {
    const active = await db.prepare('SELECT COUNT(*) AS n FROM people WHERE active = 1').first<{ n: number }>();
    if ((active?.n ?? 0) >= SEATS) {
      flash(c, 'err', `All ${SEATS} logins are in use. Turn someone off first.`);
      return c.redirect('/admin/people');
    }
  }

  await db.batch([
    db.prepare('UPDATE people SET active = ? WHERE id = ?').bind(turnOn ? 1 : 0, person.id),
    logStatement(db, {
      actor: me.email,
      tool: 'admin',
      entity: 'person',
      entityId: person.email,
      action: turnOn ? 'enable' : 'disable',
      summary: `${turnOn ? 'Turned on' : 'Turned off'} ${person.name || person.email}`,
    }),
  ]);
  const r = await syncAccess(c.env, turnOn ? { add: person.email } : { remove: person.email, keep: await ownerEmails(db) });
  if (r.ok && r.changed)
    await logStatement(db, { actor: me.email, tool: 'admin', entity: 'person', entityId: person.email, action: 'signin-list', summary: `${turnOn ? 'Added' : 'Removed'} ${person.email} ${turnOn ? 'to' : 'from'} the Cloudflare sign-in list` }).run();
  flash(
    c,
    'ok',
    (turnOn
      ? `${person.name || person.email} can sign in again.`
      : `${person.name || person.email} is turned off. It takes effect on their next click.`) + signInNote(r, turnOn),
  );
  return c.redirect('/admin/people');
};

