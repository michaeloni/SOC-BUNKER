/** @jsxImportSource hono/jsx */
// Admin · People saves. The page itself is React: app/admin/people (data in lib/data/admin.ts).
import { Hono } from 'hono';
import type { AppEnv } from '../lib/types';
import { flash } from '../lib/page';
import { SEATS } from '../../lib/data/admin';
import { INVITABLE_ROLES, MIN_OWNERS, ROLE_INFO, isRole } from '../lib/roles';
import { activeOwnerCount, logStatement, personById } from '../lib/db';

const app = new Hono<AppEnv>();

app.post('/add', async (c) => {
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
    flash(c, 'err', `All ${SEATS} seats are in use. Turn someone off first.`);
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
  flash(c, 'ok', `${name || email} added as ${ROLE_INFO[role].label}. Send them the app’s address to sign in.`);
  return c.redirect('/admin/people');
});

app.post('/:id', async (c) => {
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
});

app.post('/:id/:state{on|off}', async (c) => {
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
      flash(c, 'err', `All ${SEATS} seats are in use. Turn someone off first.`);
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
  flash(
    c,
    'ok',
    turnOn
      ? `${person.name || person.email} can sign in again.`
      : `${person.name || person.email} is turned off. It takes effect on their next click.`,
  );
  return c.redirect('/admin/people');
});

export default app;
