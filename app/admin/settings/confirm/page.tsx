// "Confirm this change": a money or pool setting shows what will change and asks first.
// lib/saves/adminSettings.ts sends the browser here; "Yes, change it" posts back to the same save with confirm=yes.

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Shell } from '../../../../components/Shell';
import { Card } from '../../../../components/parts';
import { AdminTabs, settingsHelp } from '../../../../components/admin';
import { frame } from '../../../../lib/frame';
import { pageTitle } from '../../../../lib/session';
import { cleanSetting, showSetting, type Setting } from '../../../../src/lib/db';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Admin') };
}

type Q = { key?: string | string[]; value?: string | string[] };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function ConfirmSetting({ searchParams }: { searchParams: Promise<Q> }) {
  const { db, ...f } = await frame('admin');
  const q = await searchParams;
  const s = await db.prepare('SELECT * FROM settings WHERE key = ?').bind(first(q.key)).first<Setting>();
  // Nothing to confirm (unknown setting, bad or unchanged value, or not a confirm-first setting): back to the list.
  if (!s || !s.sensitive) redirect('/admin/settings');
  const clean = cleanSetting(s, first(q.value));
  if (!clean.ok || clean.value === s.value) redirect('/admin/settings');
  return (
    <Shell {...f} title="Admin" nav="admin" help={settingsHelp}>
      <AdminTabs active="settings" />
      <Card title="Confirm this change" className="confirm">
        <p>
          You’re changing <b>{s.label}</b>.
        </p>
        <div className="diff">
          <div>
            <small>Now</small>
            <b className="num">{showSetting(s)}</b>
          </div>
          <span aria-hidden="true">→</span>
          <div>
            <small>New</small>
            <b className="num accent">{showSetting(s, clean.value)}</b>
          </div>
        </div>
        <p className="hint">
          Events already settled keep the old value. The change is logged and the other owners can see it in the Change
          log.
        </p>
        <form method="post" action={`/admin/settings/${encodeURIComponent(s.key)}`} className="btns">
          <input type="hidden" name="value" value={clean.value} />
          <input type="hidden" name="confirm" value="yes" />
          <button className="btn pri" type="submit">
            Yes, change it
          </button>
          <a className="btn ghost" href="/admin/settings">
            Cancel
          </a>
        </form>
      </Card>
    </Shell>
  );
}
