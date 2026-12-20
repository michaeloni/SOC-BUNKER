/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import type { AppEnv } from '../lib/types';
import { render } from '../lib/page';
import { AdminTabs, When } from '../views/parts';

const PAGE = 50;

type Row = {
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

const help = {
  title: 'Change log',
  guide: '/help/admin/change-log',
  body: (
    <>
      <p>One row for every change anyone makes, newest first: who, when, which tool and what changed.</p>
      <ul>
        <li>Filter by person or tool to find a change.</li>
        <li>Nobody can edit or delete the log, including owners.</li>
        <li>Undo from the log arrives in admin phase 2. Until then, change the value back by hand; that is logged too.</li>
      </ul>
    </>
  ),
};

const app = new Hono<AppEnv>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const actor = c.req.query('who') ?? '';
  const tool = c.req.query('tool') ?? '';
  const page = Math.max(1, Number(c.req.query('page') ?? '1') || 1);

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
      .bind(...args, PAGE + 1, (page - 1) * PAGE)
      .all<Row>(),
    db.prepare('SELECT DISTINCT actor FROM change_log ORDER BY actor').all<{ actor: string }>(),
    db.prepare('SELECT DISTINCT tool FROM change_log ORDER BY tool').all<{ tool: string }>(),
  ]);
  const list = rows.results.slice(0, PAGE);
  const more = rows.results.length > PAGE;
  const qs = (p: number) => `?${new URLSearchParams({ ...(actor && { who: actor }), ...(tool && { tool }), page: String(p) })}`;

  return render(
    c,
    { title: 'Admin', nav: 'admin', help },
    <>
      <AdminTabs active="log" />
      <div class="tbox">
        <form class="tbar" method="get">
          <div class="filters">
            <label class="f inline">
              Person
              <select class="in" name="who" data-autosubmit>
                <option value="">Everyone</option>
                {actors.results.map((a) => (
                  <option value={a.actor} selected={a.actor === actor}>
                    {a.actor}
                  </option>
                ))}
              </select>
            </label>
            <label class="f inline">
              Tool
              <select class="in" name="tool" data-autosubmit>
                <option value="">All tools</option>
                {tools.results.map((t) => (
                  <option value={t.tool} selected={t.tool === tool}>
                    {t.tool}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <noscript>
            <button class="btn" type="submit">
              Filter
            </button>
          </noscript>
        </form>
        <table class="stack-mobile">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Tool</th>
              <th>What changed</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr>
                <td colspan={4} class="empty">
                  Nothing here yet.
                </td>
              </tr>
            )}
            {list.map((r) => (
              <tr>
                <td data-label="When">
                  <When iso={r.at} />
                </td>
                <td data-label="Who">{r.actor}</td>
                <td data-label="Tool">
                  <span class="pill p-out">{r.tool}</span>
                </td>
                <td data-label="What changed">{r.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="pager">
        {page > 1 && (
          <a class="btn" href={qs(page - 1)}>
            Newer
          </a>
        )}
        {more && (
          <a class="btn" href={qs(page + 1)}>
            Older
          </a>
        )}
      </div>
    </>,
  );
});

export default app;
