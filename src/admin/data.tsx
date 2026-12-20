/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import type { AppEnv, Bindings } from '../lib/types';
import { render, flash, takeFlash } from '../lib/page';
import { AdminTabs, Card, FlashBanner, When } from '../views/parts';
import { logChange } from '../lib/db';

/** Every app table (skips Cloudflare's own bookkeeping tables). */
async function tableNames(db: D1Database): Promise<string[]> {
  const r = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations' ORDER BY name",
    )
    .all<{ name: string }>();
  return r.results.map((x) => x.name);
}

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

const help = {
  title: 'Data and backups',
  guide: '/help/admin/backups',
  body: (
    <>
      <p>Download everything, and see how the data is protected.</p>
      <ul>
        <li>
          <b>JSON</b> is the full copy, good for a restore or for handing to a developer.
        </li>
        <li>
          <b>CSV</b> opens in Excel, Numbers or Google Sheets, one file per table.
        </li>
        <li>
          <b>Time Travel</b>: Cloudflare can rewind the whole database to any minute in the recent past. The owner’s
          handbook explains how.
        </li>
      </ul>
    </>
  ),
};

const app = new Hono<AppEnv>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const names = await tableNames(db);
  const counts = await Promise.all(
    names.map(async (n) => ({ n, rows: (await db.prepare(`SELECT COUNT(*) AS k FROM "${n}"`).first<{ k: number }>())?.k ?? 0 })),
  );
  const lastBackup = await db
    .prepare("SELECT at FROM change_log WHERE entity = 'backup' AND action = 'backup' ORDER BY id DESC LIMIT 1")
    .first<{ at: string }>();

  return render(
    c,
    { title: 'Admin', nav: 'admin', help },
    <>
      <AdminTabs active="data" />
      <FlashBanner flash={takeFlash(c)} />
      <div class="bento">
        <Card title="Download everything" class="span-6">
          <p class="lead-sm">A full copy of every table, as it is right now.</p>
          <div class="btns">
            <a class="btn pri" href="/admin/data/export.json">
              Download JSON
            </a>
          </div>
          <div class="rows">
            {counts.map((t) => (
              <div class="row">
                <span>
                  {t.n}
                  <small>
                    {t.rows} row{t.rows === 1 ? '' : 's'}
                  </small>
                </span>
                <a class="btn" href={`/admin/data/${t.n}.csv`}>
                  CSV
                </a>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Backups" class="span-6">
          <div class="rows">
            <div class="row">
              <span>
                Nightly backup
                <small>{c.env.BACKUPS ? 'Saved to Cloudflare storage, 30 days kept' : 'Not switched on yet'}</small>
              </span>
              {c.env.BACKUPS ? (
                <When iso={lastBackup?.at ?? null} />
              ) : (
                <span class="pill p-hold">Off</span>
              )}
            </div>
            <div class="row">
              <span>
                Time Travel
                <small>Rewind the database to any minute in the last 7 days (free plan)</small>
              </span>
              <span class="pill p-ok">On</span>
            </div>
          </div>
          {c.env.BACKUPS ? (
            <form method="post" action="/admin/data/backup" class="btns" data-full>
              <button class="btn" type="submit">
                Back up now
              </button>
            </form>
          ) : (
            <p class="hint">
              Nightly backups need a Cloudflare storage bucket. The owner’s handbook has the steps (“Switch on nightly
              backups”).
            </p>
          )}
        </Card>
      </div>
    </>,
  );
});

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
