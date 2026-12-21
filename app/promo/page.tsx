// Promo kit: every event in the Deal Desk, with the next promo step on each.
// Data: loadPromoList() in lib/data/promo.ts.

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { Card, FlashBanner } from '../../components/parts';
import { promoListHelp } from '../../components/promo';
import { frame } from '../../lib/frame';
import { pageTitle, takeFlash } from '../../lib/session';
import { loadPromoList } from '../../lib/data/promo';
import { fmtDate } from '../../lib/format';
import { addDays } from '../../lib/promo/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Promo kit') };
}

export default async function PromoList() {
  const { db, ...f } = await frame('tools');
  const [{ rows, today }, flash] = await Promise.all([loadPromoList(db), takeFlash()]);
  return (
    <Shell {...f} title="Promo kit" nav="promo" help={promoListHelp}>
      <FlashBanner flash={flash} />
      <p className="lead">
        Links, QR codes, captions, flyers and the promo timeline for every show. Pick an event, or change the timeline steps in{' '}
        <a href="/promo/plans">Promo plans</a>.
      </p>
      {rows.length === 0 ? (
        <Card>
          <p className="faint">No events yet. Start one in the Deal Desk and its promo kit appears here.</p>
          <a className="btn pri mt" href="/deals">
            Open the Deal Desk
          </a>
        </Card>
      ) : (
        <div className="deal-list">
          {rows.map((r) => {
            const next = r.date ? r.steps.find((s) => addDays(r.date, s.offset) >= today) : undefined;
            return (
              <a key={r.id} className="card link-card deal-card" href={`/promo/${r.id}`}>
                <div className="deal-card-top">
                  <span className={`pill ${r.announced ? 'p-ok' : 'p-hold'}`}>{r.announced ? 'Announced' : 'Draft'}</span>
                  {r.is_sample ? <span className="pill p-out">Practice</span> : null}
                  {r.date && r.date < today ? <span className="pill p-out">Past</span> : null}
                </div>
                <b>{r.name || 'Untitled event'}</b>
                <p>{[r.date && fmtDate(r.date), r.venue_name].filter(Boolean).join(' · ') || 'No date or venue yet'}</p>
                <div className="deal-card-num">
                  <small>Next step</small>
                  <span className="small">{!r.date ? 'Set a date' : addDays(r.date, 1) < today ? 'Past show' : next ? `${next.title}, ${fmtDate(addDays(r.date, next.offset))}` : 'All done'}</span>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
