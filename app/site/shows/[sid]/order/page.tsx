// The site › a show › Change the order. Drag the photos and clips (public/js/site-order.js), then save: the form posts
// the whole order to /site/shows/[sid]/reorder. The cover and main video aren't here; they sit above the grid.

import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Shell } from '../../../../../components/Shell';
import { FlashBanner } from '../../../../../components/parts';
import { PageScript } from '../../../../../components/PageScript';
import { siteHelp } from '../../../../../components/site';
import { cf, pageTitle, takeFlash } from '../../../../../lib/session';
import { frame } from '../../../../../lib/frame';
import { fmtLength, mediaUrl } from '../../../../../lib/data/site';
import { FIRST, gridOf, loadSiteShow } from '../../../../../lib/data/siteShows';
import { APP_VERSION } from '../../../../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Change the order') };
}

export default async function OrderPage({ params }: { params: Promise<{ sid: string }> }) {
  const f = await frame('site');
  const { sid } = await params;
  if (!/^[0-9]+$/.test(sid)) notFound();
  const { env } = await cf();
  const [p, flash] = await Promise.all([loadSiteShow(env, Number(sid)), takeFlash()]);
  if (!p) notFound();
  const { s } = p;
  const grid = gridOf(p);
  if (s.down_at || s.copying || grid.length < 2) redirect(`/site/shows/${s.id}`);
  const ids = grid.map((m) => m.id).join(',');
  const kinds = { photo: 0, clip: 0 };
  return (
    <Shell {...f} title="Change the order" nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / <a href={`/site/shows/${s.id}`}>{s.name}</a> / Order
      </p>
      <FlashBanner flash={flash} />
      <form method="post" action={`/site/shows/${s.id}/reorder`} id="order-form">
        <input type="hidden" name="was" value={ids} />
        <input type="hidden" name="order" defaultValue={ids} />
        <p className="order-how">
          <span className="by-mouse">Drag to move. Or click one to pick it, and use the buttons below.</span>
          <span className="by-touch">Drag by the corner handle, or hold a photo and drag. Tap one for more ways to move it.</span>{' '}
          {grid.length > FIRST && `The first ${FIRST} show when the page opens; the rest wait behind “Show all”.`}
        </p>
        <ol className="media-grid order-grid" id="order" data-first={FIRST}>
          {grid.map((m, i) => {
            const name = `${m.kind === 'photo' ? 'Photo' : 'Clip'} ${/\/(\d+)\./.exec(m.file ?? '')?.[1] ?? ++kinds[m.kind]}`;
            return (
              <li key={m.id} data-id={m.id} data-name={name}>
                <button type="button" className="media-tile" aria-pressed="false" aria-describedby="order-keys">
                  {m.state === 'ready' ? (
                    <img src={mediaUrl(m.id, m.kind === 'photo' ? '640.jpg' : 'poster.jpg')} alt={name} draggable={false} loading="lazy" />
                  ) : (
                    <span className="media-wait">
                      <small>{m.name}</small>
                    </span>
                  )}
                  <span className="order-n">{i + 1}</span>
                  {m.seconds != null && <span className="media-len">{fmtLength(m.seconds)}</span>}
                </button>
                <span className="order-grip" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M6 9h12M6 15h12" />
                  </svg>
                </span>
              </li>
            );
          })}
        </ol>
        <p className="visually-hidden" id="order-keys">
          Press Space to pick it up, the arrow keys to move it, Space to put it down, Escape to put it back.
        </p>
        <p className="visually-hidden" id="order-say" aria-live="assertive" />
        <div className="order-bar">
          <div className="order-move" hidden>
            <b data-move-name="" />
            <button type="button" className="btn sm" data-move="first">
              To the front
            </button>
            <button type="button" className="btn sm" data-move="-1" aria-label="One earlier">
              Earlier
            </button>
            <button type="button" className="btn sm" data-move="1" aria-label="One later">
              Later
            </button>
            <label>
              Place
              <input className="in num" inputMode="numeric" data-move-to="" autoComplete="off" />
            </label>
          </div>
          <div className="order-save">
            <span className="small muted" data-order-state="">
              No changes
            </span>
            <a className="btn ghost" href={`/site/shows/${s.id}`}>
              Cancel
            </a>
            <button className="btn pri">Save order</button>
          </div>
        </div>
      </form>
      <PageScript src="site-order.js" version={APP_VERSION} />
    </Shell>
  );
}
