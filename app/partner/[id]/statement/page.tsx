// A partner's own statement for a settled show, ready to save as a PDF: the night and their split, nothing on backers.

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Shell } from '../../../../components/Shell';
import { Head } from '../../../../components/deals/print';
import * as M from '../../../../public/js/dealmath.js';
import { cf, currentUser, getMode, pageTitle } from '../../../../lib/session';
import { partnerShow } from '../../../../lib/data/partner';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const [user, { env }] = await Promise.all([currentUser(), cf()]);
  const s = /^[0-9]+$/.test(id) ? await partnerShow(env, user, Number(id)) : null;
  if (!s || !s.settlement) redirect('/no-access?why=show');
  return { s, t: s.settlement, user, env };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { s } = await load(params);
  return { title: await pageTitle(`Statement, ${s.name}`) };
}

export default async function PartnerStatementPage({ params }: Props) {
  const [{ s, t, user, env }, mode] = await Promise.all([load(params), getMode()]);
  const row = (k: string, v: string, strong = false) => (
    <tr className={strong ? 'strong' : undefined}>
      <td>{k}</td>
      <td className="r num">{v}</td>
    </tr>
  );
  return (
    <Shell title="Your statement" appName={env.APP_NAME} orgName={env.ORG_NAME} user={user} mode={mode} nav="home">
      <p className="crumbs trail-crumbs">
        <a href="/">Your shows</a>
        <span aria-hidden="true">›</span>
        <a href={`/partner/${s.id}`}>{s.name}</a>
        <span aria-hidden="true">›</span>
        <span className="here">Statement</span>
      </p>
      <div className="doc-bar">
        <p className="faint small doc-note">Your statement for this show. Save it as a PDF to keep it.</p>
        <div className="btns">
          <button type="button" className="btn pri" data-print-doc="statement">
            Save as PDF
          </button>
        </div>
      </div>
      <div data-doc-slot="statement">
        <div className="doc" data-doc="statements">
          <article className="paper">
            <Head org={env.ORG_NAME} kicker="Partner statement" title={user.name || user.email.split("@")[0]} sub={[s.name, s.when, s.venue].filter(Boolean).join(' · ')} />
            <section>
              <h2>Your split</h2>
              <p>{s.split.words}. Worked out after backers are paid their money back and their agreed profit.</p>
            </section>
            <section>
              <h2>How the night went</h2>
              <table className="paper-table">
                <tbody>
                  {row('Tickets sold', `${t.sold} of ${t.of}`)}
                  {row('Gross', M.money2(t.gross))}
                  {t.tax > 0 && row('Sales tax', `−${M.money2(t.tax)}`)}
                  {row('Costs', `−${M.money2(t.costs)}`)}
                  {row('Artists', `−${M.money2(t.artists)}`)}
                  {t.venueOwes !== 0 && row('From the venue', M.money2(t.venueOwes))}
                </tbody>
                <tfoot>{row('Profit', M.money2(t.profit), true)}</tfoot>
              </table>
            </section>
            <section>
              <h2>What you get</h2>
              <table className="paper-table">
                <tfoot>{row('Your split', M.money2(t.yours), true)}</tfoot>
              </table>
            </section>
          </article>
        </div>
      </div>
    </Shell>
  );
}
