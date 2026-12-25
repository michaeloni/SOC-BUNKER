// The site › a show › History: who changed what and when, newest first, each with Undo while it can still be undone.

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../../../components/Shell';
import { FlashBanner, When } from '../../../../../components/parts';
import { siteHelp } from '../../../../../components/site';
import { pageTitle, takeFlash } from '../../../../../lib/session';
import { frame } from '../../../../../lib/frame';
import { fmtDate } from '../../../../../lib/format';
import { mediaUrl, type Media } from '../../../../../lib/data/site';
import { FACTS, loadHistory, type Patch } from '../../../../../lib/data/siteHistory';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('History') };
}

const PAGE = 50;
const PICS = 5;
const WHY = { changed: 'Changed again since', gone: 'Deleted or moved since', down: '' };

/** "Venue: 21st Street Co-op, was Co-op" for each fact that has a plain value. */
function facts(show: Patch['show']) {
  const word = (k: string, v: unknown) => {
    if (k === 'press_kit') return v == null ? 'only if we hosted it' : v ? 'yes' : 'no';
    if (k === 'date') return fmtDate(String(v));
    if (typeof v === 'number') return v.toLocaleString('en-US');
    return v ? String(v) : 'empty';
  };
  const out: string[] = [];
  for (const [k, [before, after]] of Object.entries(show ?? {})) {
    const name = FACTS[k];
    if (!name || ['own_show', 'host_id', 'event_id', 'attendance_est', 'lineup_more'].includes(k)) continue;
    const title = name[0].toUpperCase() + name.slice(1);
    if (k === 'lineup') {
      const [a, b]: string[][] = [JSON.parse(String(before)), JSON.parse(String(after))];
      const [on, off] = [b.filter((x) => !a.includes(x)), a.filter((x) => !b.includes(x))];
      if (on.length) out.push(`On the lineup: ${on.join(', ')}`);
      if (off.length) out.push(`Off the lineup: ${off.join(', ')}`);
      if (!on.length && !off.length) out.push('Lineup in another order');
    } else out.push(`${title}: ${word(k, after)} (was ${word(k, before)})`);
  }
  return out;
}

const pics = (p: Patch | null, media: Map<number, Media>) =>
  [...new Set([...Object.keys(p?.media ?? {}).reverse(), ...Object.keys(p?.credits ?? {}), ...(['cover_id', 'background_id'] as const).map((k) => p?.show?.[k]?.[1])].map(Number))]
    .map((id) => media.get(id))
    .filter((m): m is Media => m?.state === 'ready');

type Props = { params: Promise<{ sid: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function HistoryPage({ params, searchParams }: Props) {
  const { db, ...f } = await frame('site');
  const { sid } = await params;
  if (!/^[0-9]+$/.test(sid)) notFound();
  const show = Math.min(1000, Math.max(PAGE, Number((await searchParams).show) || 0));
  const [h, flash] = await Promise.all([loadHistory(db, Number(sid), show), takeFlash()]);
  if (!h) notFound();
  const { s, changes, media, more } = h;
  return (
    <Shell {...f} title="History" nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / <a href={`/site/shows/${s.id}`}>{s.name}</a> / History
      </p>
      <FlashBanner flash={flash} />
      {changes.length === 0 && <p className="faint">Nothing has changed yet.</p>}
      <ol className="card history">
        {changes.map((x) => {
          const all = pics(x.patch, media);
          return (
            <li key={x.id} className={x.undone_at ? 'undone' : undefined}>
              <div>
                <p>
                  <b>{x.actor === 'system' ? 'BUNKER' : x.by || x.actor}</b> {x.what.replace(/^(Undid|Did again): /, (w) => w.toLowerCase())}
                </p>
                {facts(x.patch?.show).map((t) => (
                  <small key={t}>{t}</small>
                ))}
                <small className="faint">
                  <When iso={x.at} />
                  {x.undone_at ? ', undone' : ''}
                </small>
                {all.length > 0 && (
                  <span className="history-pics">
                    {all.slice(0, PICS).map((m) => (
                      <a key={m.id} href={`/site/${m.id}`} aria-label={`Open ${m.file ?? m.name}`}>
                        <img src={mediaUrl(m.id, m.kind === 'photo' ? '640.jpg' : 'poster.jpg')} alt="" loading="lazy" />
                      </a>
                    ))}
                    {all.length > PICS && <small>and {all.length - PICS} more</small>}
                  </span>
                )}
              </div>
              {x.can ? (
                <form method="post" action={`/site/shows/${s.id}/undo`}>
                  <input type="hidden" name="change" value={x.id} />
                  <input type="hidden" name="back" value="history" />
                  <button className="btn sm">{x.what.startsWith('Undid: ') ? 'Do it again' : 'Undo'}</button>
                </form>
              ) : (
                x.why && WHY[x.why] && <small className="faint">{WHY[x.why]}</small>
              )}
            </li>
          );
        })}
      </ol>
      {more && (
        <a className="btn mt" href={`?show=${show + PAGE}`}>
          Show older
        </a>
      )}
    </Shell>
  );
}
