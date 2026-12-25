// The site › a show › Preview: the show's page as sonsofcrisis.com draws it, from the file the site would get and
// nothing else, so something missing here would be missing there too. The look is copied from the site's drops/v2
// (Show in views.tsx, Feed in parts.tsx, v2.css); change it there first. ?all=1 is the site's "Show all".

import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { cf, pageTitle } from '../../../../../lib/session';
import { frame } from '../../../../../lib/frame';
import { mediaUrl } from '../../../../../lib/data/site';
import { draftOf } from '../../../../../lib/data/sitePosts';
import { filesOf, FIRST, loadSiteShow } from '../../../../../lib/data/siteShows';
import type { PostedCredit, PostedMedia } from '../../../../../lib/site/posted';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Preview') };
}

/** Our own artists: how the site writes them in a lineup, and their page there (LINEUP_NAMES in its drops/v2/content.ts). */
const ARTISTS: Record<string, [name: string, page: string]> = {
  oni: ['Oni', 'oni'],
  seventhwinterx: ['Seventhwinterx', 'seventhwinterx'],
  mercurimagic: ['mercurimagic', 'mercurimagic'],
  berry: ['Berry', 'berry'],
  'sunn magic': ['Sunn Magic', 'sunnmagic'],
};

type Row = { row: { m: PostedMedia; at: number; a: number }[]; sum: number; full: boolean };

/** The site's layOut(): rows of equal height, `max` times as wide as they're high. */
function layOut(shots: PostedMedia[], max: number): Row[] {
  const rows: Row[] = [];
  let row: Row['row'] = [];
  let sum = 0;
  shots.forEach((m, at) => {
    const a = m.w / m.h;
    row.push({ m, at, a });
    sum += a;
    if (sum >= max * 0.62) {
      rows.push({ row, sum, full: true });
      row = [];
      sum = 0;
    }
  });
  if (row.length) {
    const last = rows.at(-1);
    if (last && last.sum + sum <= max * 1.4) {
      last.row.push(...row);
      last.sum += sum;
    } else rows.push({ row, sum: Math.max(sum, max * 0.7), full: false });
  }
  return rows;
}

/** The site writes dates without the weekday. */
const fmtDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const Linked = ({ name, link }: PostedCredit) => (link ? <a href={link} target="_blank" rel="noreferrer">{name}</a> : <>{name}</>);

type Props = { params: Promise<{ sid: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PreviewPage({ params, searchParams }: Props) {
  const f = await frame('site');
  const { sid } = await params;
  if (!/^[0-9]+$/.test(sid)) notFound();
  const { env } = await cf();
  const p = await loadSiteShow(env, Number(sid));
  if (!p || p.s.down_at) notFound();
  const { show } = draftOf(p, f.orgName).now;
  const all = !!(await searchParams).all;

  // The site's file names (sizes/1280/05.jpg), as the copies BUNKER has.
  const copies = new Map<string, string>();
  for (const m of p.media) if (m.file) for (const [from, to] of filesOf(m.file)) copies.set(from, mediaUrl(m.id, to));
  const url = (file: string) => copies.get(file)!;
  const photo = (file: string, sizes: string, extra: { alt?: string; lazy?: boolean; className?: string } = {}) => {
    const n = /(\d+)\.jpg$/.exec(file)![1];
    const [small, medium] = [url(`sizes/640/${n}.jpg`), url(`sizes/1280/${n}.jpg`)];
    return <img className={extra.className} loading={extra.lazy ? 'lazy' : undefined} decoding="async" sizes={sizes} srcSet={`${small} 640w, ${medium} 1280w${extra.lazy ? '' : `, ${url(file)} 2048w`}`} src={medium} alt={extra.alt ?? ''} />;
  };
  const still = (m: PostedMedia) => (
    <>
      <img src={url(m.still!)} alt="" loading="lazy" decoding="async" />
      <span className="pv-mono">Play{m.seconds ? ` ${mmss(m.seconds)}` : ''}</span>
    </>
  );
  const feed = (shots: PostedMedia[], max: number, className: string) => (
    <div className={`pv-feed ${className}`}>
      {layOut(shots, max).map(({ row, sum, full }) => (
        <div className="pv-row" key={row[0].at}>
          {row.map(({ m, a }) => (
            <a key={m.file} href={url(m.file)} target="_blank" className="pv-it" style={{ flex: `${a} 1 0`, aspectRatio: a }} aria-label={`${m.kind === 'photo' ? 'Photo' : 'Video'} ${m.file}${m.credit ? `, shot by ${m.credit.name}` : ''}`}>
              {m.kind === 'photo' ? photo(m.file, `${Math.ceil((a / sum) * 100)}vw`, { lazy: true }) : still(m)}
            </a>
          ))}
          {!full && <i style={{ flex: `${sum - row.reduce((t, { a }) => t + a, 0)} 1 0` }} />}
        </div>
      ))}
    </div>
  );

  const fact = (label: string, value: ReactNode) =>
    value && (
      <div>
        <dt className="pv-mono">{label}</dt>
        <dd>{value}</dd>
      </div>
    );
  const reel = show.media.find((m) => m.kind === 'reel');
  const shots = show.media.filter((m) => m.kind !== 'reel' && m.file !== show.cover);
  const shown = all ? shots : shots.slice(0, FIRST);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });

  return (
    <div className="pv">
      <div className="pv-bar">
        <p>
          <b>Preview</b> <span>Owners only</span>
        </p>
        <a className="btn sm" href={`/site/shows/${p.s.id}`}>
          Back to BUNKER
        </a>
      </div>
      <main>
        <div className={`pv-hero${show.cover ? '' : ' bare'}`} style={show.coverFocus ? ({ '--focus': show.coverFocus } as CSSProperties) : undefined}>
          {show.cover && photo(show.cover, '100vw', { alt: `${show.name}, ${fmtDate(show.date)}` })}
        </div>
        <div className="pv-sheet">
          <h1>{show.name}</h1>
          <dl>
            {fact('Date', fmtDate(show.date))}
            {fact('Venue', show.venue)}
            {fact('City', show.city)}
            {fact('Hosted by', show.host.name && <Linked {...show.host} />)}
          </dl>
          {show.ticketsUrl && show.date >= today && (
            <a className="pv-tix pv-mono" href={show.ticketsUrl} target="_blank" rel="noreferrer">
              Tickets
            </a>
          )}
          {show.note && <p className="pv-wide">{show.note}</p>}
          {show.lineup.length > 0 && (
            <div className="pv-wide">
              <h2 className="pv-mono">Lineup</h2>
              <ul>
                {show.lineup.map((n, i) => {
                  const ours = ARTISTS[n.toLowerCase()];
                  return <li key={i}>{ours ? <Linked name={ours[0]} link={`${env.SITE_URL}/${ours[1]}`} /> : n}</li>;
                })}
                {show.lineupMore && <li>and more</li>}
              </ul>
            </div>
          )}
          {show.shotBy.length > 0 && (
            <div className="pv-wide">
              <h2 className="pv-mono">Shot by</h2>
              <ul>
                {show.shotBy.map((c) => (
                  <li key={c.name}>
                    <Linked {...c} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {reel && (
          <a className="pv-reel" href={url(reel.file)} target="_blank" aria-label="Watch the full video">
            {still(reel)}
          </a>
        )}
        {feed(shown, 1.6, 'on-phone')}
        {feed(shown, 3.6, 'on-wide')}
        {shown.length < shots.length && (
          <a className="pv-more pv-mono" href="?all=1">
            Show all {shots.length}
          </a>
        )}
      </main>
    </div>
  );
}
