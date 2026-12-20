/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import type { AppEnv, Person } from '../lib/types';
import { render, flash, takeFlash } from '../lib/page';
import { AdminTabs, Card, FlashBanner, When } from '../views/parts';
import { initials } from '../views/layout';
import { INVITABLE_ROLES, MIN_OWNERS, ROLE_INFO, isRole } from '../lib/roles';
import { activeOwnerCount, logStatement, personById } from '../lib/db';

// Cloudflare Access's free plan allows 50 people across every role.
const SEATS = 50;

const app = new Hono<AppEnv>();

const help = {
  title: 'People',
  guide: '/help/admin/people',
  body: (
    <>
      <p>Everyone who can sign in to the app, with their role.</p>
      <ul>
        <li>
          <b>Add someone</b> with their email and a role. Then send them the app’s address. They sign in with Google or a
          one-time code emailed to them; nobody gets a password.
        </li>
        <li>
          <b>Turn someone off</b> to stop them getting in. Their past changes stay in the log, and you can turn them back on.
        </li>
        <li>
          There are always at least {MIN_OWNERS} owners. The app won’t let you remove or downgrade the last ones.
        </li>
        <li>Seats: Cloudflare’s free login wall allows {SEATS} people in total. Turning someone off frees their seat.</li>
      </ul>
    </>
  ),
};

app.get('/', async (c) => {
  const db = c.env.DB;
  const people = (await db.prepare('SELECT * FROM people ORDER BY active DESC, role, name, email').all<Person>()).results;
  const active = people.filter((p) => p.active).length;
  const me = c.get('user');
  const host = c.env.APP_HOST;

  return render(
    c,
    { title: 'Admin', nav: 'admin', help },
    <>
      <AdminTabs active="people" />
      <FlashBanner flash={takeFlash(c)} />
      <div class="bento">
        <Card title="Seats used" class="span-4">
          <div class="big num">
            {active}
            <small> of {SEATS}</small>
          </div>
          <div class="track" aria-hidden="true">
            <b style={`width:${Math.min(100, (active / SEATS) * 100)}%`}></b>
          </div>
          <div class="sub">Cloudflare’s free login wall covers {SEATS} people across every role.</div>
        </Card>

        <Card title="Add someone" class="span-8">
          <form method="post" action="/admin/people/add" class="form">
            <label class="f">
              Email
              <input class="in" type="email" name="email" required autocomplete="off" placeholder="name@example.com" />
            </label>
            <label class="f">
              Name
              <input class="in" name="name" autocomplete="off" placeholder="First and last name" />
            </label>
            <label class="f">
              Role
              <select class="in" name="role">
                {INVITABLE_ROLES.map((r) => (
                  <option value={r} selected={r === 'crew'}>
                    {ROLE_INFO[r].label}
                  </option>
                ))}
              </select>
            </label>
            <div class="form-end">
              <button class="btn pri" type="submit">
                Add person
              </button>
            </div>
          </form>
          <p class="hint">
            Then send them <code>https://{host}</code>. Partner, street team and backer roles switch on in a later update.
          </p>
        </Card>
      </div>

      <h2 class="section-title serif">Everyone</h2>
      <div class="people">
        {people.map((p) => (
          <article class={`card person${p.active ? '' : ' off'}`}>
            <div class="person-head">
              <span class="av">{initials(p)}</span>
              <div class="person-id">
                <b>{p.name || p.email}</b>
                <small>{p.email}</small>
              </div>
              {p.active ? (
                <span class={`pill ${p.role === 'owner' ? 'p-ok' : 'p-info'}`}>{ROLE_INFO[p.role].label}</span>
              ) : (
                <span class="pill p-out">Off</span>
              )}
            </div>
            <dl class="facts">
              <div>
                <dt>Last signed in</dt>
                <dd>
                  <When iso={p.last_seen_at} />
                </dd>
              </div>
              <div>
                <dt>Added by</dt>
                <dd>{p.invited_by ?? '—'}</dd>
              </div>
            </dl>
            <details class="person-edit">
              <summary class="btn ghost">Edit</summary>
              <form method="post" action={`/admin/people/${p.id}`} class="form">
                <label class="f">
                  Name
                  <input class="in" name="name" value={p.name} />
                </label>
                <label class="f">
                  Role
                  <select class="in" name="role">
                    {(INVITABLE_ROLES.includes(p.role) ? INVITABLE_ROLES : [p.role, ...INVITABLE_ROLES]).map((r) => (
                      <option value={r} selected={r === p.role}>
                        {ROLE_INFO[r].label}
                      </option>
                    ))}
                  </select>
                </label>
                <div class="form-end">
                  <button class="btn" type="submit">
                    Save
                  </button>
                </div>
              </form>
              {p.id !== me.id && (
                <form method="post" action={`/admin/people/${p.id}/${p.active ? 'off' : 'on'}`}>
                  <button
                    class={`btn ${p.active ? 'danger' : ''}`}
                    type="submit"
                    data-confirm={p.active ? `Turn off ${p.name || p.email}? They can’t sign in until an owner turns them back on. Their history stays.` : undefined}
                    data-confirm-ok="Turn off"
                    data-danger={p.active ? true : undefined}
                  >
                    {p.active ? 'Turn off' : 'Turn back on'}
                  </button>
                </form>
              )}
            </details>
          </article>
        ))}
      </div>
    </>,
  );
});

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
