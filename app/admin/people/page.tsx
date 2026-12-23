// Admin · People: seats used, add someone, and a card for each person.
// Data: loadPeople() in lib/data/admin.ts. Saves are in lib/saves/adminPeople.ts.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner, When } from '../../../components/parts';
import { AdminTabs, peopleHelp } from '../../../components/admin';
import { frame } from '../../../lib/frame';
import { cf, pageTitle, takeFlash } from '../../../lib/session';
import { SEATS, loadPeople } from '../../../lib/data/admin';
import { INVITABLE_ROLES, ROLE_INFO } from '../../../lib/roles';
import { initials } from '../../../lib/initials';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Admin') };
}

export default async function AdminPeople() {
  const { db, ...f } = await frame('admin');
  const [{ people, active }, flash, { env }] = await Promise.all([loadPeople(db), takeFlash(), cf()]);
  const me = f.user;
  const host = env.APP_HOST;

  return (
    <Shell {...f} title="Admin" nav="admin" help={peopleHelp}>
      <AdminTabs active="people" />
      <FlashBanner flash={flash} />
      <div className="bento">
        <Card title="Logins used" className="span-4">
          <div className="big num">
            {active}
            <small> of {SEATS}</small>
          </div>
          <div className="track" aria-hidden="true">
            <b style={{ width: `${Math.min(100, (active / SEATS) * 100)}%` }}></b>
          </div>
          <div className="sub">Cloudflare’s free login wall covers {SEATS} people across every role.</div>
        </Card>

        <Card title="Add someone" className="span-8">
          <form method="post" action="/admin/people/add" className="form">
            <label className="f">
              Email
              <input className="in" type="email" name="email" required autoComplete="off" placeholder="name@example.com" />
            </label>
            <label className="f">
              Name
              <input className="in" spellCheck={false} name="name" autoComplete="off" placeholder="First and last name" />
            </label>
            <label className="f">
              Role
              <select className="in" name="role" defaultValue="crew">
                {INVITABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_INFO[r].label}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-end">
              <button className="btn pri" type="submit">
                Add person
              </button>
            </div>
          </form>
          <p className="hint">
            BUNKER puts their email on the Cloudflare sign-in list for you (and takes it off when you turn them off). Then send them <code>https://{host}</code>.
          </p>
        </Card>
      </div>

      <h2 className="section-title serif">Everyone</h2>
      <div className="people">
        {people.map((p) => (
          <article key={p.id} className={`card person${p.active ? '' : ' off'}`}>
            <div className="person-head">
              <span className="av">{initials(p)}</span>
              <div className="person-id">
                <b title={p.name || p.email}>{p.name || p.email}</b>
                {p.name && <small title={p.email}>{p.email}</small>}
              </div>
              {p.active ? (
                <span className={`pill ${p.role === 'owner' ? 'p-ok' : 'p-info'}`}>{ROLE_INFO[p.role].label}</span>
              ) : (
                <span className="pill p-out">Off</span>
              )}
            </div>
            <dl className="facts">
              <div>
                <dt>Last signed in</dt>
                <dd>
                  <When iso={p.last_seen_at} />
                </dd>
              </div>
              <div>
                <dt>Added by</dt>
                {/* The first owner is made when BUNKER is set up ('bootstrap' in lib/auth.ts). Others show the inviter's name. */}
                <dd className="trunc" title={p.invited_by ?? undefined}>
                  {p.invited_by === 'bootstrap' ? 'Set up BUNKER' : p.invited_by ? (people.find((x) => x.email === p.invited_by)?.name || p.invited_by) : '—'}
                </dd>
              </div>
            </dl>
            <details className="person-edit">
              <summary className="btn sm">Edit</summary>
              <form method="post" action={`/admin/people/${p.id}`} className="form">
                <label className="f">
                  Name
                  <input className="in" spellCheck={false} name="name" defaultValue={p.name} />
                </label>
                <label className="f">
                  Role
                  <select className="in" name="role" defaultValue={p.role}>
                    {(INVITABLE_ROLES.includes(p.role) ? INVITABLE_ROLES : [p.role, ...INVITABLE_ROLES]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_INFO[r].label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-end">
                  <button className="btn" type="submit">
                    Save
                  </button>
                </div>
              </form>
              {p.id !== me.id && (
                <form method="post" action={`/admin/people/${p.id}/${p.active ? 'off' : 'on'}`}>
                  <button
                    className={`btn ${p.active ? 'danger' : ''}`}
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
    </Shell>
  );
}
