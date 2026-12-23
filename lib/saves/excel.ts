// Excel downloads from the Deal Desk. They only read: every figure comes from the same maths as the
// statements (public/js/dealmath.js), rounded to the cent exactly as the app shows it.
//   GET /deals/:id/settlement.xlsx   one show: settlement, artist payment, each backer
//   GET /deals/pool/payouts.xlsx?year=2026   a year for the accountant: shows, backer payouts, 1099 check, pool ledger

import type { Ctx } from '../actions';
import { logStatement } from '../db';
import * as M from '../../public/js/dealmath.js';
import { FUND, fundLabel, getDeal, type Deal } from '../deals/store';
import { dealLine, forArtist } from '../../components/deals/print';
import { fmtDate } from '../format';
import { todayCentral } from '../radar/flags';
import { xlsx, XLSX_TYPE, type Cell, type Sheet } from '../xlsx';

const TOOL = 'deal-desk';
const who = (c: Ctx) => c.get('user').email;

/** The number the app shows, to the cent: read back from the app's own money format. */
const cents = (v: number) => Number(M.money2(v).replace('−', '-').replace(/[$,]/g, ''));
const $ = (v: number): Cell => ({ v: cents(v), s: 'money' });
const $b = (v: number): Cell => ({ v: cents(v), s: 'moneyBold' });
const head = (...h: string[]): Cell[] => h.map((v) => ({ v, s: 'head' }));
const b = (v: string): Cell => ({ v, s: 'bold' });
const note = (v: string): Cell => ({ v, s: 'note' });

/** 1099-NEC threshold by the year the money was paid (IRS: $600 through 2025, $2,000 from 2026, inflation adjusted from 2027). */
export const necThreshold = (year: number) => (year <= 2025 ? 600 : 2000);

const fileName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'show';

const send = (bytes: Uint8Array, name: string) =>
  new Response(bytes.buffer as ArrayBuffer, {
    headers: { 'content-type': XLSX_TYPE, 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' },
  });

function settlementSheets(d: Deal, org: string): Sheet[] {
  const s = M.settle(d);
  const list = M.artistsOf(d);
  const final = d.status === 'settled';
  const sub = [d.date && fmtDate(d.date), d.venue_name].filter(Boolean).join(' · ');
  const rows: Cell[][] = [
    [{ v: `${d.artist || d.name}: settlement`, s: 'title' }],
    [sub],
    [note(final ? `Final. From ${org}'s BUNKER, ${todayCentral()}.` : 'Not final: the settlement isn’t locked yet.')],
    [],
    head('Tickets', 'Sold', 'Of', 'Price', 'Gross'),
    ...d.tiers.map((t): Cell[] => [t.name, t.sold, t.qty, $(t.price), $(t.sold * t.price)]),
    [b('Gross'), { v: s.qty, s: 'int' }, null, null, $b(s.gross)],
    ...(d.comps > 0 ? [[note(`Plus ${d.comps} comps and guest list (no charge).`)]] : []),
    [],
    head('Expenses', '', '', '', 'Amount'),
    ...d.costs.filter((c) => c.actual).map((c): Cell[] => [c.name, null, null, null, $(c.actual)]),
    ...(s.perTicket > 0 ? [[`Ticketing and card fees (${d.ticket_fee_pct}%)`, null, null, null, $(s.perTicket)]] : []),
    ...(s.venueCut > 0 ? [[`Venue’s share of tickets (${d.venue_door_pct}%)`, null, null, null, $(s.venueCut)]] : []),
    [b('Total expenses'), null, null, null, $b(s.cost)],
    [],
    head('Artist payment', '', '', '', 'Amount'),
    ['Gross', null, null, null, $(s.gross)],
    ...(s.tax > 0 ? [[`Sales tax (${d.tax_rate}%)`, null, null, null, $(-s.tax)]] : []),
    ['Expenses', null, null, null, $(-s.cost)],
    [b('Net'), null, null, null, $b(s.net)],
    ...(list.length === 1
      ? [
          ['Deal', dealLine(d)],
          [`Artist earns (${s.usesPct ? `${d.artist_pct}% of net` : 'guarantee'}${s.bonus ? ' plus bonus' : ''})`, null, null, null, $(s.artist)],
          ['Deposit already paid', null, null, null, $(-d.deposit)],
          [b('Paid on the night'), null, null, null, $b(s.due)],
        ]
      : [
          ...(s.flat > 0 ? [['Net after flat fees (each % is of this)', null, null, null, $(s.pctNet)]] : []),
          ...list.flatMap((a, i): Cell[][] => {
            const r = s.artists[i];
            const how = a.pay === 'flat' ? 'flat fee' : r.usesPct ? `${a.pct}% of net` : 'guarantee';
            return [
              [b(a.name || `Artist ${i + 1}`), dealLine(forArtist(d, i), a.pay === 'flat')],
              [`Earns (${how}${r.bonus ? ' plus bonus' : ''})`, null, null, null, $(r.pay)],
              ['Deposit already paid', null, null, null, $(-a.deposit)],
              [b('Paid on the night'), null, null, null, $b(s.dues[i])],
            ];
          }),
          [b('All artists'), null, null, null, $b(s.artist)],
        ]),
  ];
  const backers: Cell[][] = [
    [{ v: `${d.name}: backers`, s: 'title' }],
    [sub],
    [note(`Tickets sold ${s.qty}. Profit after the ${list.length > 1 ? 'artists' : 'artist'} and every cost: ${M.money2(s.profit)}.`)],
    [],
    head('Backer', 'The deal', 'Put in', 'Money back', 'Profit', 'Total paid'),
    ...d.backers.map((x, i): Cell[] => {
      const p = s.payouts[i] ?? { back: 0, gain: 0, total: 0 };
      return [x.pool ? FUND : x.name, M.dealSentence(x, !!d.pool_shares), $(x.amount), $(p.back), $(p.gain), $b(p.total)];
    }),
  ];
  return [
    { name: 'Settlement', cols: [44, 12, 8, 12, 14], rows },
    { name: 'Backers', cols: [22, 60, 12, 13, 12, 13], rows: backers, freeze: 5 },
  ];
}

export const settlementXlsx = async (c: Ctx) => {
  const d = await getDeal(c.env.DB, Number(c.req.param('id')));
  if (!d) return new Response('Not found', { status: 404 });
  const bytes = xlsx(settlementSheets(d, c.env.ORG_NAME), `${d.name} settlement`);
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: d.id, action: 'export', summary: `Downloaded the settlement sheet for ${d.name}`, eventId: String(d.id) }).run();
  return send(bytes, `settlement-${fileName(d.artist || d.name)}-${d.date || d.id}.xlsx`);
};

