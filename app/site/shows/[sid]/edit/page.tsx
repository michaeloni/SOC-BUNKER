// The site › a show › Edit facts. The form posts to /site/shows/[sid]/save.

import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Shell } from '../../../../../components/Shell';
import { Card, FlashBanner } from '../../../../../components/parts';
import { downQuestion, ShowForm, siteHelp } from '../../../../../components/site';
import { frame } from '../../../../../lib/frame';
import { pageTitle, takeFlash } from '../../../../../lib/session';
import { loadContactRefs } from '../../../../../lib/data/contacts';
import { getSiteShow, lineupOf, loadDealShows } from '../../../../../lib/data/siteShows';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Edit a show') };
}

export default async function EditSiteShow({ params }: { params: Promise<{ sid: string }> }) {
  const { db, ...f } = await frame('site');
  const { sid } = await params;
  const s = /^[0-9]+$/.test(sid) ? await getSiteShow(db, Number(sid)) : null;
  if (!s) notFound();
  if (s.down_at) redirect(`/site/shows/${s.id}`);
  const [people, deals, host, files, flash] = await Promise.all([
    loadContactRefs(db),
    loadDealShows(db, s.event_id),
    s.host_id ? db.prepare('SELECT name FROM contacts WHERE id = ?').bind(s.host_id).first<{ name: string }>() : null,
    db.prepare('SELECT COUNT(*) AS n FROM site_media WHERE show_id = ?').bind(s.id).first<{ n: number }>(),
    takeFlash(),
  ]);
  return (
    <Shell {...f} title="Edit show" nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / <a href={`/site/shows/${s.id}`}>{s.name}</a> / Edit
      </p>
      <FlashBanner flash={flash} />
      <Card>
        <ShowForm x={{ ...s, lineup: lineupOf(s), host: host?.name }} action={`/site/shows/${s.id}/save`} submit="Save" people={people} deals={deals} orgName={f.orgName} />
      </Card>
      {(!!s.on_site || !!files?.n) && !s.copying && (
        <form method="post" action={`/site/shows/${s.id}/down`} className="mt">
          <button className="btn danger" data-confirm={downQuestion(`${s.name} and all its photos and clips`, !!s.on_site)} data-confirm-ok="Take it down" data-danger="">
            Take this show down
          </button>
        </form>
      )}
      {!s.on_site && files?.n === 0 && (
        <form method="post" action={`/site/shows/${s.id}/remove`} className="mt">
          <button className="btn danger" data-confirm={`Delete ${s.name}? It has no photos or clips, so only its facts go.`} data-confirm-ok="Delete" data-danger="">
            Delete this show
          </button>
        </form>
      )}
    </Shell>
  );
}
