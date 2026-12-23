// Papers meant to leave the building: the offer letter, the artist's settlement statement and
// each backer's statement. White paper style; shown in the Deal Desk tabs and printed on their own.

import { Fragment, type ReactNode } from 'react';
import * as M from '../../public/js/dealmath.js';
import type { Deal } from '../../lib/deals/store';
import { fmtDate } from '../../lib/format';

export function Head({ org, kicker, title, sub }: { org: string; kicker: string; title: string; sub: string }) {
  return (
    <header className="paper-head">
      <div className="brand">
        {/* A real image, not a CSS mask: browsers skip background colours when printing, which hid the logo in PDFs. */}
        <img className="paper-logo" src="/brand/soc-logo.svg" alt="" aria-hidden="true" />
        <span className="brand-text">
          <span className="org">{org}</span>
        </span>
      </div>
      <div className="paper-kicker">{kicker}</div>
      <h1 className="serif">{title}</h1>
      <p className="paper-sub">{sub}</p>
    </header>
  );
}

function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="paper-kv">
      {rows
        .filter(([, v]) => v !== '' && v != null)
        .map(([k, v]) => (
          <Fragment key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </Fragment>
        ))}
    </dl>
  );
}

/**
 * The deal as one artist sees it: the single-artist fields set to theirs, and the lineup naming everyone else.
 * A one-artist deal comes back unchanged, so its letter and statement read exactly as before.
 */
export function forArtist(d: Deal, i: number): Deal {
  const list = M.artistsOf(d);
  if (list.length === 1) return d;
  const a = list[i];
  const others = list.filter((_, k) => k !== i).map((x) => x.name).filter(Boolean);
  return {
    ...d,
    artist: a.name,
    guarantee: a.fee,
    artist_pct: a.pay === 'flat' ? 0 : a.pct,
    bonus_at: a.pay === 'flat' ? 0 : a.bonus_at,
    bonus_amount: a.pay === 'flat' ? 0 : a.bonus_amount,
    deposit: a.deposit,
    agent_name: a.agent_name ?? '',
    agent_email: a.agent_email ?? '',
    lineup: [...others, d.lineup].filter(Boolean).join(', '),
  };
}

export function dealLine(d: Deal, flat = false) {
  if (flat) return `${M.money(d.guarantee)} flat fee`;
  const parts = [];
  if (d.guarantee && d.artist_pct) parts.push(`${M.money(d.guarantee)} guarantee vs ${d.artist_pct}% of net, whichever is greater`);
  else if (d.guarantee) parts.push(`${M.money(d.guarantee)} flat guarantee`);
  else parts.push(`${d.artist_pct}% of net`);
  if (d.bonus_at > 0 && d.bonus_amount > 0) parts.push(`plus a ${M.money(d.bonus_amount)} bonus at ${d.bonus_at} tickets sold`);
  return parts.join(', ');
}

export function letterEmail(deal: Deal, org: string, i = M.leadIndex(deal)): string {
  const sell = M.run(deal);
  const flat = M.artistsOf(deal)[i]?.pay === 'flat';
  const d = forArtist(deal, i);
  const lines = [
    `Offer: ${d.artist || 'Artist'}${d.date ? `, ${fmtDate(d.date)}` : ''}`,
    d.agent_name || d.agent_email ? `To: ${[d.agent_name, d.agent_email && `<${d.agent_email}>`].filter(Boolean).join(' ')}` : '',
    '',
    `Hi${d.agent_name ? ` ${d.agent_name.trim().split(/\s+/)[0]}` : ''}, here is our offer for ${d.artist || 'the artist'}${d.follows ? ` (following ${d.follows})` : ''}.`,
    '',
    `Date: ${d.date ? fmtDate(d.date) : 'TBC'}`,
    `Venue: ${[d.venue_name, d.venue_address].filter(Boolean).join(', ') || 'TBC'}`,
    d.doors && `Doors: ${d.doors}`,
    d.set_time && `Set: ${d.set_time}`,
    d.age_policy && `Ages: ${d.age_policy}`,
    d.capacity ? `Ticketed capacity: ${d.capacity}` : '',
    '',
    `Deal: ${dealLine(d, flat)}.`,
    d.deposit ? `Deposit: ${M.money(d.deposit)} on signing, balance paid on the night.` : '',
    '',
    ...(flat
      ? []
      : [
          'Ticket scaling:',
          ...d.tiers.map((t) => `  ${t.name}: ${t.qty} at ${M.money2(t.price)}`),
          `Gross potential: ${M.money(sell.gross)}`,
          `Show costs: ${M.money(sell.cost)}`,
          ...(sell.flat ? [`Support acts: ${M.money(sell.flat)}`] : []),
          `Net potential: ${M.money(sell.pctNet)}`,
          '',
        ]),
    'This offer is subject to a signed agreement.',
    '',
    d.buyer || org,
  ];
  return (lines.filter((l) => typeof l === 'string') as string[]).join('\n').replace(/\n{3,}/g, '\n\n');
}

