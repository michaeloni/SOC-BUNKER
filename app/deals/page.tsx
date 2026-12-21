// Deal Desk: every event with its pool result, and the pool balance.
// Data: loadDealList() in lib/data/deals.ts. Saves are route files under this tool (lib/saves).

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { Card, FlashBanner } from '../../components/parts';
import { frame } from '../../lib/frame';
import { fmtDate } from '../../lib/format';
import { pageTitle, takeFlash } from '../../lib/session';
import { loadDealList } from '../../lib/data/deals';
import { STATUS_INFO, type Deal } from '../../lib/deals/store';
import * as M from '../../public/js/dealmath.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Deal Desk') };
}

const help = {
  title: 'Deal Desk',
  guide: '/help/deal-desk/build-an-offer',
  body: (
    <>
      <p>Every show gets one event here: its offer, its settlement, and who put money in.</p>
      <p>
        Press <b>New event</b> to start one. <b>Load the practice event</b> adds the Lucy Bedroque Dec 19 numbers to play with;
        it’s marked Practice and you can delete it.
      </p>
    </>
  ),
};

export default async function DealList() {
  const { db, ...f } = await frame('tools');
  const [{ rows, balance, hasSample }, flash] = await Promise.all([loadDealList(db), takeFlash()]);
  return (
    <Shell {...f} title="Deal Desk" nav="deal-desk" help={help}>
      <FlashBanner flash={flash} />
      <div className="bento">
        <Card className="span-8" title="Events">
          <p className="lead-sm">Offers and settlements for every show.</p>
          <form method="post" action="/deals/new" className="btns">
            <button className="btn pri" type="submit">
              + New event
            </button>
            {!hasSample && (
              <button className="btn" type="submit" formAction="/deals/sample">
                Load the practice event
              </button>
            )}
          </form>
        </Card>
        <Card className="span-4" title="SOC Fund" action={<a href="/deals/pool">Ledger</a>}>
          <div className="big num">{M.money(balance)}</div>
          <div className="sub">Show profits saved for future projects. This is what it has now, from the ledger.</div>
        </Card>
      </div>
      {rows.length === 0 ? (
        <Card>
          <p className="faint">No events yet. Start one, or load the practice event to see how it works.</p>
        </Card>
      ) : (
        <div className="deal-list">
          {rows.map((r) => {
            const d = { ...r, tiers: JSON.parse(r.tiers_json), costs: JSON.parse(r.costs_json), backers: JSON.parse(r.backers_json) } as Deal;
            const settled = r.status === 'settled';
            const result = settled ? M.settle(d).profit : M.run(d).profit;
            return (
              <a key={r.id} className="card link-card deal-card" href={`/deals/${r.id}`}>
                <div className="deal-card-top">
                  <span className={`pill ${STATUS_INFO[r.status].pill}`}>{STATUS_INFO[r.status].label}</span>
                  {r.is_sample ? <span className="pill p-out">Practice</span> : null}
                </div>
                <b>{r.name || 'Untitled event'}</b>
                <p>{[r.date && fmtDate(r.date), r.venue_name].filter(Boolean).join(' · ') || 'No date or venue yet'}</p>
                <div className="deal-card-num">
                  <small>{settled ? 'Into the SOC Fund' : 'SOC Fund at sellout'}</small>
                  <span className={`num${result < 0 ? ' neg' : ''}`}>{M.money(result)}</span>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
