// The site: its shows, and the uploads that aren't in a show. Data: lib/data/siteShows.ts and lib/data/site.ts.
// The sending itself is public/js/site-upload.js, which also redraws #site-media while things are converting.

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { FlashBanner } from '../../components/parts';
import { PageScript } from '../../components/PageScript';
import { CopyForm, MediaTile, SendCard, ShowTile, siteHelp } from '../../components/site';
import { cf, pageTitle, takeFlash } from '../../lib/session';
import { frame } from '../../lib/frame';
import { clearOld } from '../../lib/saves/siteDown';
import { fmtBytes, loadUploads } from '../../lib/data/site';
import { prepareAll, type Draft } from '../../lib/data/sitePosts';
import { countDown, loadSiteShows } from '../../lib/data/siteShows';
import { APP_VERSION } from '../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('The site') };
}

const noteOf = (d?: Draft) => (!d ? undefined : !d.before ? 'Draft' : d.changes.length ? 'Changes not on the site' : undefined);

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SiteUploads({ searchParams }: Props) {
  const f = await frame('site');
  const { env } = await cf();
  await clearOld(env).catch((e) => console.error(e)); // what was taken down over 30 days ago
  const [d, { shows, toCopy }, down, drafts, flash] = await Promise.all([loadUploads(env, Number((await searchParams).show)), loadSiteShows(env.DB), countDown(env.DB), prepareAll(env), takeFlash()]);
  const copying = shows.filter((s) => s.copying);
  const busy = d.list.some((m) => m.state === 'queued' || m.state === 'working');
  return (
    <Shell {...f} title="The site" nav="site" help={siteHelp}>
      <FlashBanner flash={flash} />
      {(toCopy.length > 0 || copying.length > 0) && env.SITE && (
        <section className="card copy-in">
          {toCopy.length > 0 ? (
            <>
              <h3>Bring in what’s on the site</h3>
              <p>
                {toCopy.join(' and ')} {toCopy.length === 1 ? 'is' : 'are'} on sonsofcrisis.com but not in BUNKER yet. This copies the facts, credits, order, photos and clips. The site
                doesn’t change.
              </p>
              <form method="post" action="/site/shows/copy">
                <button className="btn pri">Copy {toCopy.length === 1 ? 'it' : 'them'} in</button>
              </form>
            </>
          ) : (
            <>
              <h3>Copying from the site</h3>
              {copying.map((s) => (
                <CopyForm key={s.id} id={s.id} name={s.name} done={s.n} />
              ))}
            </>
          )}
        </section>
      )}
      <div className="site-head">
        <h2>Shows</h2>
        <div className="btns">
          {down > 0 && (
            <a className="btn ghost" href="/site/down">
              Taken down ({down})
            </a>
          )}
          <a className="btn" href="/site/shows/new">
            Add a show
          </a>
        </div>
      </div>
      {shows.length === 0 ? (
        <p className="faint media-none">No shows here yet.</p>
      ) : (
        <ul className="site-shows">
          {shows.map((s) => (
            <ShowTile key={s.id} s={s} note={noteOf(drafts.get(s.id))} />
          ))}
        </ul>
      )}
      <div className="site-head">
        <h2>Not in a show</h2>
      </div>
      <SendCard on={!!env.SITE} />
      <section id="site-media" data-busy={busy && d.answering ? '' : undefined}>
        {busy && !d.answering && (
          <div className="flash flash-info">The converter isn’t answering right now. Everything you sent is safe and will be converted once it’s back.</div>
        )}
        {d.total === 0 ? (
          <p className="faint media-none">Nothing waiting. Send photos here if you don’t know the show yet, or open a show and send them straight there.</p>
        ) : (
          <>
            <p className="small faint media-count">
              {d.total} {d.total === 1 ? 'upload' : 'uploads'}. Open one to put it in a show.
            </p>
            <ul className="media-grid">
              {d.list.map((m) => (
                <MediaTile key={m.id} m={m} answering={d.answering} progress={d.progress.get(m.id)} />
              ))}
            </ul>
            {d.next && (
              <a className="btn mt" href={`/site?show=${d.next}`}>
                Show older
              </a>
            )}
          </>
        )}
      </section>
      {drafts.size > 0 && (
        <p className="small faint site-stored">
          What the site would get if you posted everything now: <a href="/site/files/public.json">the public file</a> and <a href="/site/files/press-kit.json">the press kit file</a>, the only one with
          turnout in it.
        </p>
      )}
      {d.bytes > 0 && <p className="small faint site-stored">{fmtBytes(d.bytes)} stored for the site, originals included.</p>}
      <PageScript src="site-shows.js" version={APP_VERSION} />
      <PageScript src="site-upload.js" version={APP_VERSION} />
    </Shell>
  );
}