/** The offer letter: shown in the Deal Desk's Offer letter tab, and printed on its own. */
export function LetterDoc({ d, org }: { d: Deal; org: string }) {
  const list = M.artistsOf(d);
  const lead = M.leadIndex(d);
  const sell = M.run(d);
  return (
    <>
      {list.map((a, i) => (
        <OneLetter key={i} i={i} hidden={i !== lead} d={forArtist(d, i)} flat={a.pay === 'flat'} sell={sell} org={org} email={letterEmail(d, org, i)} />
      ))}
    </>
  );
}

/** One artist's letter. Only the lead artist's shows until another is picked above it. */
function OneLetter({ d, org, email, i, hidden, flat, sell }: { d: Deal; org: string; email: string; i: number; hidden: boolean; flat: boolean; sell: ReturnType<typeof M.run> }) {
  return (
    <div className="doc" data-doc="letter" data-artist={i} hidden={hidden}>
      <textarea id={`offer-email-${i}`} className="visually-hidden" readOnly aria-hidden="true" tabIndex={-1} defaultValue={email} />
      <article className="paper">
        <Head org={org} kicker="Offer" title={d.artist || 'Artist'} sub={[d.date && fmtDate(d.date), d.venue_name, d.city].filter(Boolean).join(' · ')} />
        {d.status === 'draft' && <p className="paper-flag">Draft</p>}
        <section>
          <h2>The show</h2>
          <KV
            rows={[
              ['To', [d.agent_name, d.agent_email].filter(Boolean).join(' · ')],
              ['Artist', d.artist],
              ['Follows', d.follows],
              ['Date', d.date ? fmtDate(d.date) : 'TBC'],
              ['Venue', [d.venue_name, d.venue_address].filter(Boolean).join(', ') || 'TBC'],
              ['Doors', d.doors],
              ['Set', d.set_time],
              ['Lineup', d.lineup],
              ['Ages', d.age_policy],
              ['Ticketed capacity', d.capacity ? String(d.capacity) : ''],
            ]}
          />
        </section>
        <section>
          <h2>The deal</h2>
          <p className="paper-deal">{dealLine(d, flat)}.</p>
          <KV
            rows={[
              ['Deposit', d.deposit ? `${M.money(d.deposit)} on signing, balance paid on the night` : ''],
              [
                'Net',
                flat ? '' : `Gross ticket sales${d.tax_mode === 'included' ? ' less sales tax' : ''}, less show costs and ticketing fees${sell.flat ? ', less the support acts’ fees' : ''}`,
              ],
            ]}
          />
        </section>
        {!flat && (
        <section>
          <h2>Ticket scaling</h2>
          <table className="paper-table">
            <thead>
              <tr>
                <th>Tier</th>
                <th className="r">Qty</th>
                <th className="r">Price</th>
                <th className="r">Gross</th>
              </tr>
            </thead>
            <tbody>
              {d.tiers.map((t, i) => (
                <tr key={i}>
                  <td>{t.name}</td>
                  <td className="r num">{t.qty}</td>
                  <td className="r num">{M.money2(t.price)}</td>
                  <td className="r num">{M.money(t.qty * t.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Gross potential</td>
                <td className="r num">{sell.qty}</td>
                <td></td>
                <td className="r num">{M.money(sell.gross)}</td>
              </tr>
              {sell.tax > 0 && (
                <tr>
                  <td>Sales tax</td>
                  <td></td>
                  <td></td>
                  <td className="r num">{M.money(-sell.tax)}</td>
                </tr>
              )}
              <tr>
                <td>Show costs and fees</td>
                <td></td>
                <td></td>
                <td className="r num">{M.money(-sell.cost)}</td>
              </tr>
              {sell.flat > 0 && (
                <tr>
                  <td>Support acts</td>
                  <td></td>
                  <td></td>
                  <td className="r num">{M.money(-sell.flat)}</td>
                </tr>
              )}
              <tr className="strong">
                <td>Net potential</td>
                <td></td>
                <td></td>
                <td className="r num">{M.money(sell.pctNet)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        )}
        <section className="paper-sign">
          <p>This offer is subject to a signed agreement.</p>
          <div className="sign-grid">
            <div>
              <span className="sign-line"></span>
              <small>{d.buyer || org}</small>
            </div>
            <div>
              <span className="sign-line"></span>
              <small>For the artist</small>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}

/** The artist's settlement statement and one statement per backer: the Deal Desk's Statements tab. */
export function StatementsDoc({ d, org }: { d: Deal; org: string }) {
  const s = M.settle(d);
  const list = M.artistsOf(d);
  const final = d.status === 'settled';
  const sub = [d.date && fmtDate(d.date), d.venue_name].filter(Boolean).join(' · ');
  return (
    <div className="doc" data-doc="statements">
      {list.map((a, ai) => {
        const fa = forArtist(d, ai);
        const flat = a.pay === 'flat';
        const r = s.artists[ai];
        return (
      <article key={`artist-${ai}`} className="paper">
        <Head org={org} kicker="Settlement" title={fa.artist || d.name} sub={sub} />
        {!final && <p className="paper-flag">Not final: the settlement isn’t locked yet</p>}
        {!flat && (
        <>
        <section>
          <h2>Tickets</h2>
          <table className="paper-table">
            <thead>
              <tr>
                <th>Tier</th>
                <th className="r">Sold</th>
                <th className="r">Price</th>
                <th className="r">Gross</th>
              </tr>
            </thead>
            <tbody>
              {d.tiers.map((t, i) => (
                <tr key={i}>
                  <td>{t.name}</td>
                  <td className="r num">
                    {t.sold} of {t.qty}
                  </td>
                  <td className="r num">{M.money2(t.price)}</td>
                  <td className="r num">{M.money2(t.sold * t.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="strong">
                <td>Gross</td>
                <td className="r num">{s.qty}</td>
                <td></td>
                <td className="r num">{M.money2(s.gross)}</td>
              </tr>
            </tfoot>
          </table>
          {d.comps > 0 && <p className="faint">Plus {d.comps} comps and guest list (no charge).</p>}
        </section>
        <section>
          <h2>Expenses</h2>
          <table className="paper-table">
            <tbody>
              {d.costs
                .filter((c) => c.actual)
                .map((c, i) => (
                  <tr key={i}>
                    <td>{c.name}</td>
                    <td className="r num">{M.money2(c.actual)}</td>
                  </tr>
                ))}
              {s.perTicket > 0 && (
                <tr>
                  <td>Ticketing and card fees ({d.ticket_fee_pct}%)</td>
                  <td className="r num">{M.money2(s.perTicket)}</td>
                </tr>
              )}
              {s.venueCut > 0 && (
                <tr>
                  <td>Venue’s share of tickets ({d.venue_door_pct}%)</td>
                  <td className="r num">{M.money2(s.venueCut)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="strong">
                <td>Total expenses</td>
                <td className="r num">{M.money2(s.cost)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        </>
        )}
        <section>
          <h2>Artist payment</h2>
          <table className="paper-table">
            <tbody>
              {!flat && (
              <>
              <tr>
                <td>Gross</td>
                <td className="r num">{M.money2(s.gross)}</td>
              </tr>
              {s.tax > 0 && (
                <tr>
                  <td>Sales tax ({d.tax_rate}%)</td>
                  <td className="r num">{M.money2(-s.tax)}</td>
                </tr>
              )}
              <tr>
                <td>Expenses</td>
                <td className="r num">{M.money2(-s.cost)}</td>
              </tr>
              {s.flat > 0 && (
                <tr>
                  <td>Support acts</td>
                  <td className="r num">{M.money2(-s.flat)}</td>
                </tr>
              )}
              <tr className="strong">
                <td>Net</td>
                <td className="r num">{M.money2(s.pctNet)}</td>
              </tr>
              </>
              )}
              <tr>
                <td>Deal</td>
                <td className="r">{dealLine(fa, flat)}</td>
              </tr>
              <tr>
                <td>Artist earns ({flat ? 'flat fee' : r.usesPct ? `${fa.artist_pct}% of net` : 'guarantee'}{r.bonus ? ' plus bonus' : ''})</td>
                <td className="r num">{M.money2(r.pay)}</td>
              </tr>
              <tr>
                <td>Deposit already paid</td>
                <td className="r num">{M.money2(-fa.deposit)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="strong">
                <td>Paid on the night</td>
                <td className="r num">{M.money2(s.dues[ai])}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        <section className="paper-sign">
          <div className="sign-grid">
            <div>
              <span className="sign-line"></span>
              <small>{d.buyer || org}</small>
            </div>
            <div>
              <span className="sign-line"></span>
              <small>For the artist</small>
            </div>
          </div>
        </section>
      </article>
        );
      })}

      {d.backers.map((_, i) => (
        <BackerStatement key={i} d={d} org={org} i={i} />
      ))}
    </div>
  );
}

/**
 * One backer's statement page. Also what a backer downloads for themselves (app/backed): it shows only them, and
 * there (`own`) the show's profit only when their payout is a share of it.
 */
export function BackerStatement({ d, org, i, own = false }: { d: Deal; org: string; i: number; own?: boolean }) {
  const s = M.settle(d);
  const b = d.backers[i];
  const p = s.payouts[i] ?? { back: 0, gain: 0, total: 0 };
  const final = d.status === 'settled';
  const sub = [d.date && fmtDate(d.date), d.venue_name].filter(Boolean).join(' · ');
  return (
    <article className="paper">
      <Head org={org} kicker="Backer statement" title={b.name} sub={`${d.name}${sub ? ` · ${sub}` : ''}`} />
      {!final && <p className="paper-flag">Not final: the settlement isn’t locked yet</p>}
      <section>
        <h2>The deal</h2>
        <p>{M.dealSentence(b, !!d.pool_shares)}</p>
        {b.note && <p className="faint">{b.note}</p>}
      </section>
      <section>
        <h2>How the night went</h2>
        <table className="paper-table">
          <tbody>
            <tr>
              <td>Tickets sold</td>
              <td className="r num">{s.qty}</td>
            </tr>
            {(!own || b.kind === 'pct' || b.kind === 'pro') && (
              <tr>
                <td>Profit after the artist and every cost</td>
                <td className="r num">{M.money2(s.profit)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <section>
        <h2>What {b.pool ? 'the SOC Fund gets' : 'you get'}</h2>
        <table className="paper-table">
          <tbody>
            <tr>
              <td>Put in</td>
              <td className="r num">{M.money2(b.amount)}</td>
            </tr>
            <tr>
              <td>Money back</td>
              <td className="r num">{M.money2(p.back)}</td>
            </tr>
            <tr>
              <td>Profit</td>
              <td className="r num">{M.money2(p.gain)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="strong">
              <td>Total paid {b.pool ? 'back to the SOC Fund' : 'to you'}</td>
              <td className="r num">{M.money2(p.total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </article>
  );
}
