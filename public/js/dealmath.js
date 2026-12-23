// Deal Desk money math. ONE copy, used by the server (letters, statements, saving)
// and by the browser (numbers updating as you type). Plain JavaScript, no build step.
// See /help/deal-desk/math for the same rules in plain words.

/**
 * @typedef {{name:string, qty:number, price:number, vip?:boolean, sold?:number}} Tier
 * @typedef {{name:string, budget:number, actual?:number, paid_by?:string, receipt?:boolean}} Cost
 * @typedef {{name:string, pool?:boolean, amount:number, kind:'pro'|'pct'|'fixed'|'flat', value:number, max:number, min:number, risk:'share'|'first', note?:string}} Backer
 * @typedef {{name:string, role:'headliner'|'co'|'support'|'dj', pay:'vs'|'flat', fee:number, pct:number,
 *   bonus_at:number, bonus_amount:number, deposit:number, agent_name?:string, agent_email?:string}} Artist
 * @typedef {{guarantee:number, artist_pct:number, bonus_at:number, bonus_amount:number, deposit:number,
 *   ticket_fee_pct:number, tax_mode:'on_top'|'included', tax_rate:number, pool_shares:number|boolean,
 *   capacity:number, tiers:Tier[], costs:Cost[], backers:Backer[], artists?:Artist[]}} Deal
 */

const n = (v) => {
  const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(x) ? x : 0;
};
export const num = n;

