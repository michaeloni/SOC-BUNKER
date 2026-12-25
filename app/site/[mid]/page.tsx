// The site › one photo or clip: look at the web copy, download the original, try again, remove.

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { FlashBanner, When } from '../../../components/parts';
import { PageScript } from '../../../components/PageScript';
import { siteHelp, stateText } from '../../../components/site';
import { cf, pageTitle, takeFlash } from '../../../lib/session';
import { frame } from '../../../lib/frame';
import { fmtBytes, fmtLength, loadMedia, mediaUrl } from '../../../lib/data/site';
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
  const busy = m.state === 'queued' || m.state === 'working';
  const by = await f.db.prepare('SELECT name FROM people WHERE email = ?').bind(m.added_by).first<{ name: string }>();
  return (
    <Shell {...f} title="The site" nav="site" help={siteHelp}>
      <FlashBanner flash={flash} />
      <p className="crumbs">
        <a href="/site">Uploads</a> · {m.name}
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
          {m.error && <p>{m.error}</p>}
          {m.state === 'uploading' && <p>It stopped partway. Pick the same file again on the Uploads page and it carries on where it stopped.</p>}
          {busy && !answering && <p>The converter isn’t answering right now. The original is safe, and it will be converted once it’s back.</p>}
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
                {m.from_w ? `${m.from_w} × ${m.from_h}, ` : ''}
                {fmtBytes(m.size)}
              </dd>
            </div>
            <div>
              <dt>Sent by</dt>
              <dd>
                {by?.name || m.added_by}, <When iso={m.added_at} />
              </dd>
            </div>
          </dl>
          <div className="btns">
            {m.state === 'failed' && (
              <form method="post" action={`/site/${m.id}/retry`}>
                <button className="btn pri">Try again</button>
              </form>
            )}
            {m.state !== 'uploading' && (
              <a className="btn" href={mediaUrl(m.id, 'original')} download={m.name}>
                Download original
              </a>
            )}
            <form method="post" action={`/site/${m.id}/remove`}>
              <button className="btn danger" data-confirm={`Remove this ${what}? The original and its web copies are deleted from BUNKER for good.`} data-confirm-ok="Remove" data-danger="">
                Remove
              </button>
            </form>
          </div>
        </div>
      </section>
      <PageScript src="site-upload.js" version={APP_VERSION} />
    </Shell>
  );
}
