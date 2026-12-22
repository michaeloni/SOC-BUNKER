// A partner's split (Michael, 2026-12-22): a % of the profit or a set payout, both out of what's left after
// backers are paid. A set payout gets only what's left. Several partners on one show: the % ones each take their %
// of what's left after backers (scaled down together if they add up to more than 100%), then set payouts come out of
// what's still left, in the order they were added. Nobody goes below zero.
// This only says what each partner is owed. The Deal Desk and the SOC Fund ledger don't take it out yet.

import * as M from '../public/js/dealmath.js';
import type { Deal } from './deals/store';

export type Split = { id: number; split_kind: '' | 'pct' | 'flat'; split_value: number };

/** What's left of the profit once every backer has their money back and their agreed profit. */
export function leftAfterBackers(d: Deal, profit: number): number {
  const pay = M.waterfall(d, profit);
  const backersProfit = d.backers.reduce((s, b, i) => s + (b.pool ? 0 : pay[i]?.gain ?? 0), 0);
  return Math.max(0, Math.max(0, profit) - backersProfit);
}

/** Each partner's amount, by show_access id. */
export function partnerAmounts(d: Deal, profit: number, splits: Split[]): Map<number, number> {
  const left = leftAfterBackers(d, profit);
  const out = new Map<number, number>();
  const pcts = splits.filter((s) => s.split_kind === 'pct');
  const pctTotal = pcts.reduce((t, s) => t + Math.max(0, s.split_value), 0);
  const scale = pctTotal > 100 ? 100 / pctTotal : 1;
  let rest = left;
  for (const s of pcts) {
    const v = (left * Math.max(0, s.split_value) * scale) / 100;
    out.set(s.id, v);
    rest -= v;
  }
  for (const s of splits.filter((x) => x.split_kind === 'flat').sort((a, b) => a.id - b.id)) {
    const v = Math.min(Math.max(0, s.split_value), Math.max(0, rest));
    out.set(s.id, v);
    rest -= v;
  }
  for (const s of splits) if (!out.has(s.id)) out.set(s.id, 0);
  return out;
}

/** "40% of the profit after backers", "$800 set payout", or "Not set yet". */
export function splitWords(s: Pick<Split, 'split_kind' | 'split_value'>): string {
  if (s.split_kind === 'pct') return `${M.num(s.split_value)}% of the profit after backers`;
  if (s.split_kind === 'flat') return `${M.money(s.split_value)} set payout`;
  return 'Not set yet';
}
