// A backer's own statement for a settled show, ready to save as a PDF. Only their page, never anyone else's.

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Shell } from '../../../../components/Shell';
import { BackerStatement } from '../../../../components/deals/print';
import { cf, currentUser, getMode, pageTitle } from '../../../../lib/session';
import { backerLine } from '../../../../lib/showGate';
import { getDeal } from '../../../../lib/deals/store';
import { lineIndex } from '../../../../lib/data/backed';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const [user, { env }] = await Promise.all([currentUser(), cf()]);
  const line = /^[0-9]+$/.test(id) ? await backerLine(env, user, Number(id)) : null;
  const d = line !== null ? await getDeal(env.DB, Number(id)) : null;
  const i = d && line !== null ? lineIndex(d, line) : -1;
  // Only once the show is settled, and only their own line.
  if (!d || i < 0 || d.status !== 'settled') redirect('/no-access?why=show');
  return { d, i, user, env };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { d } = await load(params);
  return { title: await pageTitle(`Statement, ${d.name}`) };
}

export default async function BackerStatementPage({ params }: Props) {
  const [{ d, i, user, env }, mode] = await Promise.all([load(params), getMode()]);
  return (
    <Shell title="Your statement" appName={env.APP_NAME} orgName={env.ORG_NAME} user={user} mode={mode} nav="home">
      <p className="crumbs trail-crumbs">
        <a href="/">Your shows</a>
        <span aria-hidden="true">›</span>
        <a href={`/backed/${d.id}`}>{d.name}</a>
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
          <BackerStatement d={d} org={env.ORG_NAME} i={i} own />
        </div>
      </div>
    </Shell>
  );
}
