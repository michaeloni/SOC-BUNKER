// The Deal Desk editor: Offer, Settlement, and Pool and backers for one event.
// The server draws every input and the starting numbers; public/js/deals.js keeps
// the numbers live as you type, using the same math (public/js/dealmath.js).

import * as M from '../../public/js/dealmath.js';
import { Fragment, type ReactNode } from 'react';
import type { Artist, Backer, Deal } from '../../lib/deals/store';
import { FUND, STATUS_INFO } from '../../lib/deals/store';
import { Card, Term } from '../parts';
import { ContactHint, ContactLink, PeopleList, type ContactRef } from '../contactLinks';
import type { DealLookup } from '../../lib/data/contacts';
import { fmtDate } from '../../lib/format';

export type View = 'offer' | 'settle' | 'backers' | 'letter' | 'statements';

const KINDS: [string, string][] = [
  ['pro', 'Split by what they put in'],
  ['pct', 'Agreed % of profit'],
  ['fixed', 'Fixed return'],
  ['flat', 'Flat bonus'],
];

/** Small (i) dot that explains a number. */
export function Info({ text }: { text: string }) {
  return (
    <span className="info" tabIndex={0} role="note" aria-label={text} data-tip={text}>
      i
    </span>
  );
}

function Field(p: {
  label: string;
  name: string;
  value: string | number;
  money?: boolean;
  pct?: boolean;
  numeric?: boolean;
  ro?: boolean;
  placeholder?: string;
  info?: string;
  tip?: string;
  type?: string;
  list?: string;
  hint?: ReactNode;
}) {
  const numeric = p.money || p.pct || p.numeric;
  return (
    <label className="f">
      <span>
        {p.tip ? <Term tip={p.tip}>{p.label}</Term> : p.label}
        {p.info && <Info text={p.info} />}
      </span>
      <span className={`affix${p.money ? ' has-pre' : ''}${p.pct ? ' has-post' : ''}`}>
        {p.money && <span className="pre">$</span>}
        <input
          className="in num"
          name={p.name}
          defaultValue={String(p.value ?? '')}
          inputMode={numeric ? 'decimal' : undefined}
          type={p.type ?? 'text'}
          readOnly={p.ro}
          placeholder={p.placeholder}
          data-calc={numeric ? '' : undefined}
          list={p.list}
          autoComplete={p.list ? 'off' : undefined}
          spellCheck={p.list || /name|venue|city|email/.test(p.name) ? false : undefined}
        />
        {p.pct && <span className="post">%</span>}
      </span>
      {p.hint}
    </label>
  );
}

function Lock({ on }: { on: boolean }) {
  return on ? <span className="pill p-hold">Locked</span> : null;
}

export function TierRow({ t, ro }: { t: Deal['tiers'][number]; ro: boolean }) {
  return (
    <tr data-row="tier">
      <td data-label="Tier">
        <input className="in" name="tiers.name" defaultValue={t.name} readOnly={ro} aria-label="Tier name" />
      </td>
      <td data-label="Qty">
        <input className="in num" name="tiers.qty" defaultValue={String(t.qty)} inputMode="numeric" readOnly={ro} data-calc="true" aria-label="Quantity" />
      </td>
      <td data-label="Price">
        <span className="affix has-pre">
          <span className="pre">$</span>
          <input className="in num" name="tiers.price" defaultValue={String(t.price)} inputMode="decimal" readOnly={ro} data-calc="true" aria-label="Price" />
        </span>
      </td>
      <td data-label="Type">
        {ro ? (
          <>
            <input type="hidden" name="tiers.vip" defaultValue={t.vip ? '1' : '0'} />
            <span className="faint">{t.vip ? 'VIP' : 'GA'}</span>
          </>
        ) : (
          <select className="in" name="tiers.vip" data-calc="true" aria-label="Ticket type" defaultValue={t.vip ? '1' : '0'}>
            <option value="0">
              GA
            </option>
            <option value="1">
              VIP
            </option>
          </select>
        )}
      </td>
      <td data-label="Gross" className="r num" data-out="tierGross">
        {M.money(t.qty * t.price)}
      </td>
      <td className="row-x">
        {!ro && (
          <button type="button" className="ibtn sm" data-remove="tier" aria-label="Remove tier">
            ×
          </button>
        )}
      </td>
    </tr>
  );
}

export function SoldRow({ t, ro }: { t: Deal['tiers'][number]; ro: boolean }) {
  return (
    <tr data-row="sold">
      <th scope="row" data-out="soldName">
        {t.name}
      </th>
      <td data-label="Sold">
        <input className="in num" name="tiers.sold" defaultValue={String(t.sold)} inputMode="numeric" readOnly={ro} data-calc="true" aria-label="Sold" />
      </td>
      <td data-label="Of" className="num faint" data-out="soldOf">
        {t.qty}
      </td>
      <td data-label="Gross" className="r num" data-out="soldGross">
        {M.money(t.sold * t.price)}
      </td>
    </tr>
  );
}

