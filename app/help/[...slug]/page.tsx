// One help guide. The address after /help/ can contain slashes (deal-desk/math), hence the catch-all.
// A guide that doesn't exist, or that your role can't see, is "Not here".

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { HELP, visibleHelp } from '../../../components/help';
import { frame } from '../../../lib/frame';
import { pageTitle } from '../../../lib/session';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const slug = (await params).slug.join('/');
  return { title: await pageTitle(HELP.find((p) => p.slug === slug)?.title ?? 'Not here') };
}

export default async function HelpGuide({ params }: Params) {
  const slug = (await params).slug.join('/');
  const { db: _db, ...f } = await frame('help');
  const page = visibleHelp(f.user.role).find((p) => p.slug === slug);
  if (!page) notFound();
  return (
    <Shell {...f} title={page.title} nav="help">
      <article className="card prose help-article">
        <p className="crumbs">
          <a href="/help">Help</a> · {page.section}
        </p>
        {page.body()}
      </article>
    </Shell>
  );
}