type Line = { at: string; label: string; detail: string; amount: number; kind: string; event_name: string | null };

export const payoutsXlsx = async (c: Ctx) => {
  const q = Number(c.req.query('year'));
  const year = Number.isInteger(q) && q >= 2020 && q <= 2100 ? q : Number(todayCentral().slice(0, 4));
  const db = c.env.DB;
  const ids = (await db.prepare("SELECT id FROM events WHERE status = 'settled' AND substr(date, 1, 4) = ? ORDER BY date, id").bind(String(year)).all<{ id: number }>()).results;
  const deals = (await Promise.all(ids.map((r) => getDeal(db, r.id)))).filter((d): d is Deal => !!d);
  const lines = (
    await db
      .prepare('SELECT l.at, l.label, l.detail, l.amount, l.kind, e.name AS event_name FROM pool_ledger l LEFT JOIN events e ON e.id = l.event_id WHERE substr(l.at, 1, 4) = ? ORDER BY l.at, l.id')
      .bind(String(year))
      .all<Line>()
  ).results;
  const before = (await db.prepare('SELECT COALESCE(SUM(amount), 0) AS b FROM pool_ledger WHERE substr(at, 1, 4) < ?').bind(String(year)).first<{ b: number }>())?.b ?? 0;

  const shows: Cell[][] = [[{ v: `Settled shows, ${year}`, s: 'title' }], [note(`${deals.length} settled ${deals.length === 1 ? 'show' : 'shows'} dated in ${year}. Figures match the Deal Desk statements to the cent.`)], [], head('Date', 'Show', 'Artist', 'Venue', 'Gross', 'Sales tax', 'Expenses', 'Net', 'Artist paid', 'Profit')];
  const pays: Cell[][] = [[{ v: `Backer payouts, ${year}`, s: 'title' }], [note('Each backer on each settled show. The SOC Fund’s share goes back into the fund.')], [], head('Date', 'Show', 'Backer', 'Put in', 'Money back', 'Profit', 'Total paid')];
  const people = new Map<string, { name: string; artist: number; profit: number; shows: Set<string> }>();
  const add = (name: string, k: 'artist' | 'profit', v: number, show: string) => {
    const key = name.trim().toLowerCase();
    if (!key) return;
    const p = people.get(key) ?? { name: name.trim(), artist: 0, profit: 0, shows: new Set<string>() };
    p[k] = cents(p[k] + cents(v));
    p.shows.add(show);
    people.set(key, p);
  };
  const tot = { gross: 0, tax: 0, cost: 0, net: 0, artist: 0, profit: 0 };
  for (const d of deals) {
    const s = M.settle(d);
    for (const k of Object.keys(tot) as (keyof typeof tot)[]) tot[k] = cents(tot[k] + cents(s[k]));
    const list = M.artistsOf(d);
    shows.push([d.date, d.name, list.map((a) => a.name).filter(Boolean).join(', ') || d.artist, d.venue_name, $(s.gross), $(s.tax), $(s.cost), $(s.net), $(s.artist), $(s.profit)]);
    // Each artist on the bill, for the 1099 check.
    list.forEach((a, i) => add(a.name || d.name, 'artist', s.artists[i].pay, d.name));
    d.backers.forEach((x, i) => {
      const p = s.payouts[i] ?? { back: 0, gain: 0, total: 0 };
      pays.push([d.date, d.name, x.pool ? FUND : x.name, $(x.amount), $(p.back), $(p.gain), $b(p.total)]);
      if (!x.pool) add(x.name, 'profit', p.gain, d.name);
    });
  }
  shows.push([b('Total'), null, null, null, $b(tot.gross), $b(tot.tax), $b(tot.cost), $b(tot.net), $b(tot.artist), $b(tot.profit)]);

  const limit = necThreshold(year);
  const check: Cell[][] = [
    [{ v: `1099 check, ${year}`, s: 'title' }],
    [note(`Form 1099-NEC is for paying a person (not a corporation) ${M.money(limit)} or more in a year for work, like an artist’s fee. Check every flagged name with your accountant.`)],
    [note('Backer profit is a return on money they put in, not a fee for work, so it usually isn’t 1099-NEC. Your accountant decides how to report it.')],
    [note('Only artist fees and backer payouts from the Deal Desk are here. Other people you paid (support DJs, door, security) are in each show’s expenses.')],
    [],
    head('Name', 'Artist fees', 'Backer profit', 'Shows', '1099-NEC?'),
  ];
  for (const p of [...people.values()].sort((a, z) => z.artist - a.artist || a.name.localeCompare(z.name))) {
    check.push([p.name, $(p.artist), $(p.profit), [...p.shows].join(', '), p.artist >= limit ? { v: `Yes, fees of ${M.money(limit)} or more`, s: 'flag' } : 'Under the limit']);
  }

  let bal = cents(before);
  const ledger: Cell[][] = [[{ v: `Fund ledger, ${year}`, s: 'title' }], [note(`Balance on Jan 1: ${M.money2(before)}.`)], [], head('Date', 'What', 'Show', 'Kind', 'Note', 'Amount', 'Balance')];
  for (const l of lines) {
    bal = cents(bal + cents(l.amount));
    ledger.push([l.at.slice(0, 10), fundLabel(l.label), l.event_name ?? '', l.kind, l.detail, $(l.amount), $(bal)]);
  }
  ledger.push([b(`Balance on Dec 31`), null, null, null, null, null, $b(bal)]);

  const bytes = xlsx(
    [
      { name: 'Shows', cols: [12, 30, 20, 22, 13, 12, 13, 13, 13, 13], rows: shows, freeze: 4 },
      { name: 'Backer payouts', cols: [12, 30, 22, 12, 13, 12, 13], rows: pays, freeze: 4 },
      { name: '1099 check', cols: [26, 14, 14, 40, 30], rows: check, freeze: 6 },
      { name: 'Fund ledger', cols: [12, 30, 24, 12, 36, 13, 13], rows: ledger, freeze: 4 },
    ],
    `${c.env.ORG_NAME} payouts ${year}`,
  );
  await logStatement(db, { actor: who(c), tool: TOOL, entity: 'pool', action: 'export', summary: `Downloaded the ${year} payouts sheet` }).run();
  return send(bytes, `soc-payouts-${year}.xlsx`);
};
