// Who outside SOC is on a show (partners and backers), for the "Partners and backers" card on the show page.
// Nobody on this list can sign in yet: see migrations/0014_show_access.sql.

import { FUND, type Backer } from '../deals/store';

export type ShowAccess = {
  id: number;
  event_id: number;
  email: string;
  name: string;
  part: 'partner' | 'backer';
  can_edit: number;
  backer_line: string;
  split_kind: '' | 'pct' | 'flat';
  split_value: number;
  added_by: string;
  added_at: string;
};

export async function loadShowAccess(db: D1Database, eventId: number) {
  const [rows, ev] = await Promise.all([
    db.prepare("SELECT * FROM show_access WHERE event_id = ? ORDER BY part DESC, name COLLATE NOCASE, email").bind(eventId).all<ShowAccess>(),
    db.prepare('SELECT backers_json FROM events WHERE id = ?').bind(eventId).first<{ backers_json: string }>(),
  ]);
  return { rows: rows.results, backerLines: backerLines(ev?.backers_json) };
}

/** The named backer lines on a deal (not the SOC Fund), for linking a backer to their line. */
export function backerLines(json: string | undefined | null): string[] {
  let list: Backer[] = [];
  try {
    list = JSON.parse(json || '[]') as Backer[];
  } catch {
    list = [];
  }
  const names = list.filter((b) => !b.pool && b.name && b.name !== FUND).map((b) => b.name.trim());
  return [...new Set(names)];
}
