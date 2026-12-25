// The site › uploads: send photos and clips, and see them once converted. Data: loadUploads() in lib/data/site.ts.
// The sending itself is public/js/site-upload.js, which also redraws #site-media while things are converting.

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { FlashBanner } from '../../components/parts';
import { PageScript } from '../../components/PageScript';
import { MediaTile, siteHelp } from '../../components/site';
import { cf, pageTitle, takeFlash } from '../../lib/session';
import { frame } from '../../lib/frame';
import { fmtBytes, loadUploads } from '../../lib/data/site';
import { APP_VERSION } from '../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('The site') };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SiteUploads({ searchParams }: Props) {
  const f = await frame('site');
  const { env } = await cf();
  const [d, flash] = await Promise.all([loadUploads(env, Number((await searchParams).show)), takeFlash()]);
  const busy = d.list.some((m) => m.state === 'queued' || m.state === 'working');
  return (
    <Shell {...f} title="The site" nav="site" help={siteHelp}>
      <FlashBanner flash={flash} />
      {env.SITE ? (
        <section className="card send" id="send">
          <div className="send-pick">
            <label className="btn pri">
              <input type="file" multiple accept="image/*,video/*,.heic,.heif,.mov" className="visually-hidden" id="send-files" />
              Add photos and clips
            </label>
            <p className="small muted">Photos up to 100 MB, clips up to 4 GB.</p>
          </div>
          {/* Filled in by site-upload.js; innerHTML keeps React from checking it. */}
          <div className="send-now" id="send-now" aria-live="polite" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
        </section>
      ) : (
        <div className="flash flash-info">Storage for the site isn’t switched on yet. The steps are in the owner’s handbook, “Switch on The site”.</div>
      )}
      <section id="site-media" data-busy={busy && d.answering ? '' : undefined}>
        {busy && !d.answering && (
          <div className="flash flash-info">The converter isn’t answering right now. Everything you sent is safe and will be converted once it’s back.</div>
        )}
        {d.total === 0 ? (
          <p className="faint media-none">Nothing here yet. What you send shows up here.</p>
        ) : (
          <>
            <p className="small faint media-count">
              {d.total} {d.total === 1 ? 'upload' : 'uploads'}
              {d.bytes > 0 && `, ${fmtBytes(d.bytes)} stored`}. Not on the site yet.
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
      <PageScript src="site-upload.js" version={APP_VERSION} />
    </Shell>
  );
}
