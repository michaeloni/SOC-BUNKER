// Contacts › People: everyone, searchable, as cards or a table. Data: loadPeople() in lib/data/contacts.ts.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner } from '../../../components/parts';
import { PersonCard, Tabs, contactsHelp } from '../../../components/contacts';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';
import { DUES, KINDS, KIND_LABEL, RELS, REL_INFO, SORTS, loadPeople, peopleQuery, type Sort } from '../../../lib/data/contacts';
import { fmtDate } from '../../../lib/format';
import { todayCentral } from '../../../lib/radar/flags';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Contacts') };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function People({ searchParams }: Props) {
  const { db, ...f } = await frame('tools');
  const p = peopleQuery(await searchParams);
  const today = todayCentral();
  const [{ list, owners, artists }, flash] = await Promise.all([loadPeople(db, p, today), takeFlash()]);
  // Everything on the page lives in the address, so a filtered, sorted list can be bookmarked or shared.
  const cur: Record<string, string> = {
    q: p.q,
    kind: p.kind,
    owner: p.owner,
    rel: p.rel,
    due: p.due,
    covers: p.covers,
    sort: p.sort,
    dir: p.sort && p.dir === 'desc' ? 'desc' : '',
    view: p.view === 'table' ? 'table' : '',
    archived: p.archived ? '1' : '',
  };
  const qs = (o: Record<string, string>) => {
    const s = new URLSearchParams({ ...cur, ...o });
    for (const [k, v] of [...s]) if (!v) s.delete(k);
    const out = s.toString();
    return `/contacts/people${out ? `?${out}` : ''}`;
  };
  const filtered = !!(p.q || p.kind || p.owner || p.rel || p.due || p.covers);
  // A column header sorts by it; pressing it again flips the order.
  const sortHead = (k: Sort) => {
    const on = p.sort === k;
    const href = qs({ sort: k, dir: on && p.dir === 'asc' ? 'desc' : '' });
    return (
      <th aria-sort={on ? (p.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
        <a className={`th-sort${on ? ' on' : ''}`} href={href}>
          {SORTS[k].label}
          <span className="th-arrow" aria-hidden="true">{on ? (p.dir === 'asc' ? '↑' : '↓') : '↕'}</span>
        </a>
      </th>
    );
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
        <select className="in" name="rel" data-autosubmit="" aria-label="Relationship" defaultValue={p.rel}>
          <option value="">Relationship</option>
          {RELS.map((r) => (
            <option key={r} value={r}>
              {REL_INFO[r].label}
            </option>
          ))}
        </select>
        <select className="in" name="due" data-autosubmit="" aria-label="Follow-up" defaultValue={p.due}>
          <option value="">Follow-up</option>
          {Object.entries(DUES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {artists.length > 0 && (
          <select className="in" name="covers" data-autosubmit="" aria-label="Represents artist" defaultValue={p.covers}>
            <option value="">Represents</option>
            {artists.map((a) => (
              <option key={a} value={a}>{`Represents ${a}`}</option>
            ))}
          </select>
        )}
        {owners.length > 0 && (
          <select className="in" name="owner" data-autosubmit="" aria-label="Owner" defaultValue={p.owner}>
            <option value="">Anyone’s</option>
            {owners.map((o) => (
              <option key={o} value={o}>{`${o}’s`}</option>
            ))}
          </select>
        )}
        <select className="in" name="sort" data-autosubmit="" aria-label="Sort by" defaultValue={p.sort}>
          <option value="">Sort</option>
          {(Object.keys(SORTS) as Sort[]).map((k) => (
            <option key={k} value={k}>{`Sort: ${SORTS[k].label.toLowerCase()}`}</option>
          ))}
        </select>
        {p.sort && (
          <a className="btn" href={qs({ dir: p.dir === 'asc' ? 'desc' : '' })} aria-label={p.dir === 'asc' ? 'Sorted A to Z, oldest first. Flip it' : 'Sorted Z to A, newest first. Flip it'}>
            {p.dir === 'asc' ? '↑' : '↓'}
          </a>
        )}
        {p.view === 'table' && <input type="hidden" name="view" defaultValue="table" />}
        {p.sort && p.dir === 'desc' && <input type="hidden" name="dir" defaultValue="desc" />}
        {p.archived && <input type="hidden" name="archived" defaultValue="1" />}
        <button className="btn">Search</button>
        {filtered && (
          <a className="btn" href={qs({ q: '', kind: '', owner: '', rel: '', due: '', covers: '' })}>
            Clear filters
          </a>
        )}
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
                {sortHead('name')}
                {sortHead('kind')}
                {sortHead('org')}
                {sortHead('covers')}
                {sortHead('rel')}
                {sortHead('last')}
                {sortHead('fu')}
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
                  <td data-label="Represents">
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
