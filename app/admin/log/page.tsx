// Admin · Change log: one row for every change anyone makes, newest first, 50 a page.
// Data: loadLog() in lib/data/admin.ts. Read-only, so there are no saves.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { When } from '../../../components/parts';
import { AdminTabs, logHelp } from '../../../components/admin';
import { frame } from '../../../lib/frame';
import { pageTitle } from '../../../lib/session';
import { loadLog } from '../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Admin') };
}

type Q = { who?: string | string[]; tool?: string | string[]; page?: string | string[] };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AdminLog({ searchParams }: { searchParams: Promise<Q> }) {
  const { db, ...f } = await frame('admin');
  const q = await searchParams;
  const actor = first(q.who) ?? '';
  const tool = first(q.tool) ?? '';
  const page = Math.max(1, Number(first(q.page) ?? '1') || 1);
  const { list, more, actors, tools } = await loadLog(db, actor, tool, page);
  const qs = (p: number) => `?${new URLSearchParams({ ...(actor && { who: actor }), ...(tool && { tool }), page: String(p) })}`;

  return (
    <Shell {...f} title="Admin" nav="admin" help={logHelp}>
      <AdminTabs active="log" />
      <div className="tbox">
        <form className="tbar" method="get">
          <div className="filters">
            <label className="f inline">
              Person
              <select className="in" name="who" data-autosubmit defaultValue={actor}>
                <option value="">Everyone</option>
                {actors.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
            <label className="f inline">
              Tool
              <select className="in" name="tool" data-autosubmit defaultValue={tool}>
                <option value="">All tools</option>
                {tools.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <noscript>
            <button className="btn" type="submit">
              Filter
            </button>
          </noscript>
        </form>
        <table className="stack-mobile">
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
                <td colSpan={4} className="empty">
                  Nothing here yet.
                </td>
              </tr>
            )}
            {list.map((r) => (
              <tr key={r.id}>
                <td data-label="When">
                  <When iso={r.at} />
                </td>
                <td data-label="Who">{r.actor}</td>
                <td data-label="Tool">
                  <span className="pill p-out">{r.tool}</span>
                </td>
                <td data-label="What changed">{r.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        {page > 1 && (
          <a className="btn" href={qs(page - 1)}>
            Newer
          </a>
        )}
        {more && (
          <a className="btn" href={qs(page + 1)}>
            Older
          </a>
        )}
      </div>
    </Shell>
  );
}