/** $1,234 (whole dollars) or −$1,234 */
export function money(v) {
  const x = Math.round(n(v));
  return (x < 0 ? '−$' : '$') + Math.abs(x).toLocaleString('en-US');
}
/** $1,234.56 */
export function money2(v) {
  const x = n(v);
  return (x < 0 ? '−$' : '$') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export const pct = (x) => Math.round(x * 100) + '%';

export const ROLES = [
  ['headliner', 'Headliner'],
  ['co', 'Co-headliner'],
  ['support', 'Support'],
  ['dj', 'DJ'],
];

/**
 * The artists on the bill, in billing order. A deal saved before the artist list existed has one artist,
 * read from its single-artist fields, so its numbers are exactly what they were.
 * @returns {Artist[]}
 */
export function artistsOf(d) {
  if (Array.isArray(d.artists) && d.artists.length) return d.artists;
  return [
    {
      name: d.artist || '',
      role: 'headliner',
      pay: 'vs',
      fee: n(d.guarantee),
      pct: n(d.artist_pct),
      bonus_at: n(d.bonus_at),
      bonus_amount: n(d.bonus_amount),
      deposit: n(d.deposit),
      agent_name: d.agent_name || '',
      agent_email: d.agent_email || '',
    },
  ];
}

/** The artist the deal is named for: the first headliner or co-headliner, else the first on the bill. */
export function leadIndex(d) {
  const a = artistsOf(d);
  const i = a.findIndex((x) => x.role === 'headliner' || x.role === 'co');
  return i < 0 ? 0 : i;
}

/** What one artist is paid, given the tickets sold and the net that percentages are taken from. */
function artistPay(a, qty, pctNet) {
  if (a.pay === 'flat') return { pay: n(a.fee), usesPct: false, bonus: 0, versus: 0 };
  const versus = (n(a.pct) / 100) * pctNet;
  const bonus = n(a.bonus_at) > 0 && qty >= n(a.bonus_at) ? n(a.bonus_amount) : 0;
  const usesPct = versus > n(a.fee);
  return { pay: Math.max(n(a.fee), versus) + bonus, usesPct, bonus, versus };
}

/** Money left after sales tax, from what fans paid for tickets. */
export function afterTax(gross, d) {
  return d.tax_mode === 'included' ? gross / (1 + n(d.tax_rate) / 100) : gross;
}

/** Everything about one set of ticket counts. sold=false uses capacity (offer), true uses sold (settlement). */
export function run(d, { sold = false, costField = 'budget', tickets = null } = {}) {
  const tiers = d.tiers || [];
  const counts = tickets ?? tiers.map((t) => (sold ? n(t.sold) : n(t.qty)));
  const qty = counts.reduce((s, c) => s + c, 0);
  const gross = tiers.reduce((s, t, i) => s + counts[i] * n(t.price), 0);
  const fixed = (d.costs || []).reduce((s, c) => s + n(costField === 'actual' ? c.actual : c.budget), 0);
  const perTicket = gross * (n(d.ticket_fee_pct) / 100);
  const taxed = afterTax(gross, d);
  // A door split: the venue's % of ticket money after sales tax, before our own ticketing fees.
  const venueCut = taxed * (n(d.venue_door_pct) / 100);
  const cost = fixed + perTicket + venueCut;
  const tax = gross - taxed;
  const net = taxed - cost;
  // Flat fees come off first; every percentage is of the net after them.
  const list = artistsOf(d);
  const flat = list.reduce((s, a) => s + (a.pay === 'flat' ? n(a.fee) : 0), 0);
  const pctNet = net - flat;
  const artists = list.map((a) => artistPay(a, qty, pctNet));
  const artist = artists.reduce((s, a) => s + a.pay, 0);
  const lead = artists[leadIndex(d)] ?? { usesPct: false, bonus: 0 };
  const profit = net - artist;
  return { qty, gross, tax, fixedCost: fixed, perTicket, venueCut, cost, net, flat, pctNet, artists, artist, usesPct: lead.usesPct, bonus: lead.bonus, profit };
}

/** Gross from selling n general-admission tickets in tier order (VIP left out). */
function gaTickets(d, count) {
  let left = count;
  return (d.tiers || []).map((t) => {
    if (t.vip) return 0;
    const k = Math.min(left, n(t.qty));
    left -= k;
    return k;
  });
}

/** Tickets needed, sold in tier order, for the night to break even. withVip: VIP sold out first. */
export function breakEven(d, withVip = false) {
  const tiers = d.tiers || [];
  const ga = tiers.filter((t) => !t.vip).reduce((s, t) => s + n(t.qty), 0);
  const vipCount = tiers.reduce((s, t) => s + (t.vip ? n(t.qty) : 0), 0);
  for (let k = 0; k <= ga; k++) {
    const tickets = gaTickets(d, k).map((c, i) => (tiers[i].vip ? (withVip ? n(tiers[i].qty) : 0) : c));
    if (run(d, { tickets }).profit >= 0) return k + (withVip ? vipCount : 0);
  }
  return null;
}

/**
 * What the break-even gauge shows. be and beVip come from breakEven(); qty is tickets at a sellout.
 * share 0 draws no arc; a show that can't break even draws a full arc.
 */
export function breakEvenView(d, be, beVip, qty) {
  const hasVip = (d.tiers || []).some((t) => t.vip && n(t.qty) > 0);
  if (be === null) return { share: 1, value: 'Never', text: 'A sellout doesn’t cover it' };
  if (be === 0) return { share: 0, value: '0%', text: 'Nothing to cover yet. Add costs and artist pay to see your break-even.' };
  const share = be / Math.max(1, qty);
  return { share, value: pct(share), text: `Ticket ${be} of ${qty}${hasVip ? ` · ${beVip ?? '—'} with VIP sold out` : ''}` };
}

/** Gross where an artist's percentage starts paying more than their guarantee (the lead artist unless i is given). */
export function versusPoint(d, i = leadIndex(d)) {
  const list = artistsOf(d);
  const a = list[i];
  if (!a || a.pay === 'flat') return null;
  const p = n(a.pct) / 100;
  if (p <= 0) return null;
  const fixed = (d.costs || []).reduce((s, c) => s + n(c.budget), 0) + list.reduce((s, x) => s + (x.pay === 'flat' ? n(x.fee) : 0), 0);
  const fee = n(d.ticket_fee_pct) / 100;
  const taxF = d.tax_mode === 'included' ? 1 / (1 + n(d.tax_rate) / 100) : 1;
  const cut = n(d.venue_door_pct) / 100;
  // net = gross*taxF*(1-cut) - fixed - flat fees - gross*fee  →  gross = (G/p + fixed) / (taxF*(1-cut) - fee)
  const k = taxF * (1 - cut) - fee;
  return k > 0 ? (n(a.fee) / p + fixed) / k : null;
}

/** Everything guaranteed to the artists whatever sells: guarantees plus flat fees. */
export function guaranteed(d) {
  return artistsOf(d).reduce((s, a) => s + n(a.fee), 0);
}

/** Deposits paid to artists before the night. */
export function deposits(d) {
  return artistsOf(d).reduce((s, a) => s + n(a.deposit), 0);
}

/**
 * The artist lines of a settlement: what each artist earns, then deposits already paid.
 * r is run() or settle() for the same deal. One artist reads exactly as before the artist list.
 * @returns {{lines:[string, number][], deposit:[string, number], profitLabel:string}}
 */
export function artistLines(d, r, bonusWord = ' + bonus') {
  const list = artistsOf(d);
  const how = (a, x) => (a.pay === 'flat' ? 'flat fee' : x.usesPct ? `${n(a.pct)}% of net` : 'guarantee') + (x.bonus ? bonusWord : '');
  const lines =
    list.length === 1
      ? [[`Artist (${how(list[0], r.artists[0])})`, r.artist]]
      : list.map((a, i) => [`${a.name || `Artist ${i + 1}`} (${how(a, r.artists[i])})`, r.artists[i].pay]);
  const many = list.length > 1;
  return {
    lines,
    deposit: [many ? 'Deposits already paid' : 'Deposit already paid', -deposits(d)],
    profitLabel: many ? 'Profit after the artists' : 'Profit after the artist',
  };
}

/** One artist's deal in a few words. */
export function artistDeal(a) {
  if (a.pay === 'flat') return `${money(a.fee)} flat fee`;
  const parts = [];
  if (n(a.fee) && n(a.pct)) parts.push(`${money(a.fee)} vs ${n(a.pct)}% of net`);
  else if (n(a.fee)) parts.push(`${money(a.fee)} guarantee`);
  else parts.push(`${n(a.pct)}% of net`);
  if (n(a.bonus_at) > 0 && n(a.bonus_amount) > 0) parts.push(`+ ${money(a.bonus_amount)} bonus at ${n(a.bonus_at)} tickets`);
  return parts.join(' ');
}

/** Profit at a share of capacity sold, with VIP selling at the same share. */
export function profitAtShare(d, share) {
  const tiers = d.tiers || [];
  const total = tiers.reduce((s, t) => s + n(t.qty), 0);
  const vip = tiers.reduce((s, t) => s + (t.vip ? n(t.qty) : 0), 0);
  const vipSold = Math.round(vip * share);
  const ga = gaTickets(d, Math.max(0, Math.round(total * share) - vipSold));
  let vipLeft = vipSold;
  const tickets = tiers.map((t, i) => {
    if (!t.vip) return ga[i];
    const k = Math.min(vipLeft, n(t.qty));
    vipLeft -= k;
    return k;
  });
  return run(d, { tickets }).profit;
}

/** Green / amber / red checks from the booking playbook. */
export function health(d) {
  const sell = run(d);
  const be = breakEven(d);
  const total = sell.qty || 1;
  const half = sell.net / 2;
  const g = guaranteed(d);
  const out = [];
  const t1 = artistsOf(d).length > 1 ? 'Guarantees vs half of net' : 'Guarantee vs half of net';
  if (g > sell.net) out.push({ level: 'bad', tag: 'Loss', title: t1, text: `More than a sellout nets (${money(sell.net)})` });
  else if (g <= half) out.push({ level: 'ok', tag: 'OK', title: t1, text: `Under half of sellout net (${money(half)})` });
  else if (g <= half * 1.05) out.push({ level: 'hold', tag: 'Close', title: t1, text: `${money(g - half)} over the playbook line` });
  else out.push({ level: 'bad', tag: 'High', title: t1, text: `${money(g - half)} over the playbook line` });
  if (be === null) out.push({ level: 'bad', tag: 'Loss', title: 'Break-even', text: 'A sellout doesn’t cover it' });
  else if (be / total <= 0.6) out.push({ level: 'ok', tag: 'OK', title: 'Break-even', text: `At ${pct(be / total)} of tickets, limit is 60%` });
  else out.push({ level: 'bad', tag: 'Risky', title: 'Break-even', text: `Needs ${pct(be / total)} of tickets, limit is 60%` });
  if (sell.profit > 0) out.push({ level: 'ok', tag: 'OK', title: 'Sellout', text: `Puts ${money(sell.profit)} into the SOC Fund` });
  else out.push({ level: 'bad', tag: 'Loss', title: 'Sellout', text: `Loses ${money(-sell.profit)}` });
  return out;
}

/**
 * Who gets what. Order: backers get their money back ("paid back first" backers before anyone),
 * then agreed amounts (agreed %, fixed return, flat bonus), then shares by money in.
 * Caps and minimums move money to or from the pool. Whatever is left goes to the pool.
 * A loss comes out of the money-back step: paid-back-first backers are covered first.
 * Returns [{back, gain, total}] in the same order as backers.
 */
export function waterfall(d, profit) {
  const bs = d.backers || [];
  const poolShares = !!n(d.pool_shares);
  const totalIn = bs.reduce((s, b) => s + n(b.amount), 0);
  let pot = Math.max(0, totalIn + Math.min(profit, 0));
  const back = bs.map(() => 0);
  bs.forEach((b, i) => {
    if (b.risk === 'first' && !b.pool) {
      back[i] = Math.min(n(b.amount), pot);
      pot -= back[i];
    }
  });
  const rest = bs.map((b, i) => (b.risk === 'first' && !b.pool ? -1 : i)).filter((i) => i >= 0);
  const restIn = rest.reduce((s, i) => s + n(bs[i].amount), 0);
  rest.forEach((i) => {
    back[i] = restIn ? Math.min(n(bs[i].amount), (pot * n(bs[i].amount)) / restIn) : 0;
  });

  const P = Math.max(0, profit);
  const gain = bs.map(() => 0);
  const agreed = bs.map((b) =>
    b.pool ? 0 : b.kind === 'fixed' ? (n(b.amount) * n(b.value)) / 100 : b.kind === 'flat' ? n(b.value) : b.kind === 'pct' ? (P * n(b.value)) / 100 : 0,
  );
  const agreedTotal = agreed.reduce((s, v) => s + v, 0);
  const scale = agreedTotal > P ? (agreedTotal ? P / agreedTotal : 0) : 1;
  agreed.forEach((v, i) => (gain[i] = v * scale));
  let left = P - agreedTotal * scale;
  const pros = bs.map((b, i) => (b.pool ? (poolShares ? i : -1) : b.kind === 'pro' ? i : -1)).filter((i) => i >= 0);
  const prosIn = pros.reduce((s, i) => s + n(bs[i].amount), 0);
  const share = left;
  pros.forEach((i) => {
    gain[i] = prosIn ? (share * n(bs[i].amount)) / prosIn : 0;
    left -= gain[i];
  });
  const pool = bs.findIndex((b) => b.pool);
  bs.forEach((b, i) => {
    if (b.pool) return;
    if (n(b.max) > 0 && gain[i] > n(b.max)) {
      left += gain[i] - n(b.max);
      gain[i] = n(b.max);
    }
    if (n(b.min) > 0 && P > 0 && gain[i] < n(b.min)) {
      const avail = left + (pool >= 0 ? gain[pool] : 0);
      const need = Math.min(n(b.min) - gain[i], Math.max(0, avail));
      gain[i] += need;
      left -= need;
    }
  });
  if (pool >= 0) gain[pool] += left;
  return bs.map((b, i) => ({ back: back[i], gain: gain[i], total: back[i] + gain[i] }));
}

/**
 * Partners' amounts (Michael, 2026-12-22): a % of the profit or a set payout, out of what's left after backers are paid,
 * which is the SOC Fund's share. % splits each take their % of that (scaled down together if over 100%), then set
 * payouts take what's still left, oldest first. Nobody goes below zero. d.partners = [{ id, split_kind, split_value }].
 */
export function partnerShares(d, pays, profit) {
  const list = (d.partners || []).filter((p) => p.split_kind === 'pct' || p.split_kind === 'flat');
  if (!list.length) return [];
  const bs = d.backers || [];
  const backersGain = bs.reduce((s, b, i) => s + (b.pool ? 0 : pays[i]?.gain ?? 0), 0);
  const left = Math.max(0, Math.max(0, profit) - backersGain);
  const pcts = list.filter((p) => p.split_kind === 'pct');
  const pctTotal = pcts.reduce((t, p) => t + Math.max(0, n(p.split_value)), 0);
  const scale = pctTotal > 100 ? 100 / pctTotal : 1;
  let rest = left;
  const out = new Map();
  for (const p of pcts) {
    const v = (left * Math.max(0, n(p.split_value)) * scale) / 100;
    out.set(p.id, v);
    rest -= v;
  }
  for (const p of list.filter((x) => x.split_kind === 'flat').sort((a, b) => a.id - b.id)) {
    const v = Math.min(Math.max(0, n(p.split_value)), Math.max(0, rest));
    out.set(p.id, v);
    rest -= v;
  }
  return list.map((p) => ({ id: p.id, amount: out.get(p.id) ?? 0 }));
}

/** What every backer gets, with the partners' amounts taken out of the SOC Fund's share. .partners and .partnerTotal ride along. */
export function payouts(d, profit) {
  const pays = waterfall(d, profit);
  const partners = partnerShares(d, pays, profit);
  const partnerTotal = partners.reduce((s, p) => s + p.amount, 0);
  const pool = (d.backers || []).findIndex((b) => b.pool);
  if (partnerTotal > 0 && pool >= 0) pays[pool] = { ...pays[pool], gain: pays[pool].gain - partnerTotal, total: pays[pool].total - partnerTotal };
  return Object.assign(pays, { partners, partnerTotal });
}

/** One line describing a backer's deal. */
export function dealShort(b, poolShares) {
  if (b.pool) return poolShares ? 'Shares profit, keeps what is left' : 'Keeps what is left';
  const lim = n(b.max) > 0 ? `, up to ${money(b.max)}` : '';
  const first = b.risk === 'first' ? ' · paid back first' : '';
  if (b.kind === 'pct') return `${n(b.value)}% of profit${lim}${first}`;
  if (b.kind === 'fixed') return `${n(b.value)}% return${lim}${first}`;
  if (b.kind === 'flat') return `${money(b.value)} bonus${first}`;
  return `Split by what they put in${lim}${first}`;
}

/** A plain sentence for a backer's statement. */
export function dealSentence(b, poolShares) {
  if (b.pool)
    return `The SOC Fund gets its money back${poolShares ? ', splits profit by what it put in,' : ''} and keeps whatever is left after every backer is paid.`;
  const get =
    b.kind === 'pct' ? `${n(b.value)}% of the profit` : b.kind === 'fixed' ? `a ${n(b.value)}% return on their money` : b.kind === 'flat' ? `a ${money(b.value)} bonus` : 'a share of the profit in line with the money they put in';
  const cap = n(b.max) > 0 ? ` Their profit is capped at ${money(b.max)}.` : '';
  const min = n(b.min) > 0 ? ` They get at least ${money(b.min)} profit if there is any.` : '';
  const risk = b.risk === 'first' ? ' They get their money back before the SOC Fund.' : ' If the night loses money, they share the loss in line with what they put in.';
  return `${b.name || 'This backer'} puts in ${money(b.amount)} and gets their money back plus ${get}.${cap}${min}${risk}`;
}

/** Cash needed before the night: artist deposit plus costs (budget), and how much is covered. */
export function funding(d) {
  const needed = deposits(d) + (d.costs || []).reduce((s, c) => s + n(c.budget), 0);
  const covered = (d.backers || []).reduce((s, b) => s + n(b.amount), 0);
  return { needed, covered, missing: Math.max(0, needed - covered) };
}

/** The settlement for the night: actual tickets and expenses. */
export function settle(d) {
  const r = run(d, { sold: true, costField: 'actual' });
  const venueOwes = n(d.venue_owes);
  const profit = r.profit + venueOwes;
  const list = artistsOf(d);
  const dues = r.artists.map((a, i) => a.pay - n(list[i].deposit));
  const pay = payouts(d, profit);
  return { ...r, venueOwes, profit, due: r.artist - deposits(d), dues, payouts: pay, partners: pay.partners, partnerTotal: pay.partnerTotal };
}
