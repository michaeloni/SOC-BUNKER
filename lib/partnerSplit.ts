// A partner's split (Michael, 2026-12-22): a % of the profit or a set payout, both out of what's left after
// backers are paid. A set payout gets only what's left. Several partners on one show: the % ones each take their %
// of what's left after backers (scaled down together if they add up to more than 100%), then set payouts come out of
// what's still left, in the order they were added. Nobody goes below zero.
// The maths lives in dealmath.js (partnerShares); payouts() takes the partners' total out of the SOC Fund's share,
// so the Deal Desk, statements and the SOC Fund ledger all show the fund after partners (Michael, 2026-12-23).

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
  const out = new Map<number, number>();
  for (const p of M.partnerShares({ ...d, partners: splits }, M.waterfall(d, profit), profit) as { id: number; amount: number }[]) out.set(p.id, p.amount);
  for (const s of splits) if (!out.has(s.id)) out.set(s.id, 0);
  return out;
}

/** "40% of the profit after backers", "$800 set payout", or "Not set yet". */
export function splitWords(s: Pick<Split, 'split_kind' | 'split_value'>): string {
  if (s.split_kind === 'pct') return `${M.num(s.split_value)}% of the profit after backers`;
  if (s.split_kind === 'flat') return `${M.money(s.split_value)} set payout`;
  return 'Not set yet';
}
