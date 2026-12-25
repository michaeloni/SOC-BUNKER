// The site › one photo or clip: look at the web copy, say who shot it, put it in a show, download the original,
// try again, take
// it down or bring it back; for a photo, make it the cover; for a clip, make it the main video.

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { FlashBanner, When } from '../../../components/parts';
import { PageScript } from '../../../components/PageScript';
import { daysText, downQuestion, siteHelp, stateText } from '../../../components/site';
import { cf, pageTitle, takeFlash } from '../../../lib/session';
import { frame } from '../../../lib/frame';
import { daysLeft, fmtBytes, fmtLength, loadMedia, mediaUrl } from '../../../lib/data/site';
import { fmtDate } from '../../../lib/format';
import { loadContactRefs } from '../../../lib/data/contacts';
import { getSiteShow, REEL } from '../../../lib/data/siteShows';
import { PeopleList } from '../../../components/contactLinks';
import { APP_VERSION } from '../../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('The site') };
}

export default async function OneUpload({ params }: { params: Promise<{ mid: string }> }) {
  const f = await frame('site');
  const { mid } = await params;
  if (!/^[0-9]+$/.test(mid)) notFound();
  const { env } = await cf();
  const [{ m, answering, progress }, flash] = await Promise.all([loadMedia(env, Number(mid)), takeFlash()]);
  if (!m) notFound();
  const what = m.kind === 'photo' ? 'photo' : 'clip';
  // The first shows' files were copied from the site, which only has the web copies.
  const copied = m.size === 0;
  const busy = m.state === 'queued' || m.state === 'working' || m.main_state === 'making';
  const [by, show, shows, credits, people] = await Promise.all([
    f.db.prepare('SELECT name FROM people WHERE email = ?').bind(m.added_by).first<{ name: string }>(),
    m.show_id ? getSiteShow(f.db, m.show_id) : null,
    f.db.prepare('SELECT id, name, date FROM site_shows WHERE down_at IS NULL ORDER BY date DESC, id DESC').all<{ id: number; name: string; date: string }>(),
    f.db.prepare('SELECT p.id, p.name FROM site_credits c JOIN contacts p ON p.id = c.contact_id WHERE c.media_id = ? ORDER BY c.rowid').bind(m.id).all<{ id: number; name: string }>(),
    loadContactRefs(f.db),
  ]);
  const isDown = !!m.down_at || !!show?.down_at;
  const ready = m.state === 'ready';
  const reel = m.file === REEL;
  const set = !!show && ready && !isDown && !show.copying; // it can be made the cover or main video, or taken down
  return (
    <Shell {...f} title="The site" nav="site" help={siteHelp}>
      <FlashBanner flash={flash} />
      <p className="crumbs">
        <a href="/site">The site</a> / {show && <a href={`/site/shows/${show.id}`}>{show.name}</a>}
        {show && ' / '}
        {m.file ?? m.name}
      </p>
      <section id="site-media" className="media-one" data-busy={busy && answering ? '' : undefined}>
        {m.state === 'ready' && (
          <div className="media-view">
            {m.kind === 'photo' ? (
              <img src={mediaUrl(m.id, '2048.jpg')} width={m.w!} height={m.h!} alt={m.name} />
            ) : (
              <video src={mediaUrl(m.id, 'clip.mp4')} poster={mediaUrl(m.id, 'poster.jpg')} width={m.w!} height={m.h!} controls playsInline preload="none" />
            )}
          </div>
        )}
        <div className="card media-facts">
          {m.state !== 'ready' && <p className={`strong${m.state === 'failed' ? ' neg' : ''}`}>{stateText(m, answering, progress.get(m.id))}</p>}
          {m.down_at && (
            <p>
              <b>Taken down</b>. It gets deleted for good in {daysText(daysLeft(m.down_at))}.
            </p>
          )}
          {!m.down_at && show?.down_at && <p>Its show is taken down.</p>}
          {m.main_state === 'making' && reel && <p>The main video. Its phone copy and loops are being made{progress.get(m.id) ? `, ${Math.round(progress.get(m.id)! * 100)}%` : ''}.</p>}
          {m.main_state === 'failed' && reel && <p className="strong neg">Its copies for the top of the page couldn’t be made</p>}
          {m.error && <p>{m.error}</p>}
          {m.state === 'uploading' && <p>It stopped partway. Pick the same file again and it carries on where it stopped.</p>}
          {busy && !answering && <p>The converter isn’t answering right now. {ready ? 'The copies will be made' : 'The original is safe, and it will be converted'} once it’s back.</p>}
          <dl>
            {m.state === 'ready' && (
              <div>
                <dt>For the site</dt>
                <dd>
                  {m.w} × {m.h}
                  {m.seconds != null && `, ${fmtLength(m.seconds)}`}, {fmtBytes(m.web_size!)}
                </dd>
              </div>
            )}
            <div>
              <dt>Original</dt>
              <dd>
                {copied ? `${m.name}. Not in BUNKER: this came from the site.` : `${m.from_w ? `${m.from_w} × ${m.from_h}, ` : ''}${fmtBytes(m.size)}`}
              </dd>
            </div>
            <div>
              <dt>{copied ? 'Copied in by' : 'Sent by'}</dt>
              <dd>
                {by?.name || m.added_by}, <When iso={m.added_at} />
              </dd>
            </div>
          </dl>
          {show && !isDown && (
            <form method="post" action={`/site/shows/${show.id}/credit`} className="one-line">
              <input type="hidden" name="m" value={m.id} />
              <input type="hidden" name="back" value="media" />
              <PeopleList id="credit-people" people={people} />
              <label className="f">
                Shot by
                <input className="in" name="name" list="credit-people" defaultValue={credits.results.map((x) => x.name).join(', ')} placeholder="Nobody credited yet" required spellCheck={false} autoComplete="off" />
              </label>
              <button className="btn">Save</button>
            </form>
          )}
          {!reel && !isDown && !show?.copying && shows.results.length > 0 && (
            <form method="post" action={`/site/${m.id}/move`} className="one-line">
              <label className="f">
                Show
                <select className="in" name="show" defaultValue={m.show_id ?? ''}>
                  <option value="">Not in a show</option>
                  {shows.results.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}, {fmtDate(s.date).replace(/^\w+, /, '')}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn">Move</button>
            </form>
          )}
          {set && m.kind === 'photo' && (
            <div className="btns">
              <a className="btn" href={`/site/shows/${show.id}/cover?photo=${m.id}`}>
                {show.cover_id === m.id ? 'It’s the cover: move it' : 'Make it the cover'}
              </a>
              <form method="post" action={`/site/${m.id}/background`}>
                <button className="btn">{show.background_id === m.id ? 'Take it off the Shows list' : 'Put it behind the Shows list'}</button>
              </form>
            </div>
          )}
          {set && m.kind === 'clip' && (
            <>
              <div className="btns">
                <form method="post" action={`/site/${m.id}/main`}>
                  <button className="btn">{reel ? 'Make it a normal clip' : 'Make it the main video'}</button>
                </form>
              </div>
              {copied && !reel && <p className="small faint">BUNKER only has the site’s copy of this clip. For the sharpest main video, send the original and choose that one.</p>}
            </>
          )}
          <div className="btns">
            {(m.state === 'failed' || (reel && m.main_state === 'failed' && !isDown)) && (
              <form method="post" action={`/site/${m.id}/retry`}>
                <button className="btn pri">Try again</button>
              </form>
            )}
            {m.state !== 'uploading' && !copied && (
              <a className="btn" href={mediaUrl(m.id, 'original')} download={m.name}>
                Download original
              </a>
            )}
            {m.down_at && !show?.down_at && (
              <form method="post" action={`/site/${m.id}/up`}>
                <button className="btn pri">Bring it back</button>
              </form>
            )}
            {set && (
              <form method="post" action={`/site/${m.id}/down`}>
                <button className="btn danger" data-confirm={downQuestion(reel ? 'the main video' : `this ${what}`, !!show.on_site)} data-confirm-ok="Take it down" data-danger="">
                  Take down
                </button>
              </form>
            )}
            {(!show || !ready || m.down_at) && !show?.down_at && (
              <form method="post" action={`/site/${m.id}/remove`}>
                <button
                  className="btn danger"
                  data-confirm={`${m.down_at ? 'Delete' : 'Remove'} this ${what} for good? ${copied ? 'Its copies are' : 'The original and its web copies are'} deleted from BUNKER. This can’t be undone.`}
                  data-confirm-ok={m.down_at ? 'Delete for good' : 'Remove'}
                  data-danger=""
                >
                  {m.down_at ? 'Delete for good' : 'Remove'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
      <PageScript src="site-upload.js" version={APP_VERSION} />
    </Shell>
  );
}
