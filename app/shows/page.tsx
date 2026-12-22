// The Shows board: every show from Spotted to Settled, one column per step. Owners and crew only.
// Data: lib/data/shows.ts (loadBoard). The home page (app/page.tsx) links here.

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { cf, currentUser, getMode, pageTitle, requireCap } from '../../lib/session';
import { STAGES, loadBoard } from '../../lib/data/shows';
import { MiniSteps } from '../../components/MiniSteps';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  await requireCap('tools');
  return { title: await pageTitle('Shows') };
}

export default async function ShowsBoard() {
  await requireCap('tools');
  const [user, mode, { env }] = await Promise.all([currentUser(), getMode(), cf()]);
  const frame = { appName: env.APP_NAME, orgName: env.ORG_NAME, user, mode, nav: 'shows' as const };
  const { cols, cancelled, total } = await loadBoard(env.DB);
  return (
    <Shell
      {...frame}
      title="Shows"
      help={{
        title: 'Shows',
        guide: '/help/shows',
        body: (
          <>
            <p>Every show, in five steps: Spotted, Offer, Booked, Promo and Settled. Each card says the one next thing to do.</p>
            <p>Open a show to see its radar date, deal, promo and people together. The tools are still in the menu.</p>
          </>
        ),
      }}
    >
      <p className="lead">
        Every show, from first spotted to settled. Open one to see its radar date, deal, promo and people together.
      </p>
      <div className="board" role="list">
        {STAGES.map((x) => (
          <section key={x.key} className="board-col" role="listitem" aria-label={x.label}>
            <h2>
              {x.label} <span>{cols[x.key].length}</span>
            </h2>
            {cols[x.key].length === 0 ? (
              <p className="board-empty">{x.empty}</p>
            ) : (
              (x.key === 'spotted' ? cols[x.key].slice(0, 12) : cols[x.key]).map((s) => (
                <a key={s.href} className="show-card" href={s.href}>
                  <b>
                    {s.title}
                    {s.tag && <span className="pill p-out">{s.tag}</span>}
                  </b>
                  <span className="meta">{s.meta}</span>
                  {s.stage !== 'spotted' && <MiniSteps stage={s.stage} />}
                  {s.next && <span className="next">{s.next}</span>}
                </a>
              ))
            )}
            {x.key === 'spotted' && cols.spotted.length > 12 && (
              <a className="board-more" href="/radar">
                {cols.spotted.length - 12} more in Touring near us
              </a>
            )}
          </section>
        ))}
      </div>
      <p className="small faint board-foot">
        {total === 0 && (
          <>
            Nothing yet. Add artists in <a href="/radar">Touring near us</a>, or start an event in the <a href="/deals">Deal Desk</a>.{' '}
          </>
        )}
        {cancelled > 0 && (
          <>
            {cancelled} cancelled {cancelled === 1 ? 'show is' : 'shows are'} left off; they’re in the <a href="/deals">Deal Desk</a>.{' '}
          </>
        )}
      </p>
    </Shell>
  );
}
