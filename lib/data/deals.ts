// Deal Desk: the data behind the event list and the pool ledger. No markup here: app/deals draws it.
// Offers, settlements and the money rules are in src/deals/store.ts and public/js/dealmath.js,
// shared with the browser. Saves are still answered by Hono (src/deals).

import { type EventRow } from '../../src/deals/store';

export type LedgerRow = { id: number; at: string; event_id: number | null; label: string; detail: string; amount: number; kind: string; created_by: string; event_name: string | null };

export async function poolBalance(db: D1Database): Promise<number> {
  const r = await db.prepare('SELECT COALESCE(SUM(amount), 0) AS b FROM pool_ledger').first<{ b: number }>();
  return r?.b ?? 0;
}

export async function loadDealList(db: D1Database) {
  const rows = (
    await db
      .prepare("SELECT * FROM events ORDER BY CASE status WHEN 'cancelled' THEN 1 ELSE 0 END, date DESC, id DESC")
      .all<EventRow>()
  ).results;
  return { rows, balance: await poolBalance(db), hasSample: rows.some((r) => r.is_sample) };
}

export async function loadLedger(db: D1Database) {
  const rows = (
    await db
      .prepare('SELECT l.*, e.name AS event_name FROM pool_ledger l LEFT JOIN events e ON e.id = l.event_id ORDER BY l.at DESC, l.id DESC LIMIT 300')
      .all<LedgerRow>()
  ).results;
  return { rows, balance: await poolBalance(db) };
}
