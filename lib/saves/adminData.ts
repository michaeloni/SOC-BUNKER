// Admin · Data saves: the downloads and "Back up now".
import { flash, type Ctx } from '../actions';
import { tableNames } from '../data/admin';
import { logChange } from '../../src/lib/db';
import { exportAll, nightlyBackup, toCsv } from '../backup';


export const exportJson = async (c: Ctx) => {
  const me = c.get('user');
  const data = await exportAll(c.env.DB);
  await logChange(c.env.DB, { actor: me.email, tool: 'admin', entity: 'export', action: 'export', summary: 'Downloaded everything (JSON)' });
  return c.body(JSON.stringify(data, null, 2), 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="bunker-${data.exported_at.slice(0, 10)}.json"`,
    'Cache-Control': 'no-store',
  });
};

export const csv = async (c: Ctx) => {
  if (!/^[a-z_]+\.csv$/.test(c.req.param('file'))) return c.notFound();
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
};

export const backup = async (c: Ctx) => {
  const key = await nightlyBackup(c.env);
  flash(c, key ? 'ok' : 'err', key ? 'Backup saved.' : 'Backups aren’t switched on yet.');
  return c.redirect('/admin/data');
};

