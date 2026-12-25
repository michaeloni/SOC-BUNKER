// The site › Taken down: shows, photos and clips that were taken off, kept 30 days. Bring one back, or delete it for good.

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Shell } from '../../../components/Shell';
import { FlashBanner, When } from '../../../components/parts';
import { countText, daysText, siteHelp } from '../../../components/site';
import { cf, pageTitle, takeFlash } from '../../../lib/session';
import { frame } from '../../../lib/frame';
import { DOWN_DAYS, daysLeft, mediaUrl } from '../../../lib/data/site';
import { loadDown, REEL } from '../../../lib/data/siteShows';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Taken down') };
}

function Row(p: { href: string; pic: string | null; title: string; under: string; by: string; at: string; up: string; erase: string; ask: string }): ReactNode {
  return (
    <li>
      <a href={p.href} className="down-pic" tabIndex={-1} aria-hidden="true">
        {p.pic && <img src={p.pic} alt="" loading="lazy" />}
      </a>
      <div>
        <a href={p.href}>{p.title}</a>
        <small>{p.under}</small>
        <small>
          Taken down by {p.by}, <When iso={p.at} />. Deleted in {daysText(daysLeft(p.at))}.
        </small>
      </div>
      <div className="btns">
        <form method="post" action={p.up}>
          <input type="hidden" name="back" value="down" />
          <button className="btn sm">Bring back</button>
        </form>
        <form method="post" action={p.erase}>
          <input type="hidden" name="back" value="down" />
          <button className="btn sm danger" data-confirm={p.ask} data-confirm-ok="Delete for good" data-danger="">
            Delete for good
          </button>
        </form>
      </div>
    </li>
  );
}

export default async function DownPage() {
  const f = await frame('site');
  const { env } = await cf();
  const [{ shows, media }, flash] = await Promise.all([loadDown(env.DB), takeFlash()]);
  return (
    <Shell {...f} title="Taken down" nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / Taken down
      </p>
      <FlashBanner flash={flash} />
      <p className="muted">Kept for {DOWN_DAYS} days in case it was a mistake, then deleted for good.</p>
      {shows.length + media.length === 0 && <p className="faint">Nothing is taken down.</p>}
      {shows.length > 0 && (
        <>
          <h3 className="grid-head">Shows</h3>
          <ul className="card down-list">
            {shows.map((s) => (
              <Row
                key={s.id}
                href={`/site/shows/${s.id}`}
                pic={s.cover_id ? mediaUrl(s.cover_id, '640.jpg') : null}
                title={s.name}
                under={countText(s.n)}
                by={s.by}
                at={s.down_at!}
                up={`/site/shows/${s.id}/up`}
                erase={`/site/shows/${s.id}/erase`}
                ask={`Delete ${s.name} for good? Its facts, history, photos and clips go, originals included. This can’t be undone.`}
              />
            ))}
          </ul>
        </>
      )}
      {media.length > 0 && (
        <>
          <h3 className="grid-head">Photos and clips</h3>
          <ul className="card down-list">
            {media.map((m) => (
              <Row
                key={m.id}
                href={`/site/${m.id}`}
                pic={mediaUrl(m.id, m.kind === 'photo' ? '640.jpg' : 'poster.jpg')}
                title={m.file === REEL ? 'Main video' : (m.file ?? m.name)}
                under={m.show}
                by={m.by}
                at={m.down_at!}
                up={`/site/${m.id}/up`}
                erase={`/site/${m.id}/remove`}
                ask={`Delete this ${m.kind} for good? ${m.size ? 'The original goes too.' : 'BUNKER’s copies go.'} This can’t be undone.`}
              />
            ))}
          </ul>
        </>
      )}
    </Shell>
  );
}
