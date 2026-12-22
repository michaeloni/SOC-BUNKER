// One show, as a backer sees it: what they put in, their terms, and their payout. Nothing else.
// Data: backedShow() in lib/data/backed.ts. The lock: backerLine() in lib/showGate.ts.

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { Card } from '../../../components/parts';
import { StatePill, range } from '../../../components/backed/parts';
import * as M from '../../../public/js/dealmath.js';
import { cf, currentUser, getMode, pageTitle } from '../../../lib/session';
import { backedShow } from '../../../lib/data/backed';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const [user, { env }] = await Promise.all([currentUser(), cf()]);
  const s = /^[0-9]+$/.test(id) ? await backedShow(env, user, Number(id)) : null;
  if (!s) redirect('/no-access?why=show');
  return { s, user, env };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { s } = await load(params);
  return { title: await pageTitle(s.name) };
}

export default async function BackedPage({ params }: Props) {
  const [{ s, user, env }, mode] = await Promise.all([load(params), getMode()]);
  return (
    <Shell
      title={s.name}
      appName={env.APP_NAME}
      orgName={env.ORG_NAME}
      user={user}
      mode={mode}
      nav="home"
      help={{
        title: 'Your show',
        guide: '/help/backers',
        body: (
          <>
            <p>What you put into this show, your terms, and what you get back.</p>
            <p>Before the show, “What you’d get” shows your payout at a few ticket levels, from the deal as it stands. After it settles you see the final number and can download your statement.</p>
          </>
        ),
      }}
    >
      <p className="crumbs trail-crumbs">
        <a href="/">Your shows</a>
        <span aria-hidden="true">›</span>
        <span className="here">{s.name}</span>
      </p>
      <p className="muted">
        {[s.when, s.venue].filter(Boolean).join(' · ')} <StatePill s={s.state} settledOn={s.settledOn} />
      </p>

      {s.state === 'missing' ? (
        <Card title="Being updated">
          <p>Your part of this show is being updated. Ask Michael or Josh if it stays like this.</p>
        </Card>
      ) : (
        <>
          <div className="bk-stats">
            <div className="bk-stat">
              <small>You put in</small>
              <b className="num">{M.money(s.amount)}</b>
            </div>
            {s.state === 'settled' && s.paid ? (
              <>
                <div className="bk-stat">
                  <small>{s.profitShare ? 'Your share of the profit' : 'Your return'}</small>
                  <b className="num">{M.money(s.paid.gain)}</b>
                </div>
                <div className="bk-stat big">
                  <small>Paid to you</small>
                  <b className="num">{M.money(s.paid.total)}</b>
                </div>
              </>
            ) : (
              <>
                <div className="bk-stat text">
                  <small>Your terms</small>
                  <b>{s.termsShort}</b>
                </div>
                {s.state === 'coming' && (
                  <div className="bk-stat big">
                    <small>Expected back</small>
                    <b className="num">{range(s)}</b>
                  </div>
                )}
              </>
            )}
          </div>

          <Card title="Your terms" className="bk-card">
            <p>{s.termsSentence}</p>
            {s.state === 'settled' && (
              <p className="bk-actions">
                <a className="btn pri" href={`/backed/${s.id}/statement`}>
                  Download your statement
                </a>
              </p>
            )}
            {s.state === 'cancelled' && <p className="muted">This show was cancelled. Michael or Josh will be in touch about your money.</p>}
          </Card>

          {s.state === 'coming' && (
            <Card title="What you’d get" className="bk-card">
              <table className="bk-table">
                <thead>
                  <tr>
                    <th>If we sell</th>
                    {s.profitShare && <th className="r">Show profit</th>}
                    <th className="r bk-wide">Your money back</th>
                    <th className="r bk-wide">{s.profitShare ? 'Your share' : 'Your return'}</th>
                    <th className="r">You get</th>
                  </tr>
                </thead>
                <tbody>
                  {s.levels.map((l) => (
                    <tr key={l.label} className={l.mid ? 'bk-mid' : undefined}>
                      <td>
                        <span className="bk-wide">{l.label}</span>
                        <span className="bk-narrow">{l.short}</span>
                      </td>
                      {s.profitShare && <td className="r num">{M.money(l.profit)}</td>}
                      <td className="r num bk-wide">{M.money(l.back)}</td>
                      <td className="r num bk-wide">{M.money(l.share)}</td>
                      <td className="r num">{M.money(l.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="faint small">From the deal as it stands today; it can change until the show settles. The final number comes from the settlement.</p>
            </Card>
          )}
        </>
      )}
    </Shell>
  );
}
