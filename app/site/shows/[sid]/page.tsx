// The site › a show: its facts, who shot what, and its photos and clips in the order the site shows them.
// ?credit=all (or missing) turns the photos into boxes to tick, to say who shot them. Data: loadSiteShow().

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../../components/Shell';
import { Card, FlashBanner, When } from '../../../../components/parts';
import { PageScript } from '../../../../components/PageScript';
import { ContactLink, PeopleList } from '../../../../components/contactLinks';
import { CopyForm, countText, DraftCard, daysText, MediaTile, placeLine, SendCard, siteHelp } from '../../../../components/site';
import { cf, pageTitle, takeFlash } from '../../../../lib/session';
import { frame } from '../../../../lib/frame';
import { fmtDate } from '../../../../lib/format';
import { daysLeft, fmtLength, mediaUrl, type Media } from '../../../../lib/data/site';
import { loadContactRefs } from '../../../../lib/data/contacts';
import { countDown, coverOf, FIRST, gridOf, inPressKit, instagramLink, lineupOf, loadSiteShow, reelOf, shotBy, siteLink } from '../../../../lib/data/siteShows';
import { draftOf, toCheck } from '../../../../lib/data/sitePosts';
import { APP_VERSION } from '../../../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('The site') };
}

type Props = { params: Promise<{ sid: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SiteShowPage({ params, searchParams }: Props) {
  const f = await frame('site');
  const { sid } = await params;
  if (!/^[0-9]+$/.test(sid)) notFound();
  const { env } = await cf();
  const [p, people, taken, flash] = await Promise.all([loadSiteShow(env, Number(sid)), loadContactRefs(f.db), countDown(f.db, Number(sid)), takeFlash()]);
  if (!p) notFound();
  const { s, media, credits, host, answering, progress } = p;
  const asked = (await searchParams).credit;
  const isDown = !!s.down_at;
  const fixed = isDown || !!s.copying; // nothing can be moved or taken down
  const crediting = !!asked && media.length > 0 && !isDown;
  const who = shotBy(p);
  const has = new Set(credits.map((c) => c.media_id));
  const missing = media.filter((m) => !has.has(m.id));
  const cover = coverOf(p);
  const reel = reelOf(media);
  // The site shows the cover and the main video above the grid, so they don't use up one of the first 12.
  const grid = gridOf(p);
  const lineup = lineupOf(s);
  const making = reel?.main_state === 'making';
  const busy = making || media.some((m) => m.state === 'queued' || m.state === 'working');
  const tile = (m: Media) => <MediaTile key={m.id} m={m} answering={answering} progress={progress.get(m.id)} flag={has.has(m.id) ? undefined : 'No credit'} />;
  const numbers = [
    s.attendance != null && ['Turnout', `${s.attendance_est ? 'About ' : ''}${s.attendance.toLocaleString('en-US')}`],
    s.capacity != null && ['Capacity', s.capacity.toLocaleString('en-US')],
    s.tickets_sold != null && ['Tickets sold', s.tickets_sold.toLocaleString('en-US')],
  ].filter((x): x is [string, string] => !!x);

  return (
    <Shell {...f} title={s.name} nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / {s.name}
      </p>
      <FlashBanner flash={flash} />
      {s.down_at && (
        <section className="card is-down">
          <p>
            <b>This show is taken down</b>, <When iso={s.down_at} />. It gets deleted for good in {daysText(daysLeft(s.down_at))}.
          </p>
          <div className="btns">
            <form method="post" action={`/site/shows/${s.id}/up`}>
              <button className="btn pri">Bring it back</button>
            </form>
            <form method="post" action={`/site/shows/${s.id}/erase`}>
              <button className="btn danger" data-confirm={`Delete ${s.name} for good? Its facts, history, photos and clips go, originals included. This can’t be undone.`} data-confirm-ok="Delete for good" data-danger="">
                Delete for good
              </button>
            </form>
          </div>
        </section>
      )}
      {crediting ? (
        <form method="post" action={`/site/shows/${s.id}/credit`} id="credit">
          <PeopleList id="credit-people" people={people} />
          <div className="card credit-help">
            <p>Tick photos and clips, then say who shot them. It replaces the credit they have now.</p>
            <div className="btns">
              {missing.length > 0 && missing.length < media.length && (
                <button type="button" className="btn sm" data-tick="missing">
                  Tick those without a credit ({missing.length})
                </button>
              )}
              <button type="button" className="btn sm" data-tick="all">
                Tick all
              </button>
              <button type="button" className="btn sm" data-tick="none">
                Untick all
              </button>
              <button className="btn sm" name="clear" value="1">
                Take the credit off
              </button>
              <a className="btn sm ghost" href={`/site/shows/${s.id}`}>
                Cancel
              </a>
            </div>
          </div>
          <div className="card credit-bar">
            <label className="f">
              <span>
                Shot by<span data-picked="" aria-live="polite" />
              </span>
              <input className="in" name="name" list="credit-people" placeholder="Name" spellCheck={false} autoComplete="off" />
            </label>
            <label className="f">
              Instagram, if new
              <input className="in" name="instagram" placeholder="@handle" spellCheck={false} autoComplete="off" autoCapitalize="none" />
            </label>
            {/* Enter in a box presses this one, not “Take the credit off” above (site-shows.js). */}
            <button className="btn pri">Save</button>
          </div>
          <ul className="media-grid pick-grid">
            {media.map((m) => (
              <li key={m.id}>
                <label className="media-tile">
                  <input type="checkbox" name="m" value={m.id} defaultChecked={asked === 'missing' && !has.has(m.id)} data-missing={has.has(m.id) ? undefined : ''} aria-label={m.file ?? m.name} />
                  {m.state === 'ready' ? (
                    <img src={mediaUrl(m.id, m.kind === 'photo' ? '640.jpg' : 'poster.jpg')} alt="" loading="lazy" />
                  ) : (
                    <span className="media-wait">
                      <small>{m.name}</small>
                    </span>
                  )}
                  {m.seconds != null && <span className="media-len">{fmtLength(m.seconds)}</span>}
                  <span className="media-by">{credits.filter((c) => c.media_id === m.id).map((c) => c.name).join(', ') || 'No credit'}</span>
                </label>
              </li>
            ))}
          </ul>
        </form>
      ) : (
        <>
          <header className="show-top">
            {cover && <img src={mediaUrl(cover.id, '2048.jpg')} alt="" style={{ objectPosition: s.cover_focus || undefined }} />}
            <div className="card">
              <p className="strong">{fmtDate(s.date)}</p>
              {placeLine(s) && <p>{placeLine(s)}</p>}
              <p className="muted">
                Hosted by {s.own_show ? f.orgName : host ? <a href={`/contacts/${host.id}`}>{host.name}</a> : 'someone else, name missing'}
              </p>
              {s.note && <p>{s.note}</p>}
              <div className="btns">
                {!isDown && (
                  <a className="btn" href={`/site/shows/${s.id}/edit`}>
                    Edit facts
                  </a>
                )}
                {!fixed && cover && (
                  <a className="btn" href={`/site/shows/${s.id}/cover`}>
                    Change cover
                  </a>
                )}
                <a className="btn ghost" href={`/site/shows/${s.id}/history`}>
                  History
                </a>
                {!!s.on_site && (
                  <a className="btn ghost" href={siteLink(env, s)} target="_blank" rel="noopener">
                    See it on the site
                  </a>
                )}
              </div>
            </div>
          </header>
          {!!s.copying && (
            <section className="card copy-in">
              <CopyForm id={s.id} name="Copying from the site" done={media.length} />
            </section>
          )}
          {!fixed && <DraftCard s={s} draft={draftOf(p, f.orgName)} checks={toCheck(p)} />}
          <div className="show-cards">
            <Card title="Who shot it" id="site-credits">
              {who.length === 0 && <p className="muted">Nobody credited yet.</p>}
              <ul className="people-lines">
                {who.map((c) => (
                  <li key={c.id}>
                    <span>
                      <a href={`/contacts/${c.id}`}>{c.name}</a>
                      <small>{instagramLink(c.instagram) ? c.instagram.replace(/^https:\/\/(www\.)?/, '') : 'No Instagram in Contacts, so the name won’t be a link'}</small>
                    </span>
                    <span className="num muted">{c.files.length}</span>
                  </li>
                ))}
                {missing.length > 0 && !isDown && (
                  <li>
                    <a className="warn" href="?credit=missing">
                      Without a credit
                    </a>
                    <span className="num warn">{missing.length}</span>
                  </li>
                )}
              </ul>
              {media.length > 0 && !isDown && (
                <a className="btn sm mt" href="?credit=all">
                  Change credits
                </a>
              )}
            </Card>
            <Card title="Lineup">
              {lineup.length === 0 ? (
                <p className="muted">Nobody on it yet.</p>
              ) : (
                <ul className="lineup">
                  {lineup.map((n, i) => (
                    <li key={i}>
                      {people.some((x) => x.name.toLowerCase() === n.toLowerCase()) ? <ContactLink name={n} people={people} kind="artist" /> : n}
                    </li>
                  ))}
                  {!!s.lineup_more && <li className="muted">and more</li>}
                </ul>
              )}
            </Card>
            <Card title="Press kit only">
              {numbers.length === 0 ? (
                <p className="muted">No numbers added.</p>
              ) : (
                <dl className="kit-numbers">
                  {numbers.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd className="num">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="small faint">{inPressKit(s) ? 'This night is in the press kit.' : 'This night is left out of the press kit.'} Numbers never go on the public site.</p>
            </Card>
          </div>
          <div className="site-head">
            <h2>Photos and clips</h2>
            <span className="small faint" id="site-count">{countText(media.length)}</span>
          </div>
          {!isDown && <SendCard on={!!env.SITE} show={s.id} />}
          <section id="site-media" data-busy={busy && answering ? '' : undefined}>
            {busy && !answering && <div className="flash flash-info">The converter isn’t answering right now. Everything you sent is safe and will be converted once it’s back.</div>}
            {(cover || reel) && (
              <>
                <h3 className="grid-head">Top of the page</h3>
                <ul className="media-grid">
                  {cover && tile(cover)}
                  {reel && tile(reel)}
                </ul>
                {making && <p className="small muted under-grid">Making the main video’s copies{progress.get(reel.id) ? `, ${Math.round(progress.get(reel.id)! * 100)}%` : ''}. You don’t have to wait.</p>}
                {reel?.main_state === 'failed' && (
                  <p className="small neg under-grid">
                    The main video’s copies couldn’t be made. <a href={`/site/${reel.id}`}>Open it to try again</a>
                  </p>
                )}
              </>
            )}
            {grid.length > 0 && (
              <>
                <div className="grid-head with-btn">
                  <h3>{grid.length > FIRST ? `First ${FIRST}` : 'In order'}</h3>
                  {!fixed && grid.length > 1 && (
                    <a className="btn sm" href={`/site/shows/${s.id}/order`}>
                      Change the order
                    </a>
                  )}
                </div>
                <ul className="media-grid">{grid.slice(0, FIRST).map(tile)}</ul>
              </>
            )}
            {grid.length > FIRST && (
              <>
                <h3 className="grid-head">Behind “Show all”</h3>
                <ul className="media-grid">{grid.slice(FIRST).map(tile)}</ul>
              </>
            )}
          </section>
          {taken > 0 && !isDown && (
            <p className="small faint mt">
              <a href="/site/down">{taken === 1 ? '1 photo or clip is' : `${taken} photos and clips are`} taken down</a>
            </p>
          )}
          <p className="small faint mt">
            <a href={`/site/shows/${s.id}/show.json`}>Download this show as a file</a>, with its facts, credits, order and press kit numbers.
          </p>
        </>
      )}
      <PageScript src="site-shows.js" version={APP_VERSION} />
      {!crediting && <PageScript src="site-upload.js" version={APP_VERSION} />}
    </Shell>
  );
}
