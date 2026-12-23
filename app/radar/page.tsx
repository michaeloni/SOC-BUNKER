// Touring near us: the board of tour dates with flags, the watchlist and the weekly manual sweep.
// Data: loadRadarPage() in lib/data/radar.ts. Saves are route files under this tool (lib/saves).

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { Card, FlashBanner } from '../../components/parts';
import { radarHelp } from '../../components/radar';
import { frame } from '../../lib/frame';
import { pageTitle, takeFlash } from '../../lib/session';
import { FILTERS, loadRadarPage, type Filter } from '../../lib/data/radar';
import { fmtDate } from '../../lib/format';
import { FLAG_INFO, SOURCES, SOURCE_LABEL, SWEEP_SOURCES, weeksOut } from '../../lib/radar/flags';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Touring near us') };
}

const STATS: [Filter, string, string][] = [
  ['act', 'Act now', 'Austin, in the offer window'],
  ['coming', 'Coming up', 'Austin, 10 to 16 weeks out'],
  ['changed', 'Changed', 'Moved or cancelled lately'],
  ['texas', 'Texas', 'Runs and other Texas stops'],
];

export default async function RadarPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { db, ...f } = await frame('tools');
  const q = await searchParams;
  const [r, flash] = await Promise.all([loadRadarPage(db, typeof q.show === 'string' ? q.show : undefined), takeFlash()]);
  const { filter, today, week, rules, shown, cover, done } = r;
  const list = r.artists;

  return (
    <Shell {...f} title="Touring near us" nav="radar" help={radarHelp}>
      <FlashBanner flash={flash} />
      <p className="lead">
        Week of {fmtDate(week)}. Austin dates {rules.actMin} to {rules.actMax} weeks out are <b>Act now</b>.
      </p>
      <div className="bento">
        {STATS.map(([k, label, text]) => (
          <a key={k} className="card link-card span-3 stat-card" href={`/radar?show=${k}`} aria-current={filter === k ? 'true' : undefined}>
            <h3>{label}</h3>
            <div className="big num">{r.count(k)}</div>
            <div className="sub">{text}</div>
          </a>
        ))}
      </div>

      <div className="radar-grid">
        <div className="radar-main">
          <div className="tbox">
            <div className="tbar">
              <nav className="seg" aria-label="Filter dates">
                {FILTERS.map((x) => (
                  <a key={x.key} className="seg-item" href={x.key === 'all' ? '/radar' : `/radar?show=${x.key}`} aria-current={x.key === filter ? 'page' : undefined}>
                    {x.label}
                  </a>
                ))}
              </nav>
              <div className="btns">
                <a className="btn" href="/radar/digest">
                  Digest
                </a>
                <a className="btn pri" href="#add-date">
                  + Add a date
                </a>
              </div>
            </div>
            <table className="stack-mobile radar-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Artist</th>
                  <th>Where</th>
                  <th>Flags</th>
                  <th>Agent</th>
                  <th className="r">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr>
                    <td className="empty" colSpan={6}>
                      {r.total === 0
                        ? 'No dates yet. Add artists to the watchlist, then add their tour dates below.'
                        : filter === 'act'
                          ? 'No Act now shows this week. Finish the manual sweep in case something was missed.'
                          : 'Nothing here right now.'}
                    </td>
                  </tr>
                ) : (
                  shown.map(({ d, flags }) => {
                    const agent = cover.get(d.artist.toLowerCase());
                    return (
                      <tr key={d.id} className={d.status !== 'open' ? 'is-done' : undefined}>
                        <td data-label="Date">
                          <div className="cell">
                            <a href={`/radar/dates/${d.id}`} className="strong nowrap">
                              {fmtDate(d.date)}
                            </a>
                            <small className="faint block">
                              {weeksOut(d.date, today) >= 0 ? `${Math.floor(weeksOut(d.date, today))} wk out` : 'past'}
                              {d.prev_date && d.prev_date !== d.date ? ` · was ${fmtDate(d.prev_date)}` : ''}
                            </small>
                          </div>
                        </td>
                        <td data-label="Artist">
                          <div className="cell">{d.artist}</div>
                        </td>
                        <td data-label="Where">
                          <div className="cell">
                            {d.venue || 'Venue TBA'}
                            <small className="faint block">
                              {d.city}
                              {d.state ? `, ${d.state}` : ''} · {SOURCE_LABEL[d.source] ?? d.source}
                            </small>
                          </div>
                        </td>
                        <td data-label="Flags">
                          <div className="cell">
                            <span className="flag-stack">
                              {flags.map((fl) => (
                                <span key={fl} className={`pill ${FLAG_INFO[fl].pill}`} title={FLAG_INFO[fl].text}>
                                  {FLAG_INFO[fl].label}
                                </span>
                              ))}
                              {d.status === 'pipeline' && (
                                <a className="pill p-ok" href={d.event_id ? `/deals/${d.event_id}` : '/deals'}>
                                  In Deal Desk
                                </a>
                              )}
                              {d.status === 'passed' && <span className="pill p-out">Passed</span>}
                            </span>
                          </div>
                        </td>
                        <td data-label="Agent">
                          <div className="cell">
                            {agent ? (
                              <>
                                <a href={`/contacts/${agent.id}`} className="nowrap">
                                  {agent.name}
                                </a>
                                {agent.unconfirmed ? <small className="faint block">unconfirmed</small> : null}
                              </>
                            ) : (
                              <span className="faint">Unknown</span>
                            )}
                          </div>
                        </td>
                        <td data-label="" className="r">
                          <div className="cell">
                            {d.status === 'open' ? (
                              <form method="post" className="row-actions">
                                <button className="btn sm pri" formAction={`/radar/dates/${d.id}/pipeline`}>
                                  Send to Deal Desk
                                </button>
                                <button className="btn sm ghost" formAction={`/radar/dates/${d.id}/pass`}>
                                  Pass
                                </button>
                              </form>
                            ) : (
                              <form method="post" className="row-actions">
                                <button className="btn sm ghost" formAction={`/radar/dates/${d.id}/reopen`}>
                                  Reopen
                                </button>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Card title="Add a date" className="mt">
            <span id="add-date"></span>
            {list.length === 0 ? (
              <p className="faint">Add an artist to the watchlist first.</p>
            ) : (
              <form method="post" action="/radar/dates" className="form">
                <label className="f">
                  Artist
                  <select className="in" name="artist_id" required>
                    {list.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Show date
                  <input className="in" type="date" name="date" required />
                </label>
                <label className="f">
                  City
                  <input className="in" spellCheck={false} name="city" defaultValue="Austin" required />
                </label>
                <label className="f">
                  State
                  <input className="in" name="state" defaultValue="TX" maxLength={2} />
                </label>
                <label className="f">
                  Venue
                  <input className="in" spellCheck={false} name="venue" placeholder="e.g. Mohawk" />
                </label>
                <label className="f">
                  Found on
                  <select className="in" name="source">
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {SOURCE_LABEL[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Link
                  <input className="in" type="url" name="url" placeholder="https://" />
                </label>
                <div className="form-end">
                  <button className="btn pri" type="submit">
                    Add date
                  </button>
                </div>
              </form>
            )}
          </Card>
        </div>

        <aside className="radar-side">
          <Card title={`Watchlist · ${list.length}`}>
            {list.length === 0 ? (
              <div className="watch-empty">
                <p className="faint">No artists yet. Add the acts that fit the SONSOFCRISIS crowd.</p>
                <form method="post" action="/radar/starter">
                  <button className="btn" type="submit">
                    Add the starter artists
                  </button>
                </form>
              </div>
            ) : (
              <ul className="watch">
                {list.map((a) => (
                  <li key={a.id}>
                    <span className="watch-name">
                      {a.name}
                      {a.note && <small className="faint block">{a.note}</small>}
                    </span>
                    <form method="post" className="watch-actions">
                      <button
                        className={`star${a.top ? ' on' : ''}`}
                        formAction={`/radar/artists/${a.id}/top`}
                        aria-pressed={a.top ? 'true' : 'false'}
                        data-tip={a.top ? 'Top artist: checked by hand each week' : 'Mark as top artist'}
                        aria-label={a.top ? `Unmark ${a.name} as top` : `Mark ${a.name} as top`}
                      >
                        ★
                      </button>
                      <button className="x" formAction={`/radar/artists/${a.id}/remove`} data-confirm={`Take ${a.name} off the watchlist? Their dates stay.`} data-confirm-ok="Remove" aria-label={`Remove ${a.name}`} data-tip="Take off the watchlist">
                        ×
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form method="post" action="/radar/artists" className="add-inline">
              <input className="in" spellCheck={false} name="name" placeholder="Add an artist" required aria-label="Artist name" />
              <button className="btn" type="submit">
                Add
              </button>
            </form>
          </Card>

          <Card
            title="Manual sweep"
            action={
              <small className="faint">
                {done.size}/{SWEEP_SOURCES.length} this week
              </small>
            }
          >
            <p className="lead-sm">The APIs can’t see these. About 10 minutes, once a week.</p>
            <ul className="sweep">
              {SWEEP_SOURCES.map((s) => {
                const d = done.get(s.key);
                return (
                  <li key={s.key} className={d ? 'done' : ''}>
                    <form method="post" action="/radar/sweep">
                      <input type="hidden" name="source" value={s.key} />
                      <button className="tick" type="submit" aria-pressed={d ? 'true' : 'false'} aria-label={d ? `Undo ${s.label}` : `Mark ${s.label} done`}>
                        {d ? '✓' : ''}
                      </button>
                    </form>
                    <span>
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noopener noreferrer">
                          {s.label}
                        </a>
                      ) : (
                        <b>{s.label}</b>
                      )}
                      <small className="faint block">{d ? `Done by ${d.done_by.split('@')[0]}` : s.hint}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Automatic check">
            <p className="small muted">
              The Monday check of Ticketmaster and SeatGeek switches on once their keys are added. Until then, dates are added by
              hand. <a href="/help/tour-radar/automatic-check">How it will work</a>
            </p>
          </Card>
        </aside>
      </div>
    </Shell>
  );
}
