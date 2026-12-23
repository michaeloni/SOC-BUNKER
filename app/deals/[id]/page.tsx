// One event in the Deal Desk: Offer, Settlement, Pool and backers, Offer letter and Statements.
// The editor is React markup written out as plain HTML (components/deals/island.tsx) because
// public/js/deals.js drives it in the browser. Saves are route files under this tool (lib/saves).

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { FlashBanner } from '../../../components/parts';
import { ShowTrail } from '../../../components/trail';
import { Editor, type View } from '../../../components/deals/editor';
import { LetterDoc, StatementsDoc } from '../../../components/deals/print';
import { Island } from '../../../components/deals/island';
import { DealsScript } from '../../../components/deals/DealsScript';
import { cf, getMode, pageTitle, requireCap, takeFlash } from '../../../lib/session';
import { loadTrail } from '../../../lib/data/shows';
import { getDeal } from '../../../lib/deals/store';
import { loadArtistNames, loadContactRefs, loadCovers, loadDealLookup } from '../../../lib/data/contacts';
import { APP_VERSION } from '../../../lib/whats-new';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string | string[] }> };
const VIEWS: View[] = ['offer', 'settle', 'backers', 'letter', 'statements'];

const help = {
  title: 'Deal Desk',
  guide: '/help/deal-desk/build-an-offer',
  body: (
    <>
      <p>
        <b>Offer</b>: the show, the venue, the tickets and the artist deal. The numbers at the top update as you type.
      </p>
      <p>
        <b>Settlement</b>: on the night, enter tickets sold and what each cost really was. It tells you what to pay the
        artist and who gets what.
      </p>
      <p>
        <b>SOC Fund and backers</b>: who puts money in and what they get back. Each backer can have their own deal.
      </p>
      <p>
        Nothing is saved until you press <b>Save</b>. <b>Lock offer</b> freezes the deal terms once the artist agrees.
      </p>
      <p>
        <a href="/help/deal-desk/health-checks">What the health checks mean</a> ·{' '}
        <a href="/help/deal-desk/math">How the math works</a>
      </p>
    </>
  ),
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // No notFound() here: the page itself sends people to "Not here".
  const { id } = await params;
  await requireCap('tools'); // the name is only for people who may see it
  const { env } = await cf();
  const d = /^[0-9]+$/.test(id) ? await env.DB.prepare('SELECT name FROM events WHERE id = ?').bind(Number(id)).first<{ name: string }>() : null;
  return { title: await pageTitle(d ? d.name || 'Untitled event' : 'Not here') };
}

export default async function DealPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) notFound();
  const q = await searchParams;
  const [user, mode, { env }, flash] = await Promise.all([requireCap('tools'), getMode(), cf(), takeFlash()]);
  const d = await getDeal(env.DB, Number(id));
  if (!d) notFound();
  const view = (VIEWS.includes(q.view as View) ? q.view : 'offer') as View;
  const [trail, people, covers, lookup, artistNames] = await Promise.all([loadTrail(env.DB, d.id, 'deal'), loadContactRefs(env.DB), loadCovers(env.DB, d.artist.trim()), loadDealLookup(env.DB, d.id), loadArtistNames(env.DB)]);
  const org = env.ORG_NAME;

  return (
    <Shell title={d.name || 'Untitled event'} appName={env.APP_NAME} orgName={org} user={user} mode={mode} nav="deal-desk" help={help}>
      {trail && <ShowTrail t={trail} />}
      <FlashBanner flash={flash} />
      <Island>
        <Editor
          d={d}
          view={view}
          canUnlock={user.role === 'owner'}
          letter={<LetterDoc d={d} org={org} />}
          statements={<StatementsDoc d={d} org={org} />}
          people={people}
          artistNames={artistNames}
          covers={covers.map((c) => ({ id: c.id, name: c.name, kind: c.kind }))}
          lookup={lookup}
        />
      </Island>
      <details className="card save-tpl">
        <summary>Save as template</summary>
        <form method="post" action={`/deals/${d.id}/template`} className="tpl-save mt">
          <p className="faint">
            Keeps the ticket tiers and prices, cost budgets, fees and tax, venue, and the kind of deal each act gets (role, guarantee vs %
            or flat fee, and the %). Leaves out the event name, date, artist names, guarantees, fees, deposits, agents, backers and
            anything sold or spent. It uses the last saved version of this deal.
          </p>
          <div className="tpl-save-row">
            <label className="f">
              Template name
              <input className="in" name="template_name" placeholder="Afterparty, 450 cap" maxLength={80} required />
            </label>
            <button className="btn pri" type="submit">
              Save as template
            </button>
          </div>
        </form>
      </details>
      {(d.status === 'draft' || d.status === 'sent') && (
        <details className="card danger-zone">
          <summary>Delete this event</summary>
          <form method="post" action={`/deals/${d.id}/delete`} className="btns mt">
            <p className="faint">Only drafts can be deleted. The change log keeps a note that it existed.</p>
            <button className="btn danger" type="submit" data-confirm="Delete this event? This can’t be undone." data-confirm-ok="Delete" data-danger="true">
              Delete event
            </button>
          </form>
        </details>
      )}
      <DealsScript version={APP_VERSION} />
    </Shell>
  );
}
