// Contacts › People: everyone, searchable, as cards or a table. Data: loadPeople() in lib/data/contacts.ts.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner } from '../../../components/parts';
import { PersonCard, Tabs, contactsHelp } from '../../../components/contacts';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';
import { KINDS, KIND_LABEL, REL_INFO, loadPeople, peopleQuery } from '../../../lib/data/contacts';
import { fmtDate } from '../../../src/deals/editor';
import { todayCentral } from '../../../src/radar/flags';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Contacts') };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function People({ searchParams }: Props) {
  const { db, ...f } = await frame('tools');
  const p = peopleQuery(await searchParams);
  const today = todayCentral();
  const [{ list, owners }, flash] = await Promise.all([loadPeople(db, p), takeFlash()]);
  const qs = (o: Record<string, string>) => {
    const s = new URLSearchParams({ ...(p.q && { q: p.q }), ...(p.kind && { kind: p.kind }), ...(p.owner && { owner: p.owner }), ...(p.view === 'table' && { view: 'table' }), ...o });
    for (const [k, v] of [...s]) if (!v) s.delete(k);
    const out = s.toString();
    return `/contacts/people${out ? `?${out}` : ''}`;
  };
  return (
    <Shell {...f} title="Contacts" nav="contacts" help={contactsHelp}>
      <FlashBanner flash={flash} />
      <Tabs active="people" />
      <form method="get" className="filters people-filters">
        <input className="in" type="search" name="q" defaultValue={p.q} placeholder="Search name, company, artist, city" aria-label="Search contacts" data-hotkey="/" />
        <select className="in" name="kind" data-autosubmit="" aria-label="Type" defaultValue={p.kind}>
          <option value="">All types</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        {owners.length > 0 && (
          <select className="in" name="owner" data-autosubmit="" aria-label="Owner" defaultValue={p.owner}>
            <option value="">Anyone’s</option>
            {owners.map((o) => (
              <option key={o} value={o}>{`${o}’s`}</option>
            ))}
          </select>
        )}
        {p.view === 'table' && <input type="hidden" name="view" defaultValue="table" />}
        <button className="btn">Search</button>
        <span className="seg" role="group" aria-label="Layout">
          <a className="seg-item" href={qs({ view: '' })} aria-current={p.view === 'cards' ? 'page' : undefined}>
            Cards
          </a>
          <a className="seg-item" href={qs({ view: 'table' })} aria-current={p.view === 'table' ? 'page' : undefined}>
            Table
          </a>
        </span>
      </form>
      <p className="small faint">
        {list.length} {list.length === 1 ? 'contact' : 'contacts'}
        {p.archived ? ' in the archive' : ''} ·{' '}
        <a href={p.archived ? '/contacts/people' : '/contacts/people?archived=1'}>{p.archived ? 'Back to active' : 'Archived'}</a>
      </p>
      {list.length === 0 ? (
        <Card>
          <p className="faint">No one matches. Try fewer words, or add them.</p>
        </Card>
      ) : p.view === 'cards' ? (
        <div className="contact-grid">
          {list.map((x) => (
            <PersonCard key={x.id} c={x} today={today} />
          ))}
        </div>
      ) : (
        <div className="tbox">
          <table className="stack-mobile">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Company</th>
                <th>Covers</th>
                <th>Relationship</th>
                <th>Last talked</th>
                <th>Follow-up</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id}>
                  <td data-label="Name">
                    <div className="cell">
                      <a className="strong" href={`/contacts/${x.id}`}>
                        {x.name}
                      </a>
                    </div>
                  </td>
                  <td data-label="Type">
                    <div className="cell">{KIND_LABEL[x.kind]}</div>
                  </td>
                  <td data-label="Company">
                    <div className="cell">{x.org || '—'}</div>
                  </td>
                  <td data-label="Covers">
                    <div className="cell">{x.covers || '—'}</div>
                  </td>
                  <td data-label="Relationship">
                    <div className="cell">
                      <span className={`pill ${REL_INFO[x.relationship].pill}`}>{REL_INFO[x.relationship].label}</span>
                    </div>
                  </td>
                  <td data-label="Last talked">
                    <div className="cell">{x.last_touch ? fmtDate(x.last_touch) : '—'}</div>
                  </td>
                  <td data-label="Follow-up">
                    <div className={`cell${x.follow_up && x.follow_up < today ? ' neg strong' : ''}`}>{x.follow_up ? fmtDate(x.follow_up) : '—'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
