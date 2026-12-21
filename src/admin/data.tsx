/** @jsxImportSource hono/jsx */
// Admin · Data: the downloads, "Back up now" and the nightly backup. The page itself is React: app/admin/data.
import { Hono } from 'hono';
import type { AppEnv, Bindings } from '../lib/types';
import { flash } from '../lib/page';
import { tableNames } from '../../lib/data/admin';
import { logChange } from '../lib/db';

/** The whole database as one JSON object: { exported_at, tables: { name: rows[] } }. */
export async function exportAll(db: D1Database) {
  const names = await tableNames(db);
  const tables: Record<string, unknown[]> = {};
  for (const n of names) {
    tables[n] = (await db.prepare(`SELECT * FROM "${n}"`).all()).results;
  }
  return { exported_at: new Date().toISOString(), tables };
}

function toCsv(rows: Record<string, unknown>[]): string {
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

const app = new Hono<AppEnv>();

app.get('/export.json', async (c) => {
  const me = c.get('user');
  const data = await exportAll(c.env.DB);
  await logChange(c.env.DB, { actor: me.email, tool: 'admin', entity: 'export', action: 'export', summary: 'Downloaded everything (JSON)' });
  return c.body(JSON.stringify(data, null, 2), 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="bunker-${data.exported_at.slice(0, 10)}.json"`,
    'Cache-Control': 'no-store',
  });
});

app.get('/:file{[a-z_]+\\.csv}', async (c) => {
  const me = c.get('user');
  const table = c.req.param('file').replace(/\.csv$/, '');
  const names = await tableNames(c.env.DB);
  if (!names.includes(table)) return c.notFound();
  const rows = (await c.env.DB.prepare(`SELECT * FROM "${table}"`).all<Record<string, unknown>>()).results;
  await logChange(c.env.DB, { actor: me.email, tool: 'admin', entity: 'export', entityId: table, action: 'export', summary: `Downloaded ${table} (CSV)` });
  return c.body('\uFEFF' + toCsv(rows), 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="bunker-${table}-${new Date().toISOString().slice(0, 10)}.csv"`,
    'Cache-Control': 'no-store',
  });
});

app.post('/backup', async (c) => {
  const key = await nightlyBackup(c.env);
  flash(c, key ? 'ok' : 'err', key ? 'Backup saved.' : 'Backups aren’t switched on yet.');
  return c.redirect('/admin/data');
});

export default app;
