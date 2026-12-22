// One shared show, as a partner sees it: the offer, the settlement and their split, read-only, plus a way into the
// show's promo kit. Data: partnerShow() in lib/data/partner.ts. The lock: guestMay(..., 'show-view').

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { Card } from '../../../components/parts';
import { statusPill } from '../../../components/partner/parts';
import * as M from '../../../public/js/dealmath.js';
import { cf, currentUser, getMode, pageTitle } from '../../../lib/session';
import { partnerShow } from '../../../lib/data/partner';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[] }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const [user, { env }] = await Promise.all([currentUser(), cf()]);
  const s = /^[0-9]+$/.test(id) ? await partnerShow(env, user, Number(id)) : null;
  if (!s) redirect('/no-access?why=show');
  return { s, user, env };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { s } = await load(params);
  return { title: await pageTitle(s.name) };
}

const Row = ({ k, v, tot }: { k: string; v: string; tot?: boolean }) => (
  <tr className={tot ? 'tot' : undefined}>
    <td className={tot ? undefined : 'muted'}>{k}</td>
    <td className="r num">{v}</td>
  </tr>
);

export default async function PartnerPage({ params, searchParams }: Props) {
  const [{ s, user, env }, mode, q] = await Promise.all([load(params), getMode(), searchParams]);
  const tab = q.tab === 'settle' ? 'settle' : q.tab === 'offer' ? 'offer' : s.settlement ? 'settle' : 'offer';
  const st = statusPill(s);
  const o = s.offer;
  const t = s.settlement;
  const pct = s.split.kind === 'pct' ? ` (${M.num(s.split.value)}%)` : '';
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
        guide: '/help/partners',
        body: (
          <>
            <p>A show you’re doing with {env.ORG_NAME}: the offer, and after the night the settlement and your split.</p>
            <p>Promo kit opens the show’s promo kit. You can edit it only if Michael or Josh have switched that on for you.</p>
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
        {[s.when, s.venue, s.meta].filter(Boolean).join(' · ')} <span className={`pill ${st.pill}`}>{st.label}</span>{' '}
        <span className="pill p-out">{s.canEdit ? 'Promo kit: you can edit' : 'Promo kit: view only'}</span>
      </p>
      <nav className="seg tabs-seg" aria-label="This show">
        <a className="seg-item" href={`/partner/${s.id}?tab=offer`} aria-current={tab === 'offer' ? 'page' : undefined}>
          The offer
        </a>
        <a className="seg-item" href={`/partner/${s.id}?tab=settle`} aria-current={tab === 'settle' ? 'page' : undefined}>
          The settlement
        </a>
        <a className="seg-item" href={`/promo/${s.id}`}>
          Promo kit
        </a>
      </nav>

      {tab === 'offer' ? (
        <>
          <div className="bk-stats">
            <div className="bk-stat text">
              <small>Your split</small>
              <b>{s.split.words}</b>
            </div>
            <div className="bk-stat">
              <small>Break-even</small>
              <b className="num">{o.breakEven === null ? 'Not at a sellout' : `Ticket ${o.breakEven}`}</b>
            </div>
            <div className="bk-stat big">
              <small>Your split if it sells out</small>
              <b className="num">{M.money(o.sellout)}</b>
            </div>
          </div>
          <div className="bk-two">
            <Card title="Lineup" className="bk-card">
              <table>
                <tbody>
                  {o.lineup.map((a, i) => (
                    <tr key={i}>
                      <td>{a.name}</td>
                      <td className="r">{a.deal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card title="Tickets" className="bk-card">
              <table>
                <tbody>
                  {o.tiers.map((x, i) => (
                    <tr key={i}>
                      <td>
                        {x.name} · {x.qty}
                      </td>
                      <td className="r num">{M.money(x.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
          <Card title="Costs (budget)" className="bk-card">
            <table>
              <tbody>
                {o.costs.map((c, i) => (
                  <Row key={i} k={c.name} v={M.money(c.budget)} />
                ))}
                {o.feePct > 0 && <Row k={`Ticketing and card fees`} v={`${M.num(o.feePct)}% of sales`} />}
                <Row k="Total" v={M.money(o.costTotal)} tot />
              </tbody>
            </table>
          </Card>
          <Card title="Backers" className="bk-card">
            <p>
              Backers put in <b>{M.money(o.backersIn)}</b> in total. They’re paid back, and paid their agreed profit, before your
              split is worked out.
            </p>
            <p className="faint small">Names and amounts stay with Michael and Josh.</p>
          </Card>
        </>
      ) : t ? (
        <>
          <div className="bk-stats">
            <div className="bk-stat">
              <small>Tickets sold</small>
              <b className="num">
                {t.sold} of {t.of}
              </b>
            </div>
            <div className="bk-stat">
              <small>Show profit</small>
              <b className="num">{M.money(t.profit)}</b>
            </div>
            <div className="bk-stat big">
              <small>Your split{pct}</small>
              <b className="num">{M.money(t.yours)}</b>
            </div>
          </div>
          <Card title="The night" className="bk-card">
            <table>
              <tbody>
                <Row k="Gross" v={M.money(t.gross)} />
                {t.tax > 0 && <Row k="Sales tax" v={`−${M.money(t.tax)}`} />}
                <Row k="Costs" v={`−${M.money(t.costs)}`} />
                <Row k="Artists" v={`−${M.money(t.artists)}`} />
                {t.venueOwes !== 0 && <Row k="From the venue" v={M.money(t.venueOwes)} />}
                <Row k="Profit" v={M.money(t.profit)} tot />
              </tbody>
            </table>
            <p className="bk-actions">
              <a className="btn pri" href={`/partner/${s.id}/statement`}>
                Download your statement
              </a>
            </p>
          </Card>
        </>
      ) : (
        <Card title="The settlement" className="bk-card">
          <p className="muted">The settlement shows here after the night, once Michael or Josh have settled it.</p>
        </Card>
      )}
    </Shell>
  );
}