export function CostRow({ c, ro, budgetRo }: { c: Deal['costs'][number]; ro: boolean; budgetRo: boolean }) {
  return (
    <tr data-row="cost">
      <td data-label="Item">
        <input className="in" name="costs.name" defaultValue={c.name} readOnly={ro || budgetRo} aria-label="Cost name" placeholder="What it’s for" />
      </td>
      <td data-label="Budget">
        <span className="affix has-pre">
          <span className="pre">$</span>
          <input className="in num" name="costs.budget" defaultValue={String(c.budget)} inputMode="decimal" readOnly={ro || budgetRo} data-calc="true" aria-label="Budget" />
        </span>
      </td>
      <td className="row-x">
        {!ro && !budgetRo && (
          <button type="button" className="ibtn sm" data-remove="cost" aria-label="Remove cost">
            ×
          </button>
        )}
      </td>
    </tr>
  );
}

export function ActualRow({ c, ro, payers }: { c: Deal['costs'][number]; ro: boolean; payers: string[] }) {
  return (
    <tr data-row="actual">
      <th scope="row" data-out="actualName">
        {c.name || 'New cost'}
      </th>
      <td data-label="Actual">
        <span className="affix has-pre">
          <span className="pre">$</span>
          <input className="in num" name="costs.actual" defaultValue={String(c.actual)} inputMode="decimal" readOnly={ro} data-calc="true" aria-label="Actual" />
        </span>
      </td>
      <td data-label="Paid by">
        <input className="in" spellCheck={false} name="costs.paid_by" defaultValue={c.paid_by} readOnly={ro} list="payers" aria-label="Paid by" placeholder="SOC Fund" />
      </td>
      <td data-label="Receipt">
        <select className="in" name="costs.receipt" aria-label="Receipt" disabled={ro} defaultValue={c.receipt ? '1' : '0'}>
          <option value="0">
            No
          </option>
          <option value="1">
            Yes
          </option>
        </select>
        {ro && <input type="hidden" name="costs.receipt" defaultValue={c.receipt ? '1' : '0'} />}
      </td>
    </tr>
  );
}

