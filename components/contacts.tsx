// Pieces shared by the Contacts pages (app/contacts).

import { KINDS, KIND_LABEL, RELS, REL_INFO, dueText, lastTalked, nameInitials, type Contact } from '../lib/data/contacts';

export const contactsHelp = {
  title: 'Contacts',
  guide: '/help/contacts/daily-routine',
  body: (
    <>
      <p>
        <b>Today</b> shows who needs you: follow-ups that are due, warm contacts who’ve gone quiet, and Act now shows on the
        Touring near us with no known agent.
      </p>
      <p>
        After any call, email or DM, open the contact and use <b>Log a touch</b>: channel, one line, and when to follow up.
        It takes about 10 seconds.
      </p>
      <p>
        <b>Who represents…</b> looks up an artist and shows which agent or manager to ask. It never sends a message for you.
      </p>
      <p>
        <a href="/help/contacts/fields">What each field means</a>
      </p>
    </>
  ),
};

export function Tabs({ active }: { active: 'today' | 'people' }) {
  return (
    <div className="tool-head">
      <nav className="seg tabs-seg" aria-label="Contacts views">
        <a className="seg-item" href="/contacts" aria-current={active === 'today' ? 'page' : undefined}>
          Today
        </a>
        <a className="seg-item" href="/contacts/people" aria-current={active === 'people' ? 'page' : undefined}>
          People
        </a>
      </nav>
      <div className="btns">
        <a className="btn" href="/contacts/export.csv">
          Export CSV
        </a>
        <a className="btn pri" href="/contacts/new">
          + Add contact
        </a>
      </div>
    </div>
  );
}

export function PersonCard({ c, today, why }: { c: Contact; today: string; why?: string }) {
  const overdue = c.follow_up && c.follow_up < today;
  return (
    <a className={`card link-card contact-card k-${c.kind}${overdue ? ' overdue' : ''}`} href={`/contacts/${c.id}`}>
      <div className="contact-top">
        <span className="av tint">{nameInitials(c.name)}</span>
        <span className="contact-id">
          <b>{c.name}</b>
          <small>{[c.role || KIND_LABEL[c.kind], c.org !== c.name && c.org].filter(Boolean).join(' · ')}</small>
        </span>
        <span className={`rel-dot r-${c.relationship}`} title={REL_INFO[c.relationship].label}></span>
      </div>
      {why && <p className="contact-why">{why}</p>}
      <div className="contact-foot">
        <span>{lastTalked(c, today)}</span>
        {c.follow_up && <span className={overdue ? 'neg strong' : ''}>{dueText(c.follow_up, today)}</span>}
        {c.unconfirmed ? <span className="pill p-hold">Unconfirmed</span> : null}
      </div>
    </a>
  );
}

export function ContactForm({ x, action, submit }: { x: Partial<Contact>; action: string; submit: string }) {
  return (
    <form method="post" action={action} className="form two">
      <label className="f">
        Name
        <input className="in" spellCheck={false} name="name" defaultValue={x.name ?? ''} required autoComplete="off" />
      </label>
      <label className="f">
        Type
        <select className="in" name="kind" defaultValue={x.kind ?? 'agent'}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        Company
        <input className="in" spellCheck={false} name="org" defaultValue={x.org ?? ''} placeholder="Agency, venue or crew" />
      </label>
      <label className="f">
        Role
        <input className="in" name="role" defaultValue={x.role ?? ''} placeholder="e.g. VP Agent" />
      </label>
      <label className="f">
        Email
        <input className="in" type="email" name="email" defaultValue={x.email ?? ''} autoComplete="off" />
      </label>
      <label className="f">
        Phone
        <input className="in" type="tel" name="phone" defaultValue={x.phone ?? ''} autoComplete="off" />
      </label>
      <label className="f">
        Instagram
        <input className="in" spellCheck={false} name="instagram" defaultValue={x.instagram ?? ''} placeholder="@handle" />
      </label>
      <label className="f">
        City
        <input className="in" spellCheck={false} name="city" defaultValue={x.city ?? 'Austin'} />
      </label>
      <label className="f wide-field venue-only">
        <span>Address</span>
        <input className="in" name="address" defaultValue={x.address ?? ''} placeholder="Street, city" autoComplete="off" />
      </label>
      <label className="f venue-only">
        <span>Ticketed capacity</span>
        <input className="in num" name="capacity" defaultValue={x.capacity ? String(x.capacity) : ''} inputMode="numeric" placeholder="e.g. 450" />
      </label>
      <label className="f venue-only">
        <span>Usual terms</span>
        <input className="in" name="usual_terms" defaultValue={x.usual_terms ?? ''} placeholder="Fee, bar deal, sound, security" />
      </label>
      <label className="f wide-field">
        <span>Represents (artists)</span>
        <input className="in" name="covers" defaultValue={x.covers ?? ''} placeholder="Comma separated, same spelling as the Touring near us watchlist" />
      </label>
      <label className="f">
        Relationship
        <select className="in" name="relationship" defaultValue={x.relationship ?? 'new'}>
          {RELS.map((r) => (
            <option key={r} value={r}>
              {REL_INFO[r].label}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        <span>Owner (who keeps this relationship)</span>
        <input className="in" name="owner" defaultValue={x.owner ?? ''} placeholder="e.g. Joshua" />
      </label>
      <label className="f">
        Next follow-up
        <input className="in" type="date" name="follow_up" defaultValue={x.follow_up ?? ''} />
      </label>
      <label className="f check-f">
        <input type="checkbox" name="unconfirmed" value="1" defaultChecked={!!x.unconfirmed} />
        <span>Unconfirmed (from notes, not yet checked)</span>
      </label>
      <label className="f wide-field">
        Notes
        <textarea className="in" name="notes" rows={4} defaultValue={x.notes ?? ''} />
      </label>
      <div className="form-end">
        <button className="btn pri" type="submit">
          {submit}
        </button>
      </div>
    </form>
  );
}
