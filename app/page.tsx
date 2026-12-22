// Home. Crew and owners get the Shows board: every show from Spotted to Settled.
// Other roles keep the simple welcome. Data: lib/data/shows.ts.

import type { Metadata } from 'next';
import { Shell } from '../components/Shell';
import { cf, currentUser, getMode, pageTitle } from '../lib/session';
import { STAGES, loadBoard, STAGE_INDEX, type Stage } from '../lib/data/shows';
import { can, ROLE_INFO } from '../lib/roles';
import { backedShows } from '../lib/data/backed';
import { BackedRow } from '../components/backed/parts';
import { partnerShows } from '../lib/data/partner';
import { PartnerRow } from '../components/partner/parts';
import { Card } from '../components/parts';

export const dynamic = 'force-dynamic';

const firstName = (u: { name: string; email: string }) => (u.name || u.email).split(/[\s@]/)[0];

export async function generateMetadata(): Promise<Metadata> {
  const user = await currentUser();
  return { title: await pageTitle(can(user.role, 'tools') ? 'Shows' : `Hey ${firstName(user)}`) };
}

/** The little five-segment bar on a board card. */
function MiniSteps({ stage }: { stage: Stage }) {
  return (
    <span className="mini-steps" aria-label={`Step ${STAGE_INDEX[stage] + 1} of 5`}>
      {STAGES.map((x) => (
        <span key={x.key} className={STAGE_INDEX[x.key] <= STAGE_INDEX[stage] ? 'on' : undefined} />
      ))}
    </span>
  );
}

export default async function Home() {
  const [user, mode, { env }] = await Promise.all([currentUser(), getMode(), cf()]);
  const first = firstName(user);
  const frame = { appName: env.APP_NAME, orgName: env.ORG_NAME, user, mode, nav: 'home' as const };

  if (!can(user.role, 'tools')) {
    // A backer sees the shows they put money into (none while guest logins are off).
    const backed = user.role === 'backer' ? await backedShows(env, user) : [];
    const shared = user.role === 'partner' ? await partnerShows(env, user) : [];
    if (shared.length > 0)
      return (
        <Shell
          {...frame}
          title={`Hey ${first}`}
          help={{
            title: 'Your shows',
            guide: '/help/partners',
            body: <p>Every show you’re doing with {env.ORG_NAME}. Open one for the offer, the settlement, your split and the promo kit.</p>,
          }}
        >
          <p className="lead">The shows you’re doing with {env.ORG_NAME}.</p>
          <Card>
            <ul className="bk-list">
              {shared.map((s) => (
                <PartnerRow key={s.id} s={s} />
              ))}
            </ul>
          </Card>
        </Shell>
      );
    if (backed.length > 0)
      return (
        <Shell
          {...frame}
          title={`Hey ${first}`}
          help={{
            title: 'Your shows',
            guide: '/help/backers',
            body: <p>Every show you’ve backed with {env.ORG_NAME}. Open one to see your terms and your payout.</p>,
          }}
        >
          <p className="lead">The shows you’ve backed with {env.ORG_NAME}.</p>
          <Card>
            <ul className="bk-list">
              {backed.map((s) => (
                <BackedRow key={s.id} s={s} />
              ))}
            </ul>
          </Card>
        </Shell>
      );
    return (
      <Shell
        {...frame}
        title={`Hey ${first}`}
        help={{
          title: 'Home',
          guide: '/help/getting-started',
          body: (
            <>
              <p>Your starting point. Each tool gets a card here as it arrives.</p>
              <p>Use the menu to move around, and the ? button on any screen for help with it.</p>
            </>
          ),
        }}
      >
        <p className="lead">
          Welcome to {env.APP_NAME}, the {env.ORG_NAME} tools. You’re signed in as {ROLE_INFO[user.role].label.toLowerCase()}.
        </p>
      </Shell>
    );
  }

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
        Hey {first}. Every show, from first spotted to settled. Open one to see its radar date, deal, promo and people together.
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
              cols[x.key].slice(0, 12).map((s) => (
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
