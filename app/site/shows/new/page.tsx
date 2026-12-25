// The site › Add a show. ?event= starts from a Deal Desk show. The form posts to /site/shows/add.

import type { Metadata } from 'next';
import * as M from '../../../../public/js/dealmath.js';
import { Shell } from '../../../../components/Shell';
import { Card, FlashBanner } from '../../../../components/parts';
import { splitNames } from '../../../../components/contactLinks';
import { ShowForm, siteHelp } from '../../../../components/site';
import { frame } from '../../../../lib/frame';
import { fmtDate } from '../../../../lib/format';
import { pageTitle, takeFlash } from '../../../../lib/session';
import { loadContactRefs } from '../../../../lib/data/contacts';
import { loadDealShows } from '../../../../lib/data/siteShows';
import { unpack, type EventRow } from '../../../../lib/deals/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Add a show') };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewSiteShow({ searchParams }: Props) {
  const { db, ...f } = await frame('site');
  const event = Number((await searchParams).event) || 0;
  const [people, deals, flash] = await Promise.all([loadContactRefs(db), loadDealShows(db), takeFlash()]);
  const e = deals.some((d) => d.id === event) ? await db.prepare('SELECT * FROM events WHERE id = ?').bind(event).first<EventRow>() : null;
  const acts = e ? (M.artistsOf(unpack(e)) as { name: string }[]).map((a) => a.name.trim()).filter(Boolean) : [];
  const more = e ? splitNames(e.lineup).filter((n) => !acts.some((a) => a.toLowerCase() === n.toLowerCase())) : [];
  const x = e
    ? { name: e.name, date: e.date ?? '', venue: e.venue_name, city: e.city, own_show: 1, event_id: e.id, lineup: [...acts, ...more] }
    : { lineup: [] };
  return (
    <Shell {...f} title="Add a show" nav="site" help={siteHelp}>
      <p className="crumbs">
        <a href="/site">The site</a> / New show
      </p>
      <FlashBanner flash={flash} />
      {deals.length > 0 && (
        <form method="get" action="/site/shows/new" className="card start-from">
          <label className="f">
            Start from a Deal Desk show
            <select className="in" name="event" defaultValue={e?.id ?? ''}>
              <option value="">None, I’ll fill it in</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name || 'Untitled show'}
                  {d.date && `, ${fmtDate(d.date)}`}
                </option>
              ))}
            </select>
          </label>
          <button className="btn">Fill in</button>
        </form>
      )}
      <Card>
        {/* A new key per start, so the boxes take the new values. */}
        <ShowForm key={event} x={x} action="/site/shows/add" submit="Save as a draft" people={people} deals={deals} orgName={f.orgName} />
      </Card>
    </Shell>
  );
}
