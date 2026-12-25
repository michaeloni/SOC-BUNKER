// The site › a show › Cover: which photo is at the top of its page, and which part of it phones show.
// ?photo=12 tries another one. The slider is moved along by public/js/site-shows.js. Saves to /site/shows/[sid]/set-cover.

import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { CSSProperties } from 'react';
import { Shell } from '../../../../../components/Shell';
import { FlashBanner } from '../../../../../components/parts';
import { PageScript } from '../../../../../components/PageScript';
import { siteHelp } from '../../../../../components/site';
import { cf, pageTitle, takeFlash } from '../../../../../lib/session';
import { frame } from '../../../../../lib/frame';
import { mediaUrl } from '../../../../../lib/data/site';
import { coverOf, loadSiteShow } from '../../../../../lib/data/siteShows';
import { APP_VERSION } from '../../../../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Cover') };
}

/** The top of a show's page on a phone, width by height: the site gives it 74% of an iPhone's screen (390 × 844). */
const PHONE = 390 / (844 * 0.74);

type Props = { params: Promise<{ sid: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CoverPage({ params, searchParams }: Props) {
  const f = await frame('site');
  const { sid } = await params;
  if (!/^[0-9]+$/.test(sid)) notFound();
  const { env } = await cf();
  const [p, flash] = await Promise.all([loadSiteShow(env, Number(sid)), takeFlash()]);
  if (!p) notFound();
  const { s } = p;
  const photos = p.media.filter((m) => m.kind === 'photo' && m.state === 'ready');
  if (s.down_at || s.copying || !photos.length) redirect(`/site/shows/${s.id}`);
  const now = coverOf(p)!;
  const asked = Number((await searchParams).photo);
  const m = photos.find((x) => x.id === asked) ?? now;
  const shape = m.w! / m.h!;
  const sideways = shape > PHONE;
  const part = sideways ? PHONE / shape : shape / PHONE; // how much of the photo a phone shows
  const [x, y] = (m.id === now.id ? s.cover_focus : '').split(' ').map((v) => parseInt(v, 10));
  const at = (sideways ? x : y) || (m.id === now.id && s.cover_focus ? 0 : 50);
  return (
    <Shell {...f} title="Cover" nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / <a href={`/site/shows/${s.id}`}>{s.name}</a> / Cover
      </p>
      <FlashBanner flash={flash} />
      <form method="post" action={`/site/shows/${s.id}/set-cover`} className="card cover-form" key={m.id}>
        <input type="hidden" name="photo" value={m.id} />
        <input type="hidden" name="way" value={sideways ? 'x' : 'y'} />
        <div className="cover-pics" style={{ '--at': at, '--part': part, '--shape': shape } as CSSProperties} data-way={sideways ? 'x' : 'y'}>
          <figure className="cover-phone">
            <div data-cover-drag="">
              <img src={mediaUrl(m.id, '1280.jpg')} alt="" draggable={false} />
              <span />
            </div>
            <figcaption>Phones show the bright part</figcaption>
          </figure>
          <figure className="cover-wide">
            <img src={mediaUrl(m.id, '1280.jpg')} alt="" />
            <figcaption>On a computer</figcaption>
          </figure>
        </div>
        <label className="f cover-slide">
          {sideways ? 'Move it left or right' : 'Move it up or down'}
          <input type="range" name="at" min={0} max={100} defaultValue={at} key={`${m.id}-${at}`} />
        </label>
        <div className="btns">
          <button className="btn pri">{m.id === now.id && s.cover_id ? 'Save' : 'Make it the cover'}</button>
          <a className="btn ghost" href={`/site/shows/${s.id}`}>
            Cancel
          </a>
        </div>
      </form>
      <h3 className="grid-head">Pick another photo</h3>
      <ul className="media-grid">
        {photos.map((x) => (
          <li key={x.id}>
            <a href={`?photo=${x.id}`} className="media-tile" aria-current={x.id === m.id ? 'true' : undefined} aria-label={`Try ${x.file ?? x.name}`}>
              <img src={mediaUrl(x.id, '640.jpg')} alt="" loading="lazy" />
              {x.id === now.id && <span className="media-by">Cover now</span>}
            </a>
          </li>
        ))}
      </ul>
      <PageScript src="site-shows.js" version={APP_VERSION} />
    </Shell>
  );
}
