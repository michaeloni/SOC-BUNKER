// Pages meant to leave the building: the offer letter, the artist's settlement
// statement and each backer's statement. White paper style, made to print or save as PDF.

import type { Child } from 'hono/jsx';
import * as M from '../../public/js/dealmath.js';
import type { Deal } from './store';
import { APP_VERSION } from '../lib/whats-new';
import { fmtDate } from './editor';

function Paper(p: { title: string; org: string; app: string; d: Deal; tools: Child; children: Child }) {
  return (
    <html lang="en" data-mode="light">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>{`${p.title} · ${p.app}`}</title>
        <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Archivo:wdth,wght@125,800&display=swap"
        />
        <link rel="stylesheet" href={`/css/app.css?v=${APP_VERSION}`} />
        <script src={`/js/app.js?v=${APP_VERSION}`} defer></script>
      </head>
      <body class="paper-body">
        <div class="paper-tools">
          <a class="btn ghost" href={`/deals/${p.d.id}`}>
            ← Back to the event
          </a>
          <div class="btns">{p.tools}</div>
        </div>
        {p.children}
      </body>
    </html>
  );
}

function Head({ org, kicker, title, sub }: { org: string; kicker: string; title: string; sub: string }) {
  return (
    <header class="paper-head">
      <div class="brand">
        {/* A real image, not a CSS mask: browsers skip background colours when printing, which hid the logo in PDFs. */}
        <img class="paper-logo" src="/brand/soc-logo.svg" alt="" aria-hidden="true" />
        <span class="brand-text">
          <span class="org">{org}</span>
        </span>
      </div>
      <div class="paper-kicker">{kicker}</div>
      <h1 class="serif">{title}</h1>
      <p class="paper-sub">{sub}</p>
    </header>
  );
}

function KV({ rows }: { rows: [string, Child][] }) {
  return (
    <dl class="paper-kv">
      {rows
        .filter(([, v]) => v !== '' && v != null)
        .map(([k, v]) => (
          <>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </>
        ))}
    </dl>
  );
}

function dealLine(d: Deal) {
  const parts = [];
  if (d.guarantee && d.artist_pct) parts.push(`${M.money(d.guarantee)} guarantee vs ${d.artist_pct}% of net, whichever is greater`);
  else if (d.guarantee) parts.push(`${M.money(d.guarantee)} flat guarantee`);
  else parts.push(`${d.artist_pct}% of net`);
  if (d.bonus_at > 0 && d.bonus_amount > 0) parts.push(`plus a ${M.money(d.bonus_amount)} bonus at ${d.bonus_at} tickets sold`);
  return parts.join(', ');
}

export function letterEmail(d: Deal, org: string): string {
  const sell = M.run(d);
  const lines = [
    `Offer: ${d.artist || 'Artist'}${d.date ? `, ${fmtDate(d.date)}` : ''}`,
    '',
    `Hi, here is our offer for ${d.artist || 'the artist'}${d.follows ? ` (following ${d.follows})` : ''}.`,
    '',
    `Date: ${d.date ? fmtDate(d.date) : 'TBC'}`,
    `Venue: ${[d.venue_name, d.venue_address].filter(Boolean).join(', ') || 'TBC'}`,
    d.doors && `Doors: ${d.doors}`,
    d.set_time && `Set: ${d.set_time}`,
    d.age_policy && `Ages: ${d.age_policy}`,
    d.capacity ? `Ticketed capacity: ${d.capacity}` : '',
    '',
    `Deal: ${dealLine(d)}.`,
    d.deposit ? `Deposit: ${M.money(d.deposit)} on signing, balance paid on the night.` : '',
    '',
    'Ticket scaling:',
    ...d.tiers.map((t) => `  ${t.name}: ${t.qty} at ${M.money2(t.price)}`),
    `Gross potential: ${M.money(sell.gross)}`,
    `Show costs: ${M.money(sell.cost)}`,
    `Net potential: ${M.money(sell.net)}`,
    '',
    'This offer is subject to a signed agreement.',
    '',
    d.buyer || org,
  ];
  return (lines.filter((l) => typeof l === 'string') as string[]).join('\n').replace(/\n{3,}/g, '\n\n');
}

