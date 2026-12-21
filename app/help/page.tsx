// The Help center: a card for every guide your role can see, grouped by section.

import type { Metadata } from 'next';
import { Shell } from '../../components/Shell';
import { visibleHelp } from '../../components/help';
import { frame } from '../../lib/frame';
import { pageTitle } from '../../lib/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Help') };
}

const help = {
  title: 'Help center',
  body: <p>Guides for every part of the app. Each screen’s ? button links to its guide.</p>,
};

export default async function HelpCenter() {
  const { db: _db, ...f } = await frame('help');
  const pages = visibleHelp(f.user.role);
  const sections = [...new Set(pages.map((p) => p.section))];
  return (
    <Shell {...f} title="Help" nav="help" help={help}>
      <div className="stack">
        {sections.map((s) => (
          <section key={s}>
            <h2 className="section-title serif">{s}</h2>
            <div className="grid">
              {pages
                .filter((p) => p.section === s)
                .map((p) => (
                  <a key={p.slug} className="card link-card" href={`/help/${p.slug}`}>
                    <b>{p.title}</b>
                    <p>{p.summary}</p>
                  </a>
                ))}
            </div>
          </section>
        ))}
      </div>
    </Shell>
  );
}
