// One contact: log a touch, their timeline, who they cover, and their details.
// Data: loadContactPage() in lib/data/contacts.ts. Every form here posts to a route file
// (/contacts/:id/touch, /save, /followup-done, /archive).

import { Fragment } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner } from '../../../components/parts';
import { ContactForm, contactsHelp } from '../../../components/contacts';
import { frame } from '../../../lib/frame';
import { cf, pageTitle, takeFlash } from '../../../lib/session';
import { CHANNELS, CHANNEL_LABEL, KIND_LABEL, REL_INFO, dueText, getContact, lastTalked, loadContactPage, nameInitials } from '../../../lib/data/contacts';
import { fmtDate } from '../../../lib/format';
import { todayCentral } from '../../../lib/radar/flags';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { env } = await cf();
  const x = /^[0-9]+$/.test(id) ? await getContact(env.DB, Number(id)) : null;
  return { title: await pageTitle(x ? x.name : 'Not here') };
}

export default async function ContactPage({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) notFound();
  const { db, ...f } = await frame('tools');
  const today = todayCentral();
  const [page, flash] = await Promise.all([loadContactPage(db, Number(id), today), takeFlash()]);
  if (!page) notFound();
  const { x, touches, events, shows } = page;
  const handle = x.instagram.replace(/^@/, '');
  return (
    <Shell
      {...f}
      title={x.name}
      nav="contacts"
      help={{
        ...contactsHelp,
        body: (
          <>
            <p>Everything about one contact. The left side is the log of every conversation, newest first.</p>
            <p>
              <b>Log a touch</b> after any call, email or DM. Pick when to follow up and it shows on the Today screen on that
              day. <b>Follow-up done</b> clears it.
            </p>
            <p>Edit details on the right and press Save. Archive hides someone without deleting their history.</p>
          </>
        ),
      }}
    >
      <p className="crumbs">
        <a href="/contacts">Contacts</a> / <a href="/contacts/people">People</a> / {x.name}
      </p>
      <FlashBanner flash={flash} />
      <div className={`contact-hero k-${x.kind}`}>
        <span className="av tint lg">{nameInitials(x.name)}</span>
        <div>
          <p className="contact-sub">{[x.role || KIND_LABEL[x.kind], x.org !== x.name && x.org, x.city].filter(Boolean).join(' · ')}</p>
          <p className="btns">
            <span className={`pill ${REL_INFO[x.relationship].pill}`}>{REL_INFO[x.relationship].label}</span>
            {x.unconfirmed ? <span className="pill p-hold">Unconfirmed</span> : null}
            {x.archived ? <span className="pill p-out">Archived</span> : null}
            <span className="small faint">{lastTalked(x, today)}</span>
          </p>
          <p className="btns">
            {x.email && (
              <>
                <a className="btn sm" href={`mailto:${x.email}`}>
                  Email
                </a>
                <button className="btn sm ghost" type="button" data-copy-text={x.email}>
                  Copy email
                </button>
              </>
            )}
            {x.phone && (
              <a className="btn sm" href={`tel:${x.phone.replace(/[^\d+]/g, '')}`}>
                Call
              </a>
            )}
            {handle && (
              <a className="btn sm" href={`https://instagram.com/${encodeURIComponent(handle)}`} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            )}
          </p>
        </div>
      </div>

      <div className="contact-layout">
        <div>
          <Card title="Log a touch" className={x.follow_up && x.follow_up <= today ? 'due-card' : ''}>
            {x.follow_up && (
              <form method="post" action={`/contacts/${x.id}/followup-done`} className="fu-line">
                <span className={x.follow_up < today ? 'neg strong' : ''}>Follow-up: {dueText(x.follow_up, today)}</span>
                <button className="btn sm">Follow-up done</button>
              </form>
            )}
            <form method="post" action={`/contacts/${x.id}/touch`} className="form two" id="log">
              <label className="f">
                When
                <input className="in" type="date" name="day" defaultValue={today} max={today} required />
              </label>
              <label className="f">
                How
                <select className="in" name="channel" defaultValue={x.kind === 'agent' ? 'email' : 'dm'}>
                  {CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {CHANNEL_LABEL[ch]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="f wide-field">
                What was said
                <input className="in" name="note" placeholder="One line" maxLength={500} />
              </label>
              <label className="f">
                About a show
                <select className="in" name="event_id" defaultValue="">
                  <option value="">No show</option>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>{`${e.name}${e.date ? `, ${fmtDate(e.date)}` : ''}`}</option>
                  ))}
                </select>
              </label>
              <label className="f">
                Next follow-up
                <select className="in" name="next" defaultValue="keep">
                  <option value="keep">{x.follow_up ? `Keep (${fmtDate(x.follow_up)})` : 'None'}</option>
                  <option value="3">In 3 days</option>
                  <option value="7">In a week</option>
                  <option value="14">In 2 weeks</option>
                  {x.follow_up && <option value="none">Clear it</option>}
                </select>
              </label>
              <div className="form-end">
                <button className="btn pri" type="submit">
                  Log it
                </button>
              </div>
            </form>
          </Card>

          <h2 className="section-title serif">Timeline</h2>
          {touches.length ? (
            <ol className="timeline">
              {touches.map((t) => (
                <li key={t.id}>
                  <span className="tl-dot" aria-hidden="true"></span>
                  <div>
                    <div className="tl-head">
                      <b>{CHANNEL_LABEL[t.channel]}</b>
                      <span className="faint small">
                        {fmtDate(t.day)} · {t.by_email.split('@')[0]}
                      </span>
                    </div>
                    {t.note && <p>{t.note}</p>}
                    {t.event_id && (
                      <a className="small" href={`/deals/${t.event_id}`}>
                        {t.event_name ?? 'Event'}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="faint">Nothing logged yet. Log your first touch above.</p>
          )}
        </div>

        <aside className="contact-side">
          {x.kind === 'venue' && (x.address || x.capacity > 0 || x.usual_terms) && (
            <Card title="Venue details">
              <dl className="facts one-col">
                {x.address && (
                  <>
                    <dt>Address</dt>
                    <dd>{x.address}</dd>
                  </>
                )}
                {x.capacity > 0 && (
                  <>
                    <dt>Capacity</dt>
                    <dd>{x.capacity}</dd>
                  </>
                )}
                {x.usual_terms && (
                  <>
                    <dt>Usual terms</dt>
                    <dd>{x.usual_terms}</dd>
                  </>
                )}
              </dl>
              <p className="hint">Picking this venue on a deal fills these in. Changing them here never changes a deal already made.</p>
            </Card>
          )}
          {(x.covers || shows.length > 0) && (
            <Card title="Represents">
              <p>
                {x.covers.split(',').map((a, i) => (
                  <Fragment key={i}>
                    {i > 0 && ', '}
                    <a href={`/contacts/covers?artist=${encodeURIComponent(a.trim())}`}>{a.trim()}</a>
                  </Fragment>
                ))}
              </p>
              {shows.length > 0 && (
                <ul className="rows">
                  {shows.map((d) => (
                    <li key={d.id} className="row">
                      <span>
                        <a href={`/radar/dates/${d.id}`}>{d.artist}</a>
                        <small>
                          {fmtDate(d.date)} · {d.city}
                        </small>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          <Card title="Details">
            <ContactForm x={x} action={`/contacts/${x.id}/save`} submit="Save" />
          </Card>
          <form method="post" action={`/contacts/${x.id}/archive`}>
            <button
              className="btn ghost sm"
              data-confirm={x.archived ? undefined : `Archive ${x.name}? Their history stays and you can bring them back.`}
              data-confirm-ok="Archive"
            >
              {x.archived ? 'Bring back from the archive' : 'Archive this contact'}
            </button>
          </form>
        </aside>
      </div>
    </Shell>
  );
}