export function Letter({ d, org, app, email }: { d: Deal; org: string; app: string; email: string }) {
  const sell = M.run(d);
  return (
    <Paper
      title={`Offer: ${d.artist || d.name}`}
      org={org}
      app={app}
      d={d}
      tools={
        <>
          <button type="button" class="btn" data-copy="#offer-email">
            Copy as email
          </button>
          {d.status === 'draft' && (
            <form method="post" action={`/deals/${d.id}/sent`}>
              <button class="btn" type="submit">
                Mark as sent
              </button>
            </form>
          )}
          <button type="button" class="btn pri" data-print>
            Save as PDF
          </button>
        </>
      }
    >
      <textarea id="offer-email" class="visually-hidden" readonly aria-hidden="true" tabindex={-1}>
        {email}
      </textarea>
      <article class="paper">
        <Head org={org} kicker="Offer" title={d.artist || 'Artist'} sub={[d.date && fmtDate(d.date), d.venue_name, d.city].filter(Boolean).join(' · ')} />
        {d.status === 'draft' && <p class="paper-flag">Draft</p>}
        <section>
          <h2>The show</h2>
          <KV
            rows={[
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
          <p class="paper-deal">{dealLine(d)}.</p>
          <KV
            rows={[
              ['Deposit', d.deposit ? `${M.money(d.deposit)} on signing, balance paid on the night` : ''],
              ['Net', `Gross ticket sales${d.tax_mode === 'included' ? ' less sales tax' : ''}, less show costs and ticketing fees`],
            ]}
          />
        </section>
        <section>
          <h2>Ticket scaling</h2>
          <table class="paper-table">
            <thead>
              <tr>
                <th>Tier</th>
                <th class="r">Qty</th>
                <th class="r">Price</th>
                <th class="r">Gross</th>
              </tr>
            </thead>
            <tbody>
              {d.tiers.map((t) => (
                <tr>
                  <td>{t.name}</td>
                  <td class="r num">{t.qty}</td>
                  <td class="r num">{M.money2(t.price)}</td>
                  <td class="r num">{M.money(t.qty * t.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Gross potential</td>
                <td class="r num">{sell.qty}</td>
                <td></td>
                <td class="r num">{M.money(sell.gross)}</td>
              </tr>
              {sell.tax > 0 && (
                <tr>
                  <td>Sales tax</td>
                  <td></td>
                  <td></td>
                  <td class="r num">{M.money(-sell.tax)}</td>
                </tr>
              )}
              <tr>
                <td>Show costs and fees</td>
                <td></td>
                <td></td>
                <td class="r num">{M.money(-sell.cost)}</td>
              </tr>
              <tr class="strong">
                <td>Net potential</td>
                <td></td>
                <td></td>
                <td class="r num">{M.money(sell.net)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        <section class="paper-sign">
          <p>This offer is subject to a signed agreement.</p>
          <div class="sign-grid">
            <div>
              <span class="sign-line"></span>
              <small>{d.buyer || org}</small>
            </div>
            <div>
              <span class="sign-line"></span>
              <small>For the artist</small>
            </div>
          </div>
        </section>
      </article>
    </Paper>
  );
}

export function Statements({ d, org, app }: { d: Deal; org: string; app: string }) {
  const s = M.settle(d);
  const final = d.status === 'settled';
  const sub = [d.date && fmtDate(d.date), d.venue_name].filter(Boolean).join(' · ');
  return (
    <Paper
      title={`Statements: ${d.name}`}
      org={org}
      app={app}
      d={d}
      tools={
        <button type="button" class="btn pri" data-print>
          Save as PDF
        </button>
      }
    >
      <article class="paper">
        <Head org={org} kicker="Settlement" title={d.artist || d.name} sub={sub} />
        {!final && <p class="paper-flag">Not final: the settlement isn’t locked yet</p>}
        <section>
          <h2>Tickets</h2>
          <table class="paper-table">
            <thead>
              <tr>
                <th>Tier</th>
                <th class="r">Sold</th>
                <th class="r">Price</th>
                <th class="r">Gross</th>
              </tr>
            </thead>
            <tbody>
              {d.tiers.map((t) => (
                <tr>
                  <td>{t.name}</td>
                  <td class="r num">
                    {t.sold} of {t.qty}
                  </td>
                  <td class="r num">{M.money2(t.price)}</td>
                  <td class="r num">{M.money2(t.sold * t.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr class="strong">
                <td>Gross</td>
                <td class="r num">{s.qty}</td>
                <td></td>
                <td class="r num">{M.money2(s.gross)}</td>
              </tr>
            </tfoot>
          </table>
          {d.comps > 0 && <p class="faint">Plus {d.comps} comps and guest list (no charge).</p>}
        </section>
        <section>
          <h2>Expenses</h2>
          <table class="paper-table">
            <tbody>
              {d.costs
                .filter((c) => c.actual)
                .map((c) => (
                  <tr>
                    <td>{c.name}</td>
                    <td class="r num">{M.money2(c.actual)}</td>
                  </tr>
                ))}
              {s.perTicket > 0 && (
                <tr>
                  <td>Ticketing and card fees ({d.ticket_fee_pct}%)</td>
                  <td class="r num">{M.money2(s.perTicket)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr class="strong">
                <td>Total expenses</td>
                <td class="r num">{M.money2(s.cost)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        <section>
          <h2>Artist payment</h2>
          <table class="paper-table">
            <tbody>
              <tr>
                <td>Gross</td>
                <td class="r num">{M.money2(s.gross)}</td>
              </tr>
              {s.tax > 0 && (
                <tr>
                  <td>Sales tax ({d.tax_rate}%)</td>
                  <td class="r num">{M.money2(-s.tax)}</td>
                </tr>
              )}
              <tr>
                <td>Expenses</td>
                <td class="r num">{M.money2(-s.cost)}</td>
              </tr>
              <tr class="strong">
                <td>Net</td>
                <td class="r num">{M.money2(s.net)}</td>
              </tr>
              <tr>
                <td>Deal</td>
                <td class="r">{dealLine(d)}</td>
              </tr>
              <tr>
                <td>Artist earns ({s.usesPct ? `${d.artist_pct}% of net` : 'guarantee'}{s.bonus ? ' plus bonus' : ''})</td>
                <td class="r num">{M.money2(s.artist)}</td>
              </tr>
              <tr>
                <td>Deposit already paid</td>
                <td class="r num">{M.money2(-d.deposit)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="strong">
                <td>Paid on the night</td>
                <td class="r num">{M.money2(s.due)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        <section class="paper-sign">
          <div class="sign-grid">
            <div>
              <span class="sign-line"></span>
              <small>{d.buyer || org}</small>
            </div>
            <div>
              <span class="sign-line"></span>
              <small>For the artist</small>
            </div>
          </div>
        </section>
      </article>

      {d.backers.map((b, i) => {
        const p = s.payouts[i] ?? { back: 0, gain: 0, total: 0 };
        return (
          <article class="paper">
            <Head org={org} kicker="Backer statement" title={b.name} sub={`${d.name}${sub ? ` · ${sub}` : ''}`} />
            {!final && <p class="paper-flag">Not final: the settlement isn’t locked yet</p>}
            <section>
              <h2>The deal</h2>
              <p>{M.dealSentence(b, !!d.pool_shares)}</p>
              {b.note && <p class="faint">{b.note}</p>}
            </section>
            <section>
              <h2>How the night went</h2>
              <table class="paper-table">
                <tbody>
                  <tr>
                    <td>Tickets sold</td>
                    <td class="r num">{s.qty}</td>
                  </tr>
                  <tr>
                    <td>Profit after the artist and every cost</td>
                    <td class="r num">{M.money2(s.profit)}</td>
                  </tr>
                </tbody>
              </table>
            </section>
            <section>
              <h2>What {b.pool ? 'the pool gets' : 'you get'}</h2>
              <table class="paper-table">
                <tbody>
                  <tr>
                    <td>Put in</td>
                    <td class="r num">{M.money2(b.amount)}</td>
                  </tr>
                  <tr>
                    <td>Money back</td>
                    <td class="r num">{M.money2(p.back)}</td>
                  </tr>
                  <tr>
                    <td>Profit</td>
                    <td class="r num">{M.money2(p.gain)}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr class="strong">
                    <td>Total paid {b.pool ? 'back to the pool' : 'to you'}</td>
                    <td class="r num">{M.money2(p.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          </article>
        );
      })}
    </Paper>
  );
}
