// Admin: the data behind the people, settings, change log and data pages. No markup here: app/admin draws it.
// Saves and downloads are in lib/saves/admin*.ts; the backup is lib/backup.ts.

import type { Person } from '../../src/lib/types';
import { allSettings } from '../../src/lib/db';

// Cloudflare Access's free plan allows 50 people across every role.
export const SEATS = 50;

export const LOG_PAGE = 50;

export type LogRow = {
  id: number;
  at: string;
  actor: string;
  tool: string;
  entity: string;
  action: string;
  summary: string;
  old_value: string | null;
  new_value: string | null;
};

/** Every app table (skips Cloudflare's own bookkeeping tables). */
export async function tableNames(db: D1Database): Promise<string[]> {
  const r = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations' ORDER BY name",
    )
    .all<{ name: string }>();
  return r.results.map((x) => x.name);
}

export async function loadPeople(db: D1Database) {
  const people = (await db.prepare('SELECT * FROM people ORDER BY active DESC, role, name, email').all<Person>()).results;
  return { people, active: people.filter((p) => p.active).length };
}

export function loadSettings(db: D1Database) {
  return allSettings(db);
}

export async function loadLog(db: D1Database, actor: string, tool: string, page: number) {
  const where: string[] = [];
  const args: string[] = [];
  if (actor) {
    where.push('actor = ?');
    args.push(actor);
  }
  if (tool) {
    where.push('tool = ?');
    args.push(tool);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows, actors, tools] = await Promise.all([
    db
      .prepare(`SELECT * FROM change_log ${w} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .bind(...args, LOG_PAGE + 1, (page - 1) * LOG_PAGE)
      .all<LogRow>(),
    db.prepare('SELECT DISTINCT actor FROM change_log ORDER BY actor').all<{ actor: string }>(),
    db.prepare('SELECT DISTINCT tool FROM change_log ORDER BY tool').all<{ tool: string }>(),
  ]);
  return {
    list: rows.results.slice(0, LOG_PAGE),
    more: rows.results.length > LOG_PAGE,
    actors: actors.results.map((a) => a.actor),
    tools: tools.results.map((t) => t.tool),
  };
}

export async function loadDataPage(db: D1Database) {
  const names = await tableNames(db);
  const counts = await Promise.all(
    names.map(async (n) => ({ n, rows: (await db.prepare(`SELECT COUNT(*) AS k FROM "${n}"`).first<{ k: number }>())?.k ?? 0 })),
  );
  const lastBackup = await db
    .prepare("SELECT at FROM change_log WHERE entity = 'backup' AND action = 'backup' ORDER BY id DESC LIMIT 1")
    .first<{ at: string }>();
  return { counts, lastBackup: lastBackup?.at ?? null };
}
