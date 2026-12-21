// Admin · Data and backups: download everything, and see how the data is protected.
// Data: loadDataPage() in lib/data/admin.ts. The downloads and "Back up now" are in lib/saves/adminData.ts; the backup itself in lib/backup.ts.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner, When } from '../../../components/parts';
import { AdminTabs, dataHelp } from '../../../components/admin';
import { frame } from '../../../lib/frame';
import { cf, pageTitle, takeFlash } from '../../../lib/session';
import { loadDataPage } from '../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Admin') };
}

export default async function AdminData() {
  const { db, ...f } = await frame('admin');
  const [{ counts, lastBackup }, flash, { env }] = await Promise.all([loadDataPage(db), takeFlash(), cf()]);
  const backups = !!env.BACKUPS;
  return (
    <Shell {...f} title="Admin" nav="admin" help={dataHelp}>
      <AdminTabs active="data" />
      <FlashBanner flash={flash} />
      <div className="bento">
        <Card title="Download everything" className="span-6">
          <p className="lead-sm">A full copy of every table, as it is right now.</p>
          <div className="btns">
            <a className="btn pri" href="/admin/data/export.json">
              Download JSON
            </a>
          </div>
          <div className="rows">
            {counts.map((t) => (
              <div key={t.n} className="row">
                <span>
                  {t.n}
                  <small>
                    {`${t.rows} row${t.rows === 1 ? "" : "s"}`}
                  </small>
                </span>
                <a className="btn" href={`/admin/data/${t.n}.csv`}>
                  CSV
                </a>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Backups" className="span-6">
          <div className="rows">
            <div className="row">
              <span>
                Nightly backup
                <small>{backups ? 'Saved to Cloudflare storage, 30 days kept' : 'Not switched on yet'}</small>
              </span>
              {backups ? <When iso={lastBackup} /> : <span className="pill p-hold">Off</span>}
            </div>
            <div className="row">
              <span>
                Time Travel
                <small>Rewind the database to any minute in the last 7 days (free plan)</small>
              </span>
              <span className="pill p-ok">On</span>
            </div>
          </div>
          {backups ? (
            <form method="post" action="/admin/data/backup" className="btns" data-full>
              <button className="btn" type="submit">
                Back up now
              </button>
            </form>
          ) : (
            <p className="hint">
              Nightly backups need a Cloudflare storage bucket. The owner’s handbook has the steps (“Switch on nightly
              backups”).
            </p>
          )}
        </Card>
      </div>
    </Shell>
  );
}
