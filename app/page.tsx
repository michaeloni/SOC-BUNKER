// Home. Crew and owners get the next show, what's due this week, the SOC Fund and their shows as cards.
// The full board is app/shows/page.tsx. Partners and backers get their own list; others the simple welcome.
// Data: lib/data/home.ts.

import type { Metadata } from 'next';
import { Shell } from '../components/Shell';
import { cf, currentUser, getMode, pageTitle } from '../lib/session';
import { loadHome, dueWhen, greeting, type HomeShow } from '../lib/data/home';
import { MiniSteps } from '../components/MiniSteps';
import { fmtDate } from '../lib/format';
import * as M from '../public/js/dealmath.js';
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
  return { title: await pageTitle(can(user.role, 'tools') ? 'Home' : `Hey ${firstName(user)}`) };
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

  const h = await loadHome(env.DB);
  const todayDue = h.due.filter((d) => d.date <= h.today).length;
  const lead =
    (todayDue > 0 ? `${todayDue === 1 ? 'One thing needs' : `${todayDue} things need`} doing today` : h.due.length > 0 ? 'Nothing due today' : 'Nothing due this week') +
    (h.nextShow && h.nextBooked && h.nextDays !== null
      ? `, and ${h.nextShow.title} is ${h.nextDays === 0 ? 'tonight' : h.nextDays === 1 ? 'tomorrow' : `in ${h.nextDays} days`}.`
      : '.');
  const [, mo, dd] = h.today.split('-');
  const dayName = new Date(`${h.today}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  const monName = new Date(`${h.today}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  return (
    <Shell
      {...frame}
      title={`${greeting()}, ${first.charAt(0).toUpperCase()}${first.slice(1)}`}
      action={
        <a className="btn pri act-new" href="/deals" aria-label="New show">
          + <span>New show</span>
        </a>
      }
      help={{
        title: 'Home',
        guide: '/help/shows',
        body: (
          <>
            <p>Your next show, what’s due this week, the SOC Fund and every show at a glance.</p>
            <p>The full board, with every show from Spotted to Settled, is on the Shows page.</p>
          </>
        ),
      }}
    >
      <p className="lead home-lead">{lead}</p>
      <div className="home-cards">
        <section className={`card home-next${h.nextShow?.img ? ' has-img' : ''}`} aria-label="Next show">
          {h.nextShow?.img && <img className="hn-art" src={h.nextShow.img} alt="" />}
          <h2 className="hc-label">{h.nextShow && !h.nextBooked ? 'Next show · not booked yet' : 'Next show'}</h2>
          {h.nextShow ? (
            <>
              <div className="hn-name">{h.nextShow.title}</div>
              <div className="hn-meta">
                {h.nextShow.date ? fmtDate(h.nextShow.date) : 'Date TBC'} · {h.nextShow.where}
              </div>
              {!h.nextBooked && <div className="hn-next">{h.nextShow.next}</div>}
              <div className="hn-foot">
                {h.nextDays !== null && (
                  <div className="hn-count">
                    <span className="big">{h.nextDays}</span> {h.nextDays === 1 ? 'day' : 'days'}
                  </div>
                )}
                <a className="btn pri" href={`/shows/${h.nextShow.id}`}>
                  Open the show →
                </a>
              </div>
            </>
          ) : (
            <>
              <p className="hn-meta">No shows coming up yet.</p>
              <div className="hn-foot">
                <a className="btn pri" href="/deals">
                  Start a show →
                </a>
              </div>
            </>
          )}
        </section>
        <section className="card home-week" aria-label="This week">
          <h2 className="hc-label">This week</h2>
          <div className="hw-body">
            <div className="hw-day">
              <span className="big">{Number(dd)}</span>
              <span>
                {monName}
                <br />
                <span className="faint">{dayName}</span>
              </span>
            </div>
            {h.due.length === 0 ? (
              <p className="hn-meta">Nothing due. Follow-ups from Contacts and promo steps for booked shows show up here.</p>
            ) : (
              <ul className="hw-list">
                {h.due.slice(0, 5).map((d) => (
                  <li key={d.href + d.title} className={d.late ? 'late' : d.kind}>
                    <a href={d.href}>{d.title}</a>
                    <span>
                      {d.where} · {dueWhen(d.date, h.today)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {h.due.length > 5 && <p className="small faint hw-more">and {h.due.length - 5} more this week</p>}
        </section>
        <section className="card home-fund" aria-label="SOC Fund">
          <h2 className="hc-label">SOC Fund</h2>
          <div className="big">{M.money(h.fund.balance)}</div>
          <div className="hn-meta">
            {h.fund.settled === 0 ? 'No settled shows yet' : `${h.fund.settled} settled ${h.fund.settled === 1 ? 'show' : 'shows'} so far`}
          </div>
          {h.fund.recent.length > 0 && (
            <ul className="hf-list">
              {h.fund.recent.map((r, i) => (
                <li key={i}>
                  <span>
                    {r.event_name || r.label} <span className="faint">{fmtDate(r.at.slice(0, 10)).replace(/^\w+, /, '').replace(/, \d{4}$/, '')}</span>
                  </span>
                  <b>
                    {r.amount >= 0 ? '+' : '−'}
                    {M.money(Math.abs(r.amount))}
                  </b>
                </li>
              ))}
            </ul>
          )}
          <a className="small hc-more" href="/deals/pool">
            The SOC Fund ledger →
          </a>
        </section>
      </div>
      {h.shows.length === 0 ? (
        <>
          <div className="home-head">
            <h2>Your shows</h2>
          </div>
          <p className="lead">
            No shows yet. Add artists in <a href="/radar">Touring near us</a>, or start one in the <a href="/deals">Deal Desk</a>.
          </p>
        </>
      ) : (
        <>
          <ShowGroup title="Coming up" list={h.comingUp} empty="Nothing booked yet. Lock an offer in the Deal Desk and it moves here." first />
          <ShowGroup title="In the works" list={h.inWorks} empty="No offers out. Start one with + New show." />
        </>
      )}
    </Shell>
  );
}

const GROUP_MAX = 4;

/** A row of show cards on the home page (at most four), with a link to the board for the rest. */
function ShowGroup({ title, list, empty, first }: { title: string; list: HomeShow[]; empty: string; first?: boolean }) {
  return (
    <section className={`home-group${first ? ' first' : ''}`} aria-label={title}>
      <div className="home-head">
        <h2>
          {title} <span className="faint">{list.length}</span>
        </h2>
        <a href="/shows">{list.length > GROUP_MAX ? `See all ${list.length} →` : 'See the board →'}</a>
      </div>
      {list.length === 0 ? (
        <p className="small faint">{empty}</p>
      ) : (
        <div className="home-shows">
          {list.slice(0, GROUP_MAX).map((s) => (
            <article key={s.id} className="hs">
              <a className={`hs-tile${s.img ? ' has-img' : ''}`} href={`/shows/${s.id}`}>
                {s.img ? <img src={s.img} alt={`Flyer for ${s.title}`} loading="lazy" /> : <h3>{s.title}</h3>}
                {s.badge && <span className="hs-badge">{s.badge}</span>}
              </a>
              <div className="hs-pills">
                <span className={`pill ${s.pill.cls}`}>{s.pill.label}</span>
                {s.sample && <span className="pill p-out">Practice</span>}
              </div>
              {s.img && (
                <h3 className="hs-name">
                  <a href={`/shows/${s.id}`}>{s.title}</a>
                </h3>
              )}
              <div className="hs-meta">
                {s.date ? fmtDate(s.date).replace(/, \d{4}$/, '') : 'Date TBC'} · {s.where}
              </div>
              <MiniSteps stage={s.stage} />
              {s.next && <div className="hs-next">{s.next}</div>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
