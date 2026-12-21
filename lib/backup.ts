// The whole-database export and the nightly backup. Used by the Admin downloads (lib/saves/admin.ts) and by the
// Cloudflare timer (custom-worker.ts).

import type { Bindings } from '../src/lib/types';
import { logChange } from '../src/lib/db';
import { tableNames } from './data/admin';

/** The whole database as one JSON object: { exported_at, tables: { name: rows[] } }. */
export async function exportAll(db: D1Database) {
  const names = await tableNames(db);
  const tables: Record<string, unknown[]> = {};
  for (const n of names) {
    tables[n] = (await db.prepare(`SELECT * FROM "${n}"`).all()).results;
  }
  return { exported_at: new Date().toISOString(), tables };
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v == null ? '' : String(v);
    // Quote everything, and stop spreadsheet apps treating text as a formula.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [cols.map(cell).join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
}

/** Nightly backup into R2, if a BACKUPS bucket is connected. Keeps 30 days. */
export async function nightlyBackup(env: Bindings): Promise<string | null> {
  if (!env.BACKUPS) return null;
  const data = await exportAll(env.DB);
  const key = `backups/${data.exported_at.slice(0, 10)}.json`;
  await env.BACKUPS.put(key, JSON.stringify(data), { httpMetadata: { contentType: 'application/json' } });

  const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const listed = await env.BACKUPS.list({ prefix: 'backups/' });
  const old = listed.objects.filter((o) => o.key.slice(8, 18) < cutoff).map((o) => o.key);
  if (old.length) await env.BACKUPS.delete(old);
  await logChange(env.DB, { actor: 'system', tool: 'admin', entity: 'backup', entityId: key, action: 'backup', summary: `Nightly backup saved (${key})` });
  return key;
}
