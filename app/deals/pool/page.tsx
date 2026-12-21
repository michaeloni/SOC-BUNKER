// The pool ledger: every dollar in and out of the SOC pool, newest first.
// Data: loadLedger() in lib/data/deals.ts. Saves are route files under this tool (lib/saves).

import { todayCentral } from '../../../lib/radar/flags';
import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner, When } from '../../../components/parts';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';
import { loadLedger } from '../../../lib/data/deals';
import { fundLabel } from '../../../lib/deals/store';
import * as M from '../../../public/js/dealmath.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Fund ledger') };
}

const help = {
  title: 'Fund ledger',
  guide: '/help/deal-desk/pool-ledger',
  body: (
    <>
      <p>The SOC Fund is show profits saved for future projects. This is every dollar in and out of it, newest first. The balance is the sum of every line.</p>
      <p>Locking an offer records the SOC Fund’s money going in. Locking a settlement records what comes back.</p>
      <p>Owners can add a line by hand, for example the money the SOC Fund starts with. Lines can’t be edited; add a correcting line instead.</p>
    </>
  ),
};

export default async function PoolLedger() {
  const { db, ...f } = await frame('tools');
  const [{ rows, balance }, flash] = await Promise.all([loadLedger(db), takeFlash()]);
  // Years for the accountant's sheet: every year with a settled show or a ledger line, and this year.
  const thisYear = Number(todayCentral().slice(0, 4));
  const found = await db
    .prepare("SELECT DISTINCT substr(date, 1, 4) AS y FROM events WHERE status = 'settled' AND date != '' UNION SELECT DISTINCT substr(at, 1, 4) FROM pool_ledger")
    .all<{ y: string }>();
  const years = [...new Set([thisYear, ...found.results.map((r) => Number(r.y)).filter((y) => y >= 2020 && y <= 2100)])].sort((x, z) => z - x);
  return (
    <Shell {...f} title="Fund ledger" nav="deal-desk" help={help}>
      <FlashBanner flash={flash} />
      <p className="crumbs">
        <a href="/deals">Deal Desk</a> · Fund ledger
      </p>
      <div className="bento">
        <Card className="span-3" title="Balance">
          <div className="big num">{M.money(balance)}</div>
          <div className="sub">{rows.length} lines</div>
        </Card>
        <Card className={f.user.role === 'owner' ? 'span-4' : 'span-9'} title="For your accountant">
          <form method="get" action="/deals/pool/payouts.xlsx" className="form">
            <label className="f">
              Year
              <select className="in" name="year" defaultValue={String(thisYear)}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <p className="small faint">Settled shows, backer payouts, the fund ledger and a 1099 check, as an Excel sheet.</p>
            <div className="form-end">
              <button className="btn" type="submit">
                Download Excel
              </button>
            </div>
          </form>
        </Card>
        {f.user.role === 'owner' && (
          <Card className="span-5" title="Add a line">
            <form method="post" action="/deals/pool/entry" className="form">
              <label className="f">
                What it is
                <input className="in" name="label" required maxLength={120} placeholder="Starting balance" />
              </label>
              <label className="f">
                Amount (− for money out)
                <span className="affix has-pre">
                  <span className="pre">$</span>
                  <input className="in num" name="amount" required inputMode="decimal" placeholder="2000" />
                </span>
              </label>
              <label className="f">
                Note
                <input className="in" name="detail" maxLength={300} />
              </label>
              <div className="form-end">
                <button className="btn pri" type="submit">
                  Add
                </button>
              </div>
            </form>
          </Card>
        )}
      </div>
      <div className="tbox">
        <table className="stack-mobile">
          <thead>
            <tr>
              <th>When</th>
              <th>What</th>
              <th>Event</th>
              <th>By</th>
              <th style={{ textAlign: 'right' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td className="empty" colSpan={5}>
                  Nothing yet. Lock an offer, or add the SOC Fund’s starting balance.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td data-label="When">
                  <When iso={r.at} />
                </td>
                <td data-label="What">
                  {fundLabel(r.label)}
                  {r.detail && <small className="faint"> · {r.detail}</small>}
                </td>
                <td data-label="Event">{r.event_id ? <a href={`/deals/${r.event_id}`}>{r.event_name ?? `#${r.event_id}`}</a> : <span className="faint">—</span>}</td>
                <td data-label="By" className="faint">
                  {r.created_by}
                </td>
                <td data-label="Amount" className={`num r${r.amount < 0 ? ' neg' : ''}`}>
                  {M.money2(r.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
