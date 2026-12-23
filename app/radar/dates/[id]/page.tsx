// One tour date: where it stands, its flags and who covers the artist, plus the edit form.
// Data: loadDatePage() in lib/data/radar.ts. Saves are route files under this tool (lib/saves).

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../../components/Shell';
import { Card, FlashBanner } from '../../../../components/parts';
import { Flags, radarHelp } from '../../../../components/radar';
import { ShowTrail } from '../../../../components/trail';
import { cf, getMode, pageTitle, requireCap, takeFlash } from '../../../../lib/session';
import { loadDatePage } from '../../../../lib/data/radar';
import { loadTrail } from '../../../../lib/data/shows';
import { fmtDate } from '../../../../lib/format';
import { FLAG_INFO, SOURCES, SOURCE_LABEL } from '../../../../lib/radar/flags';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // No notFound() here: the page itself sends people to "Not here".
  const { id } = await params;
  await requireCap('tools'); // the name is only for people who may see it
  const { env } = await cf();
  const p = /^[0-9]+$/.test(id) ? await loadDatePage(env.DB, Number(id)) : null;
  return { title: await pageTitle(p ? `${p.d.artist}, ${p.d.city}` : 'Not here') };
}

export default async function RadarDatePage({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) notFound();
  const [user, mode, { env }, flash] = await Promise.all([requireCap('tools'), getMode(), cf(), takeFlash()]);
  const p = await loadDatePage(env.DB, Number(id));
  if (!p) notFound();
  const { d, flags, artists, agent } = p;
  const trail = d.event_id ? await loadTrail(env.DB, d.event_id, 'radar') : null;

  return (
    <Shell title={`${d.artist}, ${d.city}`} appName={env.APP_NAME} orgName={env.ORG_NAME} user={user} mode={mode} nav="radar" help={radarHelp}>
      {trail ? (
        <ShowTrail t={trail} />
      ) : (
        <p className="crumbs">
          <a href="/radar">Touring near us</a> / {d.artist}
        </p>
      )}
      <FlashBanner flash={flash} />
      <div className="bento">
        <Card title="Where it stands" className="span-5 fit">
          <div className="big">{fmtDate(d.date)}</div>
          <p className="stand-status">
            {d.status === 'pipeline' ? (
              <a className="pill p-ok" href={d.event_id ? `/deals/${d.event_id}` : '/deals'}>
                In Deal Desk
              </a>
            ) : d.status === 'passed' ? (
              <span className="pill p-out">Passed</span>
            ) : d.status === 'cancelled' ? (
              <span className="pill p-bad">Cancelled</span>
            ) : (
              <Flags flags={flags.slice(0, 1)} />
            )}
          </p>
          {flags.length > 0 && (
            <ul className="reasons">
              {flags.map((fl) => (
                <li key={fl}>
                  <i className={FLAG_INFO[fl].pill} />
                  <span>
                    <b>{FLAG_INFO[fl].label}.</b> {FLAG_INFO[fl].text}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {d.prev_date && (
            <p className="small muted mt">
              Was {fmtDate(d.prev_date)}
              {d.prev_venue ? ` at ${d.prev_venue}` : ''}.
            </p>
          )}
          <div className="sub">
            Agent:{' '}
            {agent ? (
              <>
                <a href={`/contacts/${agent.id}`}>
                  {agent.name}
                  {agent.org ? `, ${agent.org}` : ''}
                </a>
                {agent.unconfirmed ? <span className="faint"> (unconfirmed)</span> : null}
              </>
            ) : (
              <>
                unknown. <a href="/contacts/new">Add who represents {d.artist}</a>
              </>
            )}
          </div>
          <form method="post" className="btns mt">
            {d.status === 'open' && (
              <>
                <button className="btn pri" formAction={`/radar/dates/${d.id}/pipeline`}>
                  Send to Deal Desk
                </button>
                <button className="btn" formAction={`/radar/dates/${d.id}/pass`}>
                  Pass
                </button>
                <button className="btn ghost" formAction={`/radar/dates/${d.id}/cancel`} data-confirm="Mark this show as cancelled? It moves to Sent or passed, and you can reopen it." data-confirm-ok="Mark cancelled">
                  Cancelled
                </button>
              </>
            )}
            {d.status === 'pipeline' && d.event_id && (
              <a className="btn pri" href={`/deals/${d.event_id}`}>
                Open in Deal Desk
              </a>
            )}
            {d.status !== 'open' && (
              <button className="btn" formAction={`/radar/dates/${d.id}/reopen`}>
                Reopen
              </button>
            )}
          </form>
        </Card>
        <Card title="Details" className="span-7">
          <form method="post" action={`/radar/dates/${d.id}/save`} className="form two">
            <label className="f">
              Artist
              <select className="in" name="artist_id" defaultValue={String(d.artist_id)}>
                {artists.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              Show date
              <input className="in" type="date" name="date" defaultValue={d.date} required />
            </label>
            <label className="f">
              City
              <input className="in" spellCheck={false} name="city" defaultValue={d.city} required />
            </label>
            <label className="f">
              State
              <input className="in" name="state" defaultValue={d.state} maxLength={2} />
            </label>
            <label className="f">
              Venue
              <input className="in" spellCheck={false} name="venue" defaultValue={d.venue} />
            </label>
            <label className="f">
              Found on
              <select className="in" name="source" defaultValue={d.source}>
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="f wide-field">
              Link
              <input className="in" type="url" name="url" defaultValue={d.url} placeholder="https://" />
            </label>
            <label className="f wide-field">
              Notes
              <textarea className="in" name="note" rows={3} defaultValue={d.note} />
            </label>
            <div className="form-end btns">
              <button className="btn pri" type="submit">
                Save
              </button>
              {d.url && (
                <a className="btn ghost" href={d.url} target="_blank" rel="noopener noreferrer">
                  Open link
                </a>
              )}
            </div>
          </form>
          <form method="post" action={`/radar/dates/${d.id}/delete`} className="mt">
            <button className="btn ghost sm" data-confirm="Delete this date? This can’t be undone. Use it for mistakes; use Pass for shows we’re skipping." data-confirm-ok="Delete" data-danger>
              Delete this date
            </button>
          </form>
        </Card>
      </div>
    </Shell>
  );
}
