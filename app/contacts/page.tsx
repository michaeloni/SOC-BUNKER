// Contacts › Today: who needs a follow-up, who has gone quiet, and Act now shows with no agent.
// Data: loadToday() in lib/data/contacts.ts. Saves are route files under this tool (lib/saves).

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { Card, FlashBanner } from '../../components/parts';
import { PersonCard, Tabs, contactsHelp } from '../../components/contacts';
import { frame } from '../../lib/frame';
import { pageTitle, takeFlash } from '../../lib/session';
import { loadToday } from '../../lib/data/contacts';
import { fmtDate } from '../../lib/format';
import { todayCentral } from '../../lib/radar/flags';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Contacts') };
}

export default async function ContactsToday() {
  const { db, ...f } = await frame('tools');
  const today = todayCentral();
  const [t, flash] = await Promise.all([loadToday(db, today), takeFlash()]);
  return (
    <Shell {...f} title="Contacts" nav="contacts" help={contactsHelp}>
      <FlashBanner flash={flash} />
      <Tabs active="today" />
      {t.total === 0 ? (
        <Card>
          <p>No contacts yet.</p>
          <p className="faint">
            Add your first one, or load the starter list: about 23 people and places from our notes (THE.TEAM, Cheer Up
            Charlies, the Feb 27 venues, local promoters and collectives). Anything we haven’t checked is marked Unconfirmed.
          </p>
          <form method="post" action="/contacts/starter" className="btns mt">
            <button className="btn pri">Load the starter list</button>
            <a className="btn" href="/contacts/new">
              Add a contact
            </a>
          </form>
        </Card>
      ) : (
        <>
          <form method="get" action="/contacts/covers" className="card covers-search">
            <label className="f">
              <span>Who represents this artist?</span>
              <span className="add-inline">
                <input className="in" spellCheck={false} name="artist" placeholder="e.g. 2hollis" required />
                <button className="btn">Look up</button>
              </span>
            </label>
          </form>

          <h2 className="section-title serif">
            Follow up now <small className="faint">{t.due.length}</small>
          </h2>
          {t.due.length ? (
            <div className="contact-grid">
              {t.due.map((x) => (
                <PersonCard key={x.id} c={x} today={today} why={x.notes.split('\n')[0]?.slice(0, 120)} />
              ))}
            </div>
          ) : (
            <p className="faint">Nothing due. Nice.</p>
          )}

          {t.soon.length > 0 && (
            <>
              <h2 className="section-title serif">
                This week <small className="faint">{t.soon.length}</small>
              </h2>
              <div className="contact-grid">
                {t.soon.map((x) => (
                  <PersonCard key={x.id} c={x} today={today} />
                ))}
              </div>
            </>
          )}

          <h2 className="section-title serif">
            Gone quiet <small className="faint">{t.gone.length}</small>
          </h2>
          {t.gone.length ? (
            <div className="contact-grid">
              {t.gone.map((x) => (
                <PersonCard key={x.id} c={x} today={today} why={`Warm, but no touch in ${t.quiet}+ days and no follow-up set.`} />
              ))}
            </div>
          ) : (
            <p className="faint">Every warm contact has been touched in the last {t.quiet} days or has a follow-up set.</p>
          )}

          <h2 className="section-title serif">
            Act now shows with no agent <small className="faint">{t.noAgent.length}</small>
          </h2>
          {t.noAgent.length ? (
            <div className="tbox">
              <table className="stack-mobile">
                <tbody>
                  {t.noAgent.map((d) => (
                    <tr key={d.id}>
                      <td data-label="Artist">
                        <div className="cell">
                          <b>{d.artist}</b>
                        </div>
                      </td>
                      <td data-label="Show">
                        <div className="cell">
                          {fmtDate(d.date)} · {d.venue || 'venue TBA'}
                        </div>
                      </td>
                      <td data-label="" className="r">
                        <div className="cell">
                          <a className="btn sm" href={`/contacts/new?covers=${encodeURIComponent(d.artist)}`}>
                            Add their agent
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="faint">Every Act now show in Touring near us has a known agent.</p>
          )}
        </>
      )}
    </Shell>
  );
}
