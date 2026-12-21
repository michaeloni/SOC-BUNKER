// The Monday digest: plain text to copy into the group chat. Data: loadDigest() in lib/data/radar.ts.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card } from '../../../components/parts';
import { frame } from '../../../lib/frame';
import { pageTitle } from '../../../lib/session';
import { loadDigest } from '../../../lib/data/radar';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Monday digest') };
}

const help = {
  title: 'Monday digest',
  guide: '/help/tour-radar/weekly-routine',
  body: (
    <p>
      A short summary of what needs action this week. Press <b>Copy</b> and paste it into the group chat. Once email is set
      up, this same text goes out by itself every Monday.
    </p>
  ),
};

export default async function DigestPage() {
  const { db, ...f } = await frame('tools');
  const text = await loadDigest(db);
  return (
    <Shell {...f} title="Monday digest" nav="radar" help={help}>
      <p className="crumbs">
        <a href="/radar">Touring near us</a> / Digest
      </p>
      <Card
        title="This week"
        action={
          <button className="btn pri" type="button" data-copy="#digest-text">
            Copy
          </button>
        }
      >
        <pre className="digest" id="digest-text">
          {text}
        </pre>
      </Card>
    </Shell>
  );
}
