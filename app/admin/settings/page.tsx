// Admin · Settings: the shared numbers every tool uses, in five groups.
// Money and pool settings post as a normal page load (data-full): their answer is the "Confirm this change" page,
// which app.js can't show in place (it would reload that address with GET and land on "Not here").
// Data: loadSettings() in lib/data/admin.ts. Saves (and the "Confirm this change" page) are still Hono's (src/admin/settings.tsx).

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner, When } from '../../../components/parts';
import { AdminTabs, Field, GROUPS, settingsHelp } from '../../../components/admin';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';
import { loadSettings } from '../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Admin') };
}

export default async function AdminSettings() {
  const { db, ...f } = await frame('admin');
  const [settings, flash] = await Promise.all([loadSettings(db), takeFlash()]);
  return (
    <Shell {...f} title="Admin" nav="admin" help={settingsHelp}>
      <AdminTabs active="settings" />
      <FlashBanner flash={flash} />
      <div className="stack">
        {GROUPS.map((g) => (
          <Card key={g.key} title={g.title}>
            <p className="lead-sm">{g.blurb}</p>
            <div className="settings">
              {settings
                .filter((s) => s.grp === g.key)
                .map((s) => (
                  <form key={s.key} method="post" action={`/admin/settings/${encodeURIComponent(s.key)}`} className="setting" data-full={s.sensitive ? true : undefined}>
                    <div className="setting-text">
                      <label htmlFor={`s-${s.key.replace('.', '-')}`}>
                        <b>{s.label}</b>
                        {s.sensitive ? <span className="pill p-hold">Confirm</span> : null}
                      </label>
                      <p className="hint">{s.hint}</p>
                      <p className="who-changed">
                        {s.updated_by ? (
                          <>
                            Changed by {s.updated_by}, <When iso={s.updated_at} />
                          </>
                        ) : (
                          'Starting value'
                        )}
                      </p>
                    </div>
                    <div className="setting-input">
                      <Field s={s} />
                      <button className="btn" type="submit">
                        Save
                      </button>
                    </div>
                  </form>
                ))}
            </div>
          </Card>
        ))}
      </div>
    </Shell>
  );
}