/** One act on the bill: who, their role, how they're paid, and their agent. */
/** One act on the bill: a header (billing number, name, role, what they get at a sellout), then their terms and agent. */
export function ArtistRow({
  a,
  ro,
  people = [],
  extra,
  n = 0,
  lead = false,
  pay = 0,
}: {
  a: Artist;
  ro: boolean;
  people?: ContactRef[];
  extra?: ReactNode;
  n?: number;
  lead?: boolean;
  pay?: number;
}) {
  const vs = a.pay !== 'flat';
  const role = M.ROLES.find(([v]) => v === a.role)?.[1] ?? 'Headliner';
  const top = a.role === 'headliner' || a.role === 'co';
  const sel = (name: string, value: string, opts: string[][], label: string, tip?: string) => (
    <label className="f">
      {tip ? <Term tip={tip}>{label}</Term> : label}
      <select className="in" name={name} data-calc="true" disabled={ro} defaultValue={value}>
        {opts.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {ro && <input type="hidden" name={name} defaultValue={value} />}
    </label>
  );
  return (
    <div className="artist-row" data-row="artist" data-lead={lead ? 'true' : undefined} data-top={top ? 'true' : undefined}>
      <div className="artist-head">
        <span className="artist-no num" data-out="artistNo">
          {n || ''}
        </span>
        <span className="artist-id">
          <b className="artist-name" data-out="artistName">
            {a.name || 'New artist'}
          </b>
          <span className={`pill ${top ? 'p-ok' : 'p-out'}`} data-out="artistRole">
            {role}
          </span>
        </span>
        <span className="artist-pay">
          <b className="num" data-out="artistPay">
            {M.money(pay)}
          </b>
          <small data-out="artistPayNote">{vs ? 'at a sellout' : 'flat fee'}</small>
        </span>
        {!ro && (
          <button type="button" className="ibtn sm" data-remove="artist" aria-label="Remove artist">
            ×
          </button>
        )}
      </div>
      <div className="artist-body">
        <div className="artist-top">
          <Field label="Artist" name="artists.name" value={a.name} ro={ro} list="artist-list" hint={<ContactHint name={a.name} people={people} kind="artist" extra={extra} />} />
          {sel('artists.role', a.role, M.ROLES, 'Role')}
          {sel('artists.pay', a.pay, [['vs', 'Guarantee vs %'], ['flat', 'Flat fee']], 'Pay', 'Guarantee vs %: the artist gets the guarantee, or their % of net if that comes to more. Flat fee: a set amount, paid before any % deals.')}
        </div>
        <div className="form artist-terms">
          <label className="f">
            <span data-out="feeLabel">{vs ? 'Guarantee' : 'Fee'}</span>
            <span className="affix has-pre">
              <span className="pre">$</span>
              <input className="in num" name="artists.fee" defaultValue={String(a.fee)} inputMode="decimal" readOnly={ro} data-calc="true" />
            </span>
          </label>
          <label className="f" data-show-pay="vs" hidden={!vs}>
            % of net, whichever is greater
            <span className="affix has-post">
              <input className="in num" name="artists.pct" defaultValue={String(a.pct)} inputMode="decimal" readOnly={ro} data-calc="true" />
              <span className="post">%</span>
            </span>
          </label>
          <label className="f" data-show-pay="vs" hidden={!vs}>
            Bonus at tickets sold
            <input className="in num" name="artists.bonus_at" defaultValue={String(a.bonus_at)} inputMode="decimal" readOnly={ro} data-calc="true" />
          </label>
          <label className="f" data-show-pay="vs" hidden={!vs}>
            Bonus
            <span className="affix has-pre">
              <span className="pre">$</span>
              <input className="in num" name="artists.bonus_amount" defaultValue={String(a.bonus_amount)} inputMode="decimal" readOnly={ro} data-calc="true" />
            </span>
          </label>
          <label className="f">
            Deposit
            <span className="affix has-pre">
              <span className="pre">$</span>
              <input className="in num" name="artists.deposit" defaultValue={String(a.deposit)} inputMode="decimal" readOnly={ro} data-calc="true" />
            </span>
          </label>
        </div>
        <p className="artist-say" data-out="artistSay"></p>
        <div className="artist-agent">
          <p className="artist-sub">Agent</p>
          <div className="form artist-agent-fields">
            <Field label="Name" name="artists.agent_name" value={a.agent_name} list="agent-list" placeholder="Who their offer goes to" />
            <Field label="Email" name="artists.agent_email" value={a.agent_email} type="email" />
          </div>
          <p className="fill-note" data-fill-note="agent" hidden></p>
        </div>
      </div>
    </div>
  );
}

export function BackerCard({ b, ro, poolShares, people = [] }: { b: Backer; ro: boolean; poolShares: boolean; people?: ContactRef[] }) {
  return (
    <div className="card backer" data-row="backer">
      <input type="hidden" name="backers.pool" defaultValue={b.pool ? '1' : '0'} />
      <div className="chead">
        <h3 data-out="backerTitle">{b.pool ? FUND : b.name || 'New backer'}</h3>
        {!b.pool && !ro && (
          <button type="button" className="ibtn sm" data-remove="backer" aria-label="Remove backer">
            ×
          </button>
        )}
      </div>
      <p className="deal-sentence" data-out="backerSentence">
        {M.dealSentence(b, poolShares)}
      </p>
      <div className="form">
        {b.pool ? (
          <input type="hidden" name="backers.name" defaultValue={FUND} />
        ) : (
          <>
            <Field label="Name" name="backers.name" value={b.name} ro={ro} list="people-list" hint={<ContactHint name={b.name} people={people} kind="other" />} />
            <p className="fill-note" data-fill-note="backer" hidden></p>
          </>
        )}
        <Field label="Puts in" tip="Money this backer puts up before the show." name="backers.amount" value={b.amount} money ro={ro} />
        {b.pool ? (
          <>
            <input type="hidden" name="backers.kind" defaultValue="pro" />
            <input type="hidden" name="backers.value" defaultValue="0" />
            <input type="hidden" name="backers.max" defaultValue="0" />
            <input type="hidden" name="backers.min" defaultValue="0" />
            <input type="hidden" name="backers.risk" defaultValue="share" />
            <input type="hidden" name="backers.note" defaultValue="" />
          </>
        ) : (
          <>
            <label className="f">
              What they get
              <select className="in" name="backers.kind" data-calc="true" disabled={ro} defaultValue={b.kind}>
                {KINDS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              {ro && <input type="hidden" name="backers.kind" defaultValue={b.kind} />}
            </label>
            <label className="f" data-show-kind="pct fixed flat">
              <span data-out="valueLabel">{b.kind === 'flat' ? 'Bonus ($)' : b.kind === 'fixed' ? 'Return on money in (%)' : 'Their % of profit'}</span>
              <input className="in num" name="backers.value" defaultValue={String(b.value)} inputMode="decimal" readOnly={ro} data-calc="true" />
            </label>
            <Field label="Most profit (0 = no cap)" tip="Their profit stops here. Anything over it goes to the SOC Fund." name="backers.max" value={b.max} money ro={ro} />
            <Field label="Minimum profit" tip="If the night makes money, they get at least this, topped up from the SOC Fund’s share." name="backers.min" value={b.min} money ro={ro} />
            <label className="f">
              If the night loses money
              <select className="in" name="backers.risk" data-calc="true" disabled={ro} defaultValue={b.risk}>
                <option value="share">
                  Shares the loss
                </option>
                <option value="first">
                  Paid back first
                </option>
              </select>
              {ro && <input type="hidden" name="backers.risk" defaultValue={b.risk} />}
            </label>
            <label className="f wide-field">
              Note (shows on their statement)
              <input className="in" name="backers.note" defaultValue={b.note} readOnly={ro} placeholder="Anything special about this deal" />
            </label>
          </>
        )}
      </div>
    </div>
  );
}

export function Editor({
  d,
  view,
  canUnlock,
  letter,
  statements,
  people = [],
  artistNames = [],
  covers = [],
  lookup,
}: {
  d: Deal;
  view: View;
  canUnlock: boolean;
  letter: ReactNode;
  statements: ReactNode;
  people?: ContactRef[];
  artistNames?: string[];
  covers?: ContactRef[];
  lookup?: DealLookup;
}) {
  const locked = d.status === 'locked' || d.status === 'settled';
  const settled = d.status === 'settled';
  const sell = M.run(d);
  const be = M.breakEven(d);
  const beVip = M.breakEven(d, true);
  const vs = M.versusPoint(d);
  const lead = M.leadIndex(d);
  const s = M.settle(d);
  const fund = M.funding(d);
  const poolShares = !!d.pool_shares;
  const bev = M.breakEvenView(d, be, beVip, sell.qty);
  const beShare = bev.share;
  const payers = [FUND, 'Venue', ...d.backers.filter((b) => !b.pool).map((b) => b.name)];
  const shares = [0.4, 0.6, 0.8, 1];

  const tab = (v: View, label: string) => (
    <a className="seg-item" href={`?view=${v}`} data-view-tab={v} aria-current={view === v ? 'page' : undefined}>
      {view === v && <span className="dot"></span>}
      {label}
    </a>
  );

  return (
    <form method="post" action={`/deals/${d.id}/save`} id="deal" data-status={d.status} data-view={view}>
      <input type="hidden" name="view" defaultValue={view} data-view-input="true" />
      <template data-tpl="tier">
        <TierRow t={{ name: '', qty: 0, price: 0, vip: false, sold: 0 }} ro={false} />
      </template>
      <template data-tpl="sold">
        <SoldRow t={{ name: '', qty: 0, price: 0, vip: false, sold: 0 }} ro={false} />
      </template>
      <template data-tpl="cost">
        <CostRow c={{ name: '', budget: 0, actual: 0, paid_by: '', receipt: false }} ro={false} budgetRo={false} />
      </template>
      <template data-tpl="actual">
        <ActualRow c={{ name: '', budget: 0, actual: 0, paid_by: '', receipt: false }} ro={false} payers={payers} />
      </template>
      <template data-tpl="artist">
        <ArtistRow a={{ name: '', role: 'support', pay: 'flat', fee: 0, pct: 0, bonus_at: 0, bonus_amount: 0, deposit: 0, agent_name: '', agent_email: '' }} ro={false} people={people} />
      </template>
      <template data-tpl="backer">
        <BackerCard b={{ name: '', pool: false, amount: 0, kind: 'pct', value: 10, max: 0, min: 0, risk: 'share', note: '' }} ro={false} poolShares={poolShares} />
      </template>
      <datalist id="payers">
        {payers.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      <div className="deal-head">
        <div className="deal-meta">
          <span className={`pill ${STATUS_INFO[d.status].pill}`}>{d.own_show && d.status === 'locked' ? 'Plan locked' : d.own_show && d.status === 'draft' ? 'Planning' : STATUS_INFO[d.status].label}</span>
          {d.own_show ? <span className="pill p-out">Our own show</span> : null}
          {d.is_sample ? <span className="pill p-out">Practice</span> : null}
          <span className="faint">
            {[d.date && fmtDate(d.date), d.venue_name].filter(Boolean).join(' · ')}
          </span>
        </div>
        <nav className="seg tabs-seg deal-tabs" aria-label="Deal views">
          {tab('offer', 'Offer')}
          {tab('settle', 'Settlement')}
          {tab('backers', 'SOC Fund and backers')}
          {!d.own_show && tab('letter', 'Offer letter')}
          {locked && tab('statements', 'Statements')}
        </nav>
      </div>

      {/* ---------------- OFFER ---------------- */}
      <section data-view-panel="offer" hidden={view !== 'offer'}>
        <div className="bento">
          <Card className="span-4" title="Into the SOC Fund at sellout">
            <div className="big num" data-out="profit" data-sign={sell.profit < 0 ? 'neg' : ''}>
              {M.money(sell.profit)}
            </div>
            <div className="kv-row">
              <span>
                <Term tip="Tickets sold times their price, before tax, fees or costs come out.">Gross</Term> <b className="num" data-out="gross">{M.money(sell.gross)}</b>
              </span>
              <span>
                Net <Info text="What’s left from ticket money after sales tax (if it comes out of the price) and every cost." />{' '}
                <b className="num" data-out="net">{M.money(sell.net)}</b>
              </span>
              <span>
                Artist <b className="num" data-out="artist">{M.money(sell.artist)}</b>
              </span>
            </div>
            <div className="sub">
              <span data-out="qty">{sell.qty}</span> tickets · percentage beats the guarantee from{' '}
              <b className="num" data-out="versus">{vs === null ? '—' : M.money(vs)}</b> gross{' '}
              <Info text="The versus point: the gross where the artist’s % of net pays more than the guarantee." />
            </div>
          </Card>

          <Card className="span-3" title={<Term tip="The ticket that covers every cost and all artist pay. Each one after it is profit.">Break-even</Term>}>
            <svg className="gauge" viewBox="0 0 200 116" aria-hidden="true">
              <path d="M16 106a84 84 0 0 1 168 0" fill="none" stroke="var(--raised)" strokeWidth="16" strokeLinecap="round" />
              <path
                d="M16 106a84 84 0 0 1 168 0"
                fill="none"
                stroke={beShare <= 0.6 ? 'var(--accent)' : 'var(--amber)'}
                strokeWidth="16"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray={`${Math.min(1, beShare) * 100} 1000`}
                strokeOpacity={beShare > 0 ? 1 : 0}
                data-out="gauge"
              />
            </svg>
            <div className="gval">
              <b className="num" data-out="bePct">
                {bev.value}
              </b>
              <span data-out="beText">
                {bev.text}
              </span>
            </div>
          </Card>

          <Card className="span-5" title="Health checks">
            <ul className="checks" data-out="health">
              {M.health(d).map((h, i) => (
                <li key={i}>
                  <span className={`tag ${pillFor(h.level)}`}>{h.tag}</span>
                  <span className="check-text">
                    <b>{h.title}</b>
                    <span>{h.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="bento">
          <Card className="span-6" title="Show">
            <div className="form">
              <Field label="Event name" name="name" value={d.name} />
              <label className="f">
                Kind of show
                <select className="in" name="own_show" defaultValue={d.own_show ? '1' : '0'}>
                  <option value="0">Booking an artist (offer to their agent)</option>
                  <option value="1">Our own show (no offer letter, acts can play for free)</option>
                </select>
              </label>
              <Field label="Date" name="date" value={d.date} type="date" />
              <Field label="Follows (main show)" name="follows" value={d.follows} placeholder="Main show and venue" />
              <Field label="Doors" name="doors" value={d.doors} placeholder="10:00 PM" />
              <Field label="Set time" name="set_time" value={d.set_time} placeholder="12:00 to 12:30 AM" />
              <Field label="City" name="city" value={d.city} />
              <Field label="Age policy" name="age_policy" value={d.age_policy} placeholder="21+" />
              <Field
                label="Also on the bill"
                name="lineup"
                value={d.lineup}
                placeholder="Acts not paid through this deal"
                info="Paid acts go in Artists below. Anything here is added to the lineup in the promo kit."
              />
            </div>
          </Card>
          <Card className="span-6" title="Venue">
            <div className="form">
              <Field label="Venue" name="venue_name" value={d.venue_name} list="venue-list" hint={<ContactHint name={d.venue_name} people={people} kind="venue" />} />
              <p className="fill-note" data-fill-note="venue" hidden></p>
              <Field label="Address" name="venue_address" value={d.venue_address} />
              <Field label="Ticketed capacity" tip="The most tickets the venue lets us sell." name="capacity" value={d.capacity} numeric ro={locked} />
              <Field label="Venue terms" name="venue_terms" value={d.venue_terms} placeholder="Fee, bar deal, sound, security" />
              <Field label="Buyer" name="buyer" value={d.buyer} placeholder="Name, SONSOFCRISIS" />
            </div>
          </Card>
        </div>

        <div className="bento">
        <Card className="span-12 artists-card" title="Artists" action={<Lock on={locked} />}>
          <p className="lead-sm">In billing order. The first headliner is the name on the deal list and promo kit. Flat fees come off first; each % is of the net after them.</p>
          <div data-rows="artist">
            {d.artists.map((a, i) => (
              <ArtistRow
                key={i}
                a={a}
                ro={locked}
                people={people}
                n={i + 1}
                lead={i === lead}
                pay={sell.artists[i]?.pay ?? 0}
                extra={
                  i === lead &&
                  covers.length > 0 && (
                    <span className="block">
                      Represented by{' '}
                      {covers.map((c, k) => (
                        <Fragment key={c.id}>
                          {k > 0 && ', '}
                          <ContactLink name={c.name} people={covers} kind={c.kind} />
                        </Fragment>
                      ))}
                    </span>
                  )
                }
              />
            ))}
          </div>
          {!locked && (
            <button type="button" className="btn" data-add="artist">
              + Add artist
            </button>
          )}
          <div className="artist-totals">
            <div>
              <span className="muted">All artists at a sellout</span>
              <b className="num" data-out="artistsTotal">{M.money(sell.artist)}</b>
            </div>
            <div>
              <span className="muted">Deposits before the night</span>
              <b className="num" data-out="artistsDeposits">{M.money(M.deposits(d))}</b>
            </div>
            <div>
              <span className="muted">Left for the SOC Fund and backers</span>
              <b className="num" data-out="artistsLeft">{M.money(sell.profit)}</b>
            </div>
          </div>
          <p className="hint warn-text" data-out="artistsWarn" hidden={sell.artist <= sell.net}>
            At a sellout the artists get more than the night nets. Check the % and guarantees.
          </p>
        </Card>
        </div>

        <div className="bento">
          <Card className="span-8 tickets-card" title="Tickets" action={<Lock on={locked} />}>
            <p className="lead-sm">In the order they go on sale. Mark VIP so break-even can be shown with and without it.</p>
            <table className="stack-mobile edit-table">
              <thead>
                <tr>
                  <th>Tier</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Type</th>
                  <th className="r">Gross</th>
                  <th></th>
                </tr>
              </thead>
              <tbody data-rows="tier">
                {d.tiers.map((t, i) => (
                  <TierRow key={i} t={t} ro={locked} />
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>
                    {!locked && (
                      <button type="button" className="btn" data-add="tier">
                        + Add tier
                      </button>
                    )}
                  </td>
                  <td className="r num">
                    <b data-out="gross2">{M.money(sell.gross)}</b>
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </Card>

          <Card className="span-4" title="Deal" action={<Lock on={locked} />}>
            <div className="form one">
              <Field
                label="Per-ticket costs we pay"
                name="ticket_fee_pct"
                value={d.ticket_fee_pct}
                pct
                ro={locked}
                info="Ticketing and card fees we pay, as a % of gross. Fees the buyer pays on top don’t count."
              />
              <Field
                label="Venue takes % of tickets"
                name="venue_door_pct"
                value={d.venue_door_pct ?? 0}
                pct
                ro={locked}
                info="A door split: the venue’s share of ticket money after sales tax, before our ticketing fees. Leave at 0 if the venue charges a flat fee (put that in Costs)."
              />
              <label className="f">
                Sales tax
                {locked ? (
                  <>
                    <input type="hidden" name="tax_mode" defaultValue={d.tax_mode} />
                    <input className="in" readOnly defaultValue={d.tax_mode === 'included' ? 'Taken out of the price' : 'Added on top'} />
                  </>
                ) : (
                  <select className="in" name="tax_mode" data-calc="true" defaultValue={d.tax_mode}>
                    <option value="on_top">
                      Added on top
                    </option>
                    <option value="included">
                      Taken out of the price
                    </option>
                  </select>
                )}
              </label>
              <Field label="Tax rate" tip="Texas sales tax on tickets. Below it, pick if it’s in the price or added on top." name="tax_rate" value={d.tax_rate} pct ro={locked} />
            </div>
          </Card>
        </div>

        <div className="bento">
          <Card className="span-6" title="Costs (budget)" action={<Lock on={locked} />}>
            <table className="stack-mobile edit-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Budget</th>
                  <th></th>
                </tr>
              </thead>
              <tbody data-rows="cost">
                {d.costs.map((c, i) => (
                  <CostRow key={i} c={c} ro={settled} budgetRo={locked} />
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>
                    {!settled && (
                      <button type="button" className="btn" data-add="cost">
                        + Add cost
                      </button>
                    )}
                  </td>
                  <td className="num">
                    <b data-out="costTotal">{M.money(sell.fixedCost)}</b>
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </Card>

          <Card className="span-6" title="Our profit by sell-through" action={<span className="faint small">Internal, never sent</span>}>
            <div className="bars" data-out="bars">
              {shares.map((f) => {
                const p = M.profitAtShare(d, f);
                return <Bar key={f} p={p} max={Math.max(1, ...shares.map((x) => Math.abs(M.profitAtShare(d, x))))} top={f === 1} />;
              })}
            </div>
            <div className="blabels">
              {shares.map((f) => (
                <span key={f}>{M.pct(f)} sold</span>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* ---------------- SETTLEMENT ---------------- */}
      <section data-view-panel="settle" hidden={view !== 'settle'}>
        <p className="hint view-lede">The settlement is counting up the night once it’s over: what was really sold and spent, and what everyone is paid. Venues and agents call it that too.</p>
        {d.status !== 'locked' && d.status !== 'settled' && (
          <div className="flash flash-info">{d.own_show ? 'Lock the plan' : 'Lock the offer'} first, so the night is settled against what was agreed. You can still fill this in to try numbers.</div>
        )}
        <div className="bento">
          <div className="span-7 stack">
            <Card title="Tickets sold" action={<span className="faint small">From the ticketing report</span>}>
              <table className="stack-mobile edit-table">
                <thead>
                  <tr>
                    <th>Tier</th>
                    <th>Sold</th>
                    <th>Of</th>
                    <th className="r">Gross</th>
                  </tr>
                </thead>
                <tbody data-rows="sold">
                  {d.tiers.map((t, i) => (
                    <SoldRow key={i} t={t} ro={settled} />
                  ))}
                </tbody>
              </table>
              <div className="form two mt">
                <Field label="Comps and guest list" tip="Free entries. They don’t change the money." name="comps" value={d.comps} numeric ro={settled} />
                <Field
                  label="Venue owes us (− if they hold back)"
                  name="venue_owes"
                  value={d.venue_owes}
                  money
                  ro={settled}
                  info="Money the venue still owes us after the night. Use a minus sign for anything they keep back."
                />
              </div>
            </Card>
            <Card title="Expenses as paid" action={<span className="faint small">Budget <b data-out="costTotal2">{M.money(sell.fixedCost)}</b></span>}>
              <table className="stack-mobile edit-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Actual</th>
                    <th>Paid by</th>
                    <th>Receipt</th>
                  </tr>
                </thead>
                <tbody data-rows="actual">
                  {d.costs.map((c, i) => (
                    <ActualRow key={i} c={c} ro={settled} payers={payers} />
                  ))}
                </tbody>
              </table>
              <p className="hint">Add a cost that wasn’t in the budget from the Offer tab’s Costs card.</p>
            </Card>
          </div>

          <div className="span-5 stack">
            <Card title="Pay the artist tonight">
              <div className="big num" data-out="due">
                {M.money(s.due)}
              </div>
              <div className="rows" data-out="steps">
                <SettleSteps d={d} />
              </div>
            </Card>
            <Card title="Who gets what" action={<span className="pill p-ok" data-out="sProfitPill">{M.money(s.profit)} profit</span>}>
              <div data-out="payouts">
                <Payouts d={d} />
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------------- POOL AND BACKERS ---------------- */}
      <section data-view-panel="backers" hidden={view !== 'backers'}>
        <div className="bento">
          <Card className="span-6" title="Cash needed before the night">
            <div className="big num" data-out="fundNeeded">
              {M.money(fund.needed)}
            </div>
            <div className="kv-row">
              <span>
                Covered <b className="num" data-out="fundCovered">{M.money(fund.covered)}</b>
              </span>
              <span>
                Still missing <b className="num" data-out="fundMissing">{M.money(fund.missing)}</b>
              </span>
            </div>
            <div className="sub">Artist deposit plus every budgeted cost.</div>
          </Card>
          <Card className="span-6" title="SOC Fund rules for this event">
            <label className="f">
              SOC Fund takes a profit share like a backer
              <select className="in" name="pool_shares" data-calc="true" disabled={settled} defaultValue={poolShares ? '1' : '0'}>
                <option value="1">
                  Yes, split by what it put in
                </option>
                <option value="0">
                  No, outside backers share all profit
                </option>
              </select>
              {settled && <input type="hidden" name="pool_shares" defaultValue={poolShares ? '1' : '0'} />}
            </label>
            <p className="hint">
              Either way the SOC Fund keeps whatever is left after every backer is paid. <a href="/deals/pool">Open the fund ledger</a>
            </p>
          </Card>
        </div>

        <div className="backers" data-rows="backer">
          {d.backers.map((b, i) => (
            <BackerCard key={i} b={b} ro={settled} poolShares={poolShares} people={people} />
          ))}
        </div>
        {!settled && (
          <div className="btns mt">
            <button type="button" className="btn" data-add="backer">
              + Add backer
            </button>
          </div>
        )}

        <Card title="What each person gets back" className="mt">
          <p className="lead-sm">Total payout (money back plus profit) if the event sells this share of tickets.</p>
          <table className="stack-mobile">
            <thead>
              <tr>
                <th>Who</th>
                <th className="r">Puts in</th>
                {shares.map((f) => (
                  <th key={f} className="r">{M.pct(f)}</th>
                ))}
              </tr>
            </thead>
            <tbody data-out="whatif">
              <WhatIf d={d} />
            </tbody>
          </table>
        </Card>
      </section>

      {/* ---------------- OFFER LETTER ---------------- */}
      <section data-view-panel="letter" hidden={view !== 'letter'}>
        <div className="doc-bar">
          <p className="faint small doc-note" data-doc-note="true">
            The offer as it stands. Save before you send it.
          </p>
          <div className="btns">
            {d.artists.length > 1 && (
              <select className="in letter-pick" data-letter-pick="true" defaultValue={String(lead)} aria-label="Letter for">
                {d.artists.map((a, i) => (
                  <option key={i} value={i}>
                    {`Letter for ${a.name || `artist ${i + 1}`}`}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="btn" data-copy={`#offer-email-${lead}`} data-letter-copy="true">
              Copy as email
            </button>
            {d.artists.map((a, i) =>
              a.agent_email ? (
                <a
                  key={i}
                  className="btn"
                  data-letter-mail={i}
                  hidden={i !== lead}
                  href={`mailto:${encodeURIComponent(a.agent_email)}?subject=${encodeURIComponent(`Offer: ${a.name || 'Artist'}`)}`}
                >
                  Email {a.agent_name ? a.agent_name.trim().split(/\s+/)[0] : 'the agent'}
                </a>
              ) : null,
            )}
            {d.status === 'draft' && (
              <button className="btn" type="submit" formAction={`/deals/${d.id}/sent`}>
                Mark as sent
              </button>
            )}
            <button type="button" className="btn pri" data-print-doc="letter">
              Save as PDF
            </button>
          </div>
        </div>
        <div data-doc-slot="letter">{letter}</div>
      </section>

      {/* ---------------- STATEMENTS ---------------- */}
      {locked && (
        <section data-view-panel="statements" hidden={view !== 'statements'}>
          <div className="doc-bar">
            <p className="faint small doc-note" data-doc-note="true">
              {settled ? 'The artist’s statement, then one page for each backer.' : 'Not final until the settlement is locked.'}
            </p>
            <div className="btns">
              <a className="btn" href={`/deals/${d.id}/settlement.xlsx`} download>
                Download Excel
              </a>
              <button type="button" className="btn pri" data-print-doc="statements">
                Save as PDF
              </button>
            </div>
          </div>
          <div data-doc-slot="statements">{statements}</div>
        </section>
      )}

      {/* Suggestions from Contacts for the venue, artist and backer names. */}
      <PeopleList id="venue-list" people={people} kinds={['venue']} />
      <PeopleList id="agent-list" people={people} kinds={['agent', 'manager']} />
      {/* Partner splits, so the live maths in deals.js takes them out of the SOC Fund's share too. */}
      <script type="application/json" id="deal-partners" dangerouslySetInnerHTML={{ __html: JSON.stringify(d.partners ?? []).replace(/</g, '\\u003c') }} />
      {/* What public/js/deals.js can fill in from (venue details, agents, backers' last terms). */}
      {lookup && <div hidden data-lookup={JSON.stringify(lookup)}></div>}
      <datalist id="artist-list">
        {artistNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <PeopleList id="people-list" people={people} />
      <div className="savebar" data-savebar="true">
        <span className="faint small" data-dirty-note="true">
          {settled ? 'Settled and locked.' : 'All changes saved.'}
        </span>
        <div className="btns">
          {!settled && (
            <button className="btn pri" type="submit">
              Save
            </button>
          )}
          {d.status === 'draft' || d.status === 'sent' ? (
            <button className="btn" type="submit" formAction={`/deals/${d.id}/lock`} data-confirm={d.own_show ? 'Lock the plan? The lineup pay, tickets and budget freeze, and the SOC Fund’s money in is recorded in the ledger.' : 'Lock the offer? The deal terms freeze, and the SOC Fund’s money in is recorded in the ledger.'} data-confirm-ok={d.own_show ? 'Lock the plan' : 'Lock offer'}>
              {d.own_show ? 'Lock the plan' : 'Lock offer'}
            </button>
          ) : null}
          {d.status === 'locked' && (
            <>
              <button className="btn" type="submit" formAction={`/deals/${d.id}/settle`} data-confirm="Lock the settlement? The numbers freeze and the SOC Fund’s payout goes into the ledger." data-confirm-ok="Lock settlement">
                Lock settlement
              </button>
              {canUnlock && (
                <button className="btn ghost" type="submit" formAction={`/deals/${d.id}/unlock`} data-confirm="Unlock the offer? The ledger gets a matching reversal." data-confirm-ok="Unlock">
                  Unlock offer
                </button>
              )}
            </>
          )}
          {settled && (
            <>
              <a className="btn" href="?view=statements">
                Statements
              </a>
              {canUnlock && (
                <button className="btn ghost" type="submit" formAction={`/deals/${d.id}/reopen`} data-confirm-ok="Reopen" data-confirm="Reopen the settlement? The SOC Fund payout is reversed in the ledger until you lock it again.">
                  Reopen settlement
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </form>
  );
}

export function pillFor(level: string) {
  return level === 'ok' ? 'p-ok' : level === 'hold' ? 'p-hold' : 'p-bad';
}

function Bar({ p, max, top }: { p: number; max: number; top: boolean }) {
  return (
    <div className="bar-col">
      <span className={`num bar-v${p < 0 ? ' neg' : ''}`}>{M.money(p)}</span>
      <div className={`bar${p < 0 ? ' neg' : top ? ' on' : ''}`} style={{ height: `${(Math.abs(p) / max) * 82}%` }}></div>
    </div>
  );
}

export function SettleSteps({ d }: { d: Deal }) {
  const s = M.settle(d);
  const al = M.artistLines(d, s);
  const total = d.tiers.reduce((a, t) => a + t.qty, 0);
  const rows: [string, string, boolean?][] = [
    ['Tickets sold', `${s.qty} of ${total}${d.comps ? ` · ${d.comps} comps` : ''}`],
    ['Gross', M.money(s.gross)],
    ...(s.tax ? ([['Sales tax', M.money(-s.tax)]] as [string, string][]) : []),
    ['Expenses', M.money(-s.cost)],
    ['Net', M.money(s.net), true],
    ...al.lines.map(([l, v]) => [l, M.money(v)] as [string, string]),
    [al.deposit[0], M.money(al.deposit[1])],
    ...(s.venueOwes ? ([['Venue balance', M.money(s.venueOwes)]] as [string, string][]) : []),
    [al.profitLabel, M.money(s.profit), true],
  ];
  return (
    <>
      {rows.map(([l, v, b]) => (
        <div key={l} className="row">
          <span className="muted">{l}</span>
          <span className={`num${b ? ' strong' : ''}`}>{v}</span>
        </div>
      ))}
    </>
  );
}

export function Payouts({ d }: { d: Deal }) {
  const s = M.settle(d);
  const max = Math.max(1, ...s.payouts.map((p: { total: number }) => p.total));
  return (
    <>
      {d.backers.map((b, i) => (
        <Fragment key={i}>
          <div className="row">
            <span className="who">
              <span className="av">{(b.name || '?').slice(0, 2).toUpperCase()}</span>
              <span>
                {b.name}
                <small>
                  {M.dealShort(b, !!d.pool_shares)} · {M.money(b.amount)} in
                </small>
              </span>
            </span>
            <b className="num">{M.money(s.payouts[i]?.total ?? 0)}</b>
          </div>
          <div className="track">
            <b style={b.pool ? { width: `${((s.payouts[i]?.total ?? 0) / max) * 100}%` } : { width: `${((s.payouts[i]?.total ?? 0) / max) * 100}%`, background: 'var(--line2)' }}></b>
          </div>
        </Fragment>
      ))}
      {s.partnerTotal > 0 && (
        <div className="row">
          <span className="muted">Partners, out of the SOC Fund’s share</span>
          <b className="num">{M.money(s.partnerTotal)}</b>
        </div>
      )}
    </>
  );
}

export function WhatIf({ d }: { d: Deal }) {
  const shares = [0.4, 0.6, 0.8, 1];
  const cols = shares.map((f) => M.payouts(d, M.profitAtShare(d, f)));
  return (
    <>
      {d.backers.map((b, i) => (
        <tr key={i}>
          <th scope="row">{b.name}</th>
          <td data-label="Puts in" className="r num">
            {M.money(b.amount)}
          </td>
          {shares.map((f, k) => {
            const v = cols[k][i]?.total ?? 0;
            return (
              <td key={f} data-label={`${M.pct(f)} sold`} className={`r num${v < b.amount ? ' neg' : ''}`}>
                {M.money(v)}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

